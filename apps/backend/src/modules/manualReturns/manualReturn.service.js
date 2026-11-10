const ManualReturn = require('./models/manualReturn.model');
const Order = require('../orders/models/order.model');
const Payment = require('../payments/models/payment.model');
const WalletTransaction = require('../reselling/models/walletTransaction.model');
const fifoService = require('../inventory/fifo.service');
const razorpayService = require('../payments/razorpay.service');
const AuditService = require('../audit/audit.service');
const eventBus = require('../../core/events/eventBus');
const AppError = require('../../core/errors/appError');
const { generateReturnNo } = require('../../core/utils/counters');
const { calculateReturnProration } = require('./returnProration');
const {
  CONDITION,
  RETURN_REFUND_MODE,
  ORDER_STATUS,
  ORDER_ITEM_STATUS,
  PAYMENT_STATUS,
  WALLET_TRANSACTION_TYPE,
  WALLET_TRANSACTION_STATUS,
  EVENT_NAMES,
  MANUAL_RETURN_STATUS,
} = require('@younora/shared-constants');

class ManualReturnService {
  /**
   * Records a manual return for an order (Concierge return flow §10, §6.5).
   * Restocks resellable items to original batch, logs damage write-offs,
   * processes or records refunds, reverses reseller earnings if applicable,
   * and audits all actions.
   */
  async createManualReturn(adminUser, payload) {
    const { orderId, items: returnItemsInput, refund: refundInput, notes } = payload;

    const order = await Order.findById(orderId);
    if (!order) {
      throw AppError.notFound(`Order ${orderId} not found`);
    }

    if (order.status === ORDER_STATUS.CANCELLED) {
      throw AppError.badRequest('Cannot process return for an already cancelled order');
    }

    // 1. Calculate already refunded amounts from previous returns on this order
    const existingReturns = await ManualReturn.find({ order: order._id }).lean();
    const alreadyRefundedAmount = existingReturns.reduce(
      (sum, r) => sum + (r.refund?.amount || 0),
      0
    );

    // 2. Prorate refund and validate item return quantities
    const proration = calculateReturnProration(
      order,
      returnItemsInput,
      refundInput?.amount,
      alreadyRefundedAmount
    );

    // 3. Atomically generate sequential Return Number (RET-YYMM-0001)
    const returnNo = await generateReturnNo();

    // 4. Handle Refund
    const refundMode = refundInput.mode;
    let finalRefundAmount = refundMode === RETURN_REFUND_MODE.NONE ? 0 : proration.finalRefundAmount;
    let refundStatus = 'NONE';
    let razorpayRefundId = null;
    let refundReference = refundInput.reference || null;

    let payment = await Payment.findOne({ order: order._id });

    if (refundMode === RETURN_REFUND_MODE.RAZORPAY) {
      if (finalRefundAmount > 0) {
        if (!payment || !payment.razorpayPaymentId) {
          throw AppError.badRequest(
            'Cannot issue online Razorpay refund: No captured Razorpay payment found for this order'
          );
        }

        const rzpRefund = await razorpayService.createRefund({
          paymentId: payment.razorpayPaymentId,
          amount: finalRefundAmount,
          notes: {
            returnNo,
            orderNo: order.orderNo,
          },
        });

        razorpayRefundId = rzpRefund.id;
        refundReference = rzpRefund.id;
        refundStatus = 'PROCESSED';

        // Add refund to Payment document
        payment.refunds.push({
          razorpayRefundId: rzpRefund.id,
          amount: finalRefundAmount,
          status: 'PROCESSED',
          reason: `Manual return ${returnNo}`,
          at: new Date(),
        });

        const totalRefundedOnPayment = payment.refunds.reduce((acc, r) => acc + (r.amount || 0), 0);
        payment.status =
          totalRefundedOnPayment >= payment.amount ? 'REFUNDED' : 'PARTIAL_REFUND';
        await payment.save();

        const orderTotal = order.pricing.grandTotal || order.pricing.total || 0;
        if (order.payment) {
          order.payment.status =
            totalRefundedOnPayment >= orderTotal
              ? PAYMENT_STATUS.REFUNDED
              : PAYMENT_STATUS.PARTIAL_REFUND;
        }
      } else {
        refundStatus = 'NONE';
      }
    } else if (refundMode === RETURN_REFUND_MODE.UPI || refundMode === RETURN_REFUND_MODE.BANK) {
      if (finalRefundAmount > 0) {
        refundStatus = 'PROCESSED';

        if (payment) {
          payment.refunds.push({
            razorpayRefundId: null,
            amount: finalRefundAmount,
            status: 'PROCESSED',
            reason: `Manual return ${returnNo} (${refundMode}: ${refundReference})`,
            at: new Date(),
          });
          const totalRefundedOnPayment = payment.refunds.reduce((acc, r) => acc + (r.amount || 0), 0);
          payment.status =
            totalRefundedOnPayment >= payment.amount ? 'REFUNDED' : 'PARTIAL_REFUND';
          await payment.save();
        }

        const orderTotal = order.pricing.grandTotal || order.pricing.total || 0;
        const newTotalRefunded = alreadyRefundedAmount + finalRefundAmount;
        if (order.payment) {
          order.payment.status =
            newTotalRefunded >= orderTotal
              ? PAYMENT_STATUS.REFUNDED
              : PAYMENT_STATUS.PARTIAL_REFUND;
        }
      }
    }

    // 5. Restock / Damage Ledger updates & Order items status update
    const returnItemDocs = [];
    let totalMarginToReverse = 0;

    for (const prorationItem of proration.itemsProrated) {
      const { orderItem, returnQty, itemRefundAmount } = prorationItem;
      const inputItem = returnItemsInput.find(
        (i) => i.variantId.toString() === orderItem.variant.toString()
      );
      const condition = inputItem.condition;
      const reason = inputItem.reason;
      const reasonDetails = inputItem.reasonDetails || '';

      // Update inventory (Restock to original batch or log damage write-off)
      await fifoService.processManualReturnStock({
        variantId: orderItem.variant,
        batchId: orderItem.batch,
        batchNo: orderItem.batchNo,
        qty: returnQty,
        condition,
        returnId: returnNo,
        actor: adminUser?._id,
        note: `Manual return ${returnNo}: ${reason} - ${reasonDetails}`,
      });

      // Mark order line item status as RETURNED
      orderItem.itemStatus = ORDER_ITEM_STATUS.RETURNED;

      returnItemDocs.push({
        product: orderItem.product,
        variant: orderItem.variant,
        batch: orderItem.batch,
        batchNo: orderItem.batchNo,
        sku: orderItem.sku,
        name: orderItem.name,
        qty: returnQty,
        condition,
        reason,
        reasonDetails,
        itemPrice: orderItem.sellingPrice,
        itemRefundAmount,
        restocked: condition === CONDITION.RESELLABLE,
      });

      if (order.reselling?.isResellerOrder && (orderItem.marginPerUnit || 0) > 0) {
        totalMarginToReverse += orderItem.marginPerUnit * returnQty;
      }
    }

    // 6. Reseller Wallet Reversal (§9.4, §10)
    let resellerReversalDoc = {
      isResellerOrder: Boolean(order.reselling?.isResellerOrder),
      reseller: order.reselling?.reseller || null,
      amountReversed: 0,
      transactionId: null,
    };

    if (order.reselling?.isResellerOrder && totalMarginToReverse > 0 && order.reselling?.reseller) {
      const resellerId = order.reselling.reseller;

      // Look for pending transaction for this order
      const pendingEarning = await WalletTransaction.findOne({
        reseller: resellerId,
        order: order._id,
        type: WALLET_TRANSACTION_TYPE.EARNING,
        status: WALLET_TRANSACTION_STATUS.PENDING,
      });

      if (pendingEarning) {
        if (pendingEarning.amount <= totalMarginToReverse) {
          pendingEarning.status = WALLET_TRANSACTION_STATUS.REVERSED;
          pendingEarning.note += ` (Reversed via return ${returnNo})`;
          await pendingEarning.save();
          resellerReversalDoc.transactionId = pendingEarning._id;
          resellerReversalDoc.amountReversed = pendingEarning.amount;
        } else {
          // Partial reversal of pending earning
          pendingEarning.amount -= totalMarginToReverse;
          pendingEarning.note += ` (Adjusted for return ${returnNo} -₹${totalMarginToReverse / 100})`;
          await pendingEarning.save();

          const revTx = await WalletTransaction.create({
            reseller: resellerId,
            type: WALLET_TRANSACTION_TYPE.EARNING_RETURN,
            amount: totalMarginToReverse,
            status: WALLET_TRANSACTION_STATUS.REVERSED,
            order: order._id,
            note: `Partial pending commission reversal (${returnNo})`,
            idempotencyKey: `return-rev-${returnNo}`,
            actor: adminUser?._id,
          });
          resellerReversalDoc.transactionId = revTx._id;
          resellerReversalDoc.amountReversed = totalMarginToReverse;
        }
      } else {
        // Commission was already AVAILABLE or PAID: create debit transaction EARNING_RETURN
        const revTx = await WalletTransaction.create({
          reseller: resellerId,
          type: WALLET_TRANSACTION_TYPE.EARNING_RETURN,
          amount: totalMarginToReverse,
          status: WALLET_TRANSACTION_STATUS.AVAILABLE,
          order: order._id,
          note: `Commission reversed for return ${returnNo} (${order.orderNo})`,
          idempotencyKey: `return-rev-${returnNo}`,
          actor: adminUser?._id,
        });
        resellerReversalDoc.transactionId = revTx._id;
        resellerReversalDoc.amountReversed = totalMarginToReverse;
      }
    }

    // 7. Save Order updates and audit history
    order.statusHistory.push({
      status: order.status,
      at: new Date(),
      by: {
        id: adminUser?._id,
        role: adminUser?.role || 'STAFF',
        name: adminUser?.name || 'Staff',
      },
      note: `Manual return ${returnNo} recorded. Refund: ₹${(finalRefundAmount / 100).toFixed(2)} (${refundMode})`,
    });

    await order.save();

    // 8. Create Manual Return document
    const manualReturn = await ManualReturn.create({
      returnNo,
      order: order._id,
      orderNo: order.orderNo,
      customer: order.customer,
      items: returnItemDocs,
      status: MANUAL_RETURN_STATUS.COMPLETED,
      refund: {
        mode: refundMode,
        amount: finalRefundAmount,
        status: refundStatus,
        reference: refundReference,
        razorpayRefundId,
        processedAt: refundStatus === 'PROCESSED' ? new Date() : null,
      },
      resellerReversal: resellerReversalDoc,
      notes: notes || '',
      createdBy: {
        id: adminUser?._id,
        name: adminUser?.name || 'Staff',
        role: adminUser?.role || 'STAFF',
      },
    });

    // 9. Emit Event
    eventBus.publish(EVENT_NAMES.MANUAL_RETURN_RECORDED, {
      returnId: manualReturn._id,
      returnNo: manualReturn.returnNo,
      orderId: order._id,
      orderNo: order.orderNo,
      refundAmount: finalRefundAmount,
      refundMode,
    });

    // 10. Audit Log
    await AuditService.record({
      actor: adminUser,
      action: 'MANUAL_RETURN_RECORDED',
      entity: 'ManualReturn',
      entityId: manualReturn._id,
      after: {
        returnNo: manualReturn.returnNo,
        orderNo: order.orderNo,
        refundAmount: finalRefundAmount,
        refundMode,
        itemsCount: returnItemDocs.length,
      },
    });

    return manualReturn;
  }

  /**
   * List manual returns with filtering & pagination
   */
  async listManualReturns(query = {}) {
    const page = Math.max(1, parseInt(query.page, 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(query.limit, 10) || 20));
    const skip = (page - 1) * limit;

    const filter = {};
    if (query.orderNo) {
      filter.orderNo = query.orderNo.trim().toUpperCase();
    }
    if (query.refundMode) {
      filter['refund.mode'] = query.refundMode;
    }
    if (query.condition) {
      filter['items.condition'] = query.condition;
    }
    if (query.search) {
      const searchRegex = new RegExp(query.search.trim(), 'i');
      filter.$or = [{ returnNo: searchRegex }, { orderNo: searchRegex }];
    }

    const [returns, total] = await Promise.all([
      ManualReturn.find(filter)
        .populate('customer', 'name email phone')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      ManualReturn.countDocuments(filter),
    ]);

    return {
      returns,
      meta: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  /**
   * Get single manual return detail by ID or returnNo
   */
  async getManualReturnById(id) {
    const isObjectId = /^[0-9a-fA-F]{24}$/.test(id);
    const filter = isObjectId ? { _id: id } : { returnNo: id.toUpperCase() };

    const manualReturn = await ManualReturn.findOne(filter)
      .populate('order')
      .populate('customer', 'name email phone')
      .populate('items.product', 'name slug images')
      .populate('items.variant', 'sku attributes')
      .lean();

    if (!manualReturn) {
      throw AppError.notFound(`Manual return ${id} not found`);
    }

    return manualReturn;
  }
}

module.exports = new ManualReturnService();

