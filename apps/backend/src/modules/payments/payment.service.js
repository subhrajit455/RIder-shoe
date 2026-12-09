const Order = require('../orders/models/order.model');
const Payment = require('./models/payment.model');
const razorpayService = require('./razorpay.service');
const fifoService = require('../inventory/fifo.service');
const invoiceService = require('../orders/invoice.service');
const couponService = require('../pricing/coupon.service');
const jobRunner = require('../../core/jobs');
const eventBus = require('../../core/events/eventBus');
const AppError = require('../../core/errors/appError');
const logger = require('../../core/logger');
const {
  ORDER_STATUS,
  PAYMENT_METHOD,
  PAYMENT_STATUS,
  EVENT_NAMES,
} = require('@younora/shared-constants');

class PaymentService {
  /**
   * Client-side instant payment signature verification
   */
  async verifyPayment({ orderNo, razorpayOrderId, razorpayPaymentId, razorpaySignature, customerId = null }) {
    if (!orderNo || !razorpayOrderId || !razorpayPaymentId || !razorpaySignature) {
      throw AppError.badRequest('Missing required payment verification details');
    }

    if (!customerId) {
      throw AppError.unauthorized('Authentication required to verify payment');
    }

    const isValid = razorpayService.verifyPaymentSignature({
      razorpayOrderId,
      razorpayPaymentId,
      razorpaySignature,
    });

    if (!isValid) {
      throw AppError.badRequest('Invalid payment signature');
    }

    const order = await Order.findOne({
      orderNo: String(orderNo).trim().toUpperCase(),
      customer: customerId,
    });
    if (!order) {
      throw AppError.notFound(`Order ${orderNo} not found`);
    }

    if (
      order.payment?.razorpayOrderId &&
      order.payment.razorpayOrderId !== razorpayOrderId
    ) {
      throw AppError.badRequest('Razorpay order ID does not match this order');
    }

    // Idempotent: if already confirmed or paid, return immediately
    if (order.status !== ORDER_STATUS.PENDING_PAYMENT) {
      return order;
    }

    order.status = ORDER_STATUS.CONFIRMED;
    const isCod = order.payment?.method === PAYMENT_METHOD.COD;
    const capturedAmount = order.pricing?.payableNow || order.pricing?.grandTotal || 0;
    order.paidAmount = capturedAmount;
    const totalPayable = order.pricing?.finalPrice || order.pricing?.grandTotal || 0;
    order.dueAmount = Math.max(0, totalPayable - capturedAmount);
    order.payment.status = isCod && order.dueAmount > 0 ? PAYMENT_STATUS.PARTIALLY_PAID : PAYMENT_STATUS.PAID;
    order.payment.paidAt = new Date();
    order.payment.razorpayPaymentId = razorpayPaymentId;
    order.expiresAt = null;

    order.payments = order.payments || [];
    order.payments.push({
      amount: capturedAmount,
      mode: 'RAZORPAY',
      reference: razorpayPaymentId,
      at: new Date(),
      by: {
        id: order.customer || null,
        role: order.customer ? 'CUSTOMER' : 'GUEST',
        name: 'Razorpay Client Verification',
      },
      note: isCod ? 'COD Advance Payment' : 'Online Payment',
    });

    order.statusHistory.push({
      status: ORDER_STATUS.CONFIRMED,
      at: new Date(),
      by: {
        id: order.customer,
        role: order.customer ? 'CUSTOMER' : 'GUEST',
        name: 'Razorpay Client Verification',
      },
      note: `Online payment captured (${razorpayPaymentId})`,
    });

    // Update payment record
    await Payment.findOneAndUpdate(
      { order: order._id },
      {
        status: 'CAPTURED',
        razorpayPaymentId,
        razorpaySignature,
      }
    );

    // Commit FIFO reservations to sale
    const allocationsByVariant = new Map();
    order.items.forEach((item) => {
      const vId = item.variant.toString();
      if (!allocationsByVariant.has(vId)) allocationsByVariant.set(vId, []);
      allocationsByVariant.get(vId).push({
        batchId: item.batch,
        batchNo: item.batchNo,
        qty: item.qty,
      });
    });

    for (const [vId, allocations] of allocationsByVariant.entries()) {
      await fifoService.commitReservationToSale({
        variantId: vId,
        allocations,
      }).catch((err) => {
        logger.error({ err, orderNo, variantId: vId }, 'Commit sale failed during payment verification');
      });
    }

    // Generate invoices
    const invoices = await invoiceService.generateInvoicesForOrder(order);
    order.invoices = invoices.map((inv) => inv._id);

    // ===========================================================================
    // PRODUCTION ASYNC DISPATCH:
    // In production, forward shipment creation is enqueued asynchronously.
    // ===========================================================================
    if (require('../../config/env').isThirdPartyShippingEnabled()) {
      await jobRunner
        .enqueue({
          type: 'CREATE_FORWARD_SHIPMENT',
          payload: { orderId: order._id, orderNo: order.orderNo },
          idempotencyKey: `shipment-${order.orderNo}`,
        })
        .catch((err) => {
          logger.error({ err, orderNo: order.orderNo }, 'Failed to enqueue shipment job during payment verification');
        });
    }

    await order.save();

    // Record coupon usage atomically on payment confirmation
    await couponService.recordCouponUsage(order).catch((err) => {
      logger.warn({ err: err.message, orderNo: order.orderNo }, 'Failed to record coupon usage');
    });

    // Clear user's shopping cart upon successful payment confirmation
    if (order.customer) {
      try {
        const Cart = require('../cart/models/cart.model');
        await Cart.findOneAndUpdate(
          { customer: order.customer },
          { $set: { items: [], couponCode: null, shareToken: null } }
        );
      } catch (cartErr) {
        logger.warn({ err: cartErr.message, customerId: order.customer }, 'Failed to clear customer cart post-payment');
      }
    }

    eventBus.publish(EVENT_NAMES.ORDER_PLACED, {
      orderId: order._id,
      orderNo: order.orderNo,
      grandTotal: order.pricing.grandTotal,
      customerEmail: order.guest?.email,
    });

    return order;
  }

  /**
   * Webhook processor (raw body signature verified, source of truth)
   */
  async handleWebhook({ rawBody, signature, event }) {
    const isValid = razorpayService.verifyWebhookSignature(rawBody, signature);
    if (!isValid) {
      throw AppError.badRequest('Invalid webhook signature');
    }

    const eventId = event.id;
    const eventType = event.event;

    // Idempotency: verify this event wasn't already processed
    const alreadyProcessed = await Payment.findOne({
      'webhookEvents.eventId': eventId,
    });

    if (alreadyProcessed) {
      logger.info({ eventId, eventType }, 'Webhook event already processed');
      return { processed: true, duplicate: true };
    }

    logger.info({ eventId, eventType }, 'Processing Razorpay webhook');

    if (eventType === 'payment.captured') {
      const paymentEntity = event.payload.payment.entity;
      const razorpayOrderId = paymentEntity.order_id;
      const razorpayPaymentId = paymentEntity.id;

      let order = await Order.findOne({
        'payment.razorpayOrderId': razorpayOrderId,
      });

      if (!order && paymentEntity.notes?.orderNo) {
        order = await Order.findOne({ orderNo: paymentEntity.notes.orderNo });
      }

      if (order) {
        if (order.status === ORDER_STATUS.PENDING_PAYMENT) {
          order.status = ORDER_STATUS.CONFIRMED;
          const isCod = order.payment?.method === PAYMENT_METHOD.COD;
          const capturedAmount = order.pricing?.payableNow || order.pricing?.grandTotal || 0;
          order.paidAmount = capturedAmount;
          const totalPayable = order.pricing?.finalPrice || order.pricing?.grandTotal || 0;
          order.dueAmount = Math.max(0, totalPayable - capturedAmount);
          order.payment.status = isCod && order.dueAmount > 0 ? PAYMENT_STATUS.PARTIALLY_PAID : PAYMENT_STATUS.PAID;
          order.payment.paidAt = new Date();
          order.payment.razorpayPaymentId = razorpayPaymentId;
          order.expiresAt = null;

          order.payments = order.payments || [];
          order.payments.push({
            amount: capturedAmount,
            mode: 'RAZORPAY',
            reference: razorpayPaymentId,
            at: new Date(),
            by: {
              id: order.customer || null,
              role: 'SYSTEM',
              name: 'Razorpay Webhook',
            },
            note: isCod ? 'COD Advance Payment' : 'Online Payment',
          });

          order.statusHistory.push({
            status: ORDER_STATUS.CONFIRMED,
            at: new Date(),
            by: { role: 'SYSTEM', name: 'Razorpay Webhook' },
            note: `Payment captured via webhook (${razorpayPaymentId})`,
          });

          // Commit reservations to sale
          const allocationsByVariant = new Map();
          order.items.forEach((item) => {
            const vId = item.variant.toString();
            if (!allocationsByVariant.has(vId)) allocationsByVariant.set(vId, []);
            allocationsByVariant.get(vId).push({
              batchId: item.batch,
              batchNo: item.batchNo,
              qty: item.qty,
            });
          });

          for (const [vId, allocations] of allocationsByVariant.entries()) {
            await fifoService.commitReservationToSale({
              variantId: vId,
              allocations,
            }).catch(() => {});
          }

          const invoices = await invoiceService.generateInvoicesForOrder(order);
          order.invoices = invoices.map((inv) => inv._id);

          if (require('../../config/env').isThirdPartyShippingEnabled()) {
            jobRunner
              .enqueue({
                type: 'CREATE_FORWARD_SHIPMENT',
                payload: { orderId: order._id, orderNo: order.orderNo },
                idempotencyKey: `shipment-${order.orderNo}`,
              })
              .catch(() => {});
          }

          await order.save();

          if (order.customer) {
            try {
              const Cart = require('../cart/models/cart.model');
              await Cart.findOneAndUpdate(
                { customer: order.customer },
                { $set: { items: [], couponCode: null, shareToken: null } }
              );
            } catch (cartErr) {
              logger.warn({ err: cartErr.message, customerId: order.customer }, 'Failed to clear customer cart via webhook');
            }
          }

          await couponService.recordCouponUsage(order).catch((err) => {
            logger.warn({ err: err.message, orderNo: order.orderNo }, 'Failed to record coupon usage via webhook');
          });

          eventBus.publish(EVENT_NAMES.ORDER_PLACED, {
            orderId: order._id,
            orderNo: order.orderNo,
            grandTotal: order.pricing.grandTotal,
          });
        }

        // Record webhook event on Payment
        await Payment.findOneAndUpdate(
          { order: order._id },
          {
            status: 'CAPTURED',
            razorpayPaymentId,
            $push: {
              webhookEvents: {
                eventId,
                type: eventType,
                receivedAt: new Date(),
              },
            },
          },
          { upsert: true }
        );
      }
    } else if (eventType === 'payment.failed') {
      const paymentEntity = event.payload.payment.entity;
      const razorpayOrderId = paymentEntity.order_id;

      const order = await Order.findOne({
        'payment.razorpayOrderId': razorpayOrderId,
      });

      if (order && order.status === ORDER_STATUS.PENDING_PAYMENT) {
        order.payment.status = PAYMENT_STATUS.FAILED;
        order.statusHistory.push({
          status: order.status,
          at: new Date(),
          by: { role: 'SYSTEM', name: 'Razorpay Webhook' },
          note: `Payment failed: ${paymentEntity.error_description || 'Unknown error'}`,
        });
        await order.save();

        await Payment.findOneAndUpdate(
          { order: order._id },
          {
            status: 'FAILED',
            $push: {
              webhookEvents: {
                eventId,
                type: eventType,
                receivedAt: new Date(),
              },
            },
          }
        );

        eventBus.publish(EVENT_NAMES.PAYMENT_FAILED, {
          orderId: order._id,
          orderNo: order.orderNo,
          reason: paymentEntity.error_description,
        });
      }
    }

    return { processed: true };
  }

  /**
   * Initializes or refreshes a Razorpay payment intent for an existing pending order (Continue Purchase flow)
   */
  async initializePaymentForOrder(orderNo, customerId = null) {
    if (!customerId) {
      throw AppError.unauthorized('Authentication required to initialize payment');
    }
    const s = String(orderNo || '').trim().toUpperCase();
    const order = await Order.findOne({ orderNo: s, customer: customerId });
    if (!order) {
      throw AppError.notFound(`Order ${s} not found`);
    }

    if (order.status !== ORDER_STATUS.PENDING_PAYMENT && order.payment?.status === PAYMENT_STATUS.PAID) {
      throw AppError.badRequest(`Order ${s} has already been paid and confirmed.`);
    }

    if (order.status === ORDER_STATUS.CANCELLED) {
      throw AppError.badRequest(`Order ${s} is cancelled and cannot accept payments.`);
    }

    const chargeAmount = order.pricing?.payableNow || order.pricing?.grandTotal || 0;
    if (chargeAmount <= 0) {
      throw AppError.badRequest('Order has zero payable amount.');
    }

    let rzpOrderId = order.payment?.razorpayOrderId;
    try {
      const rzpOrder = await razorpayService.createOrder({
        orderNo: order.orderNo,
        amount: chargeAmount,
        currency: 'INR',
        notes: {
          customerName: order.guest?.name || order.shippingAddress?.name || 'Customer',
          customerEmail: order.guest?.email || '',
        },
      });
      rzpOrderId = rzpOrder.id;
      order.payment.razorpayOrderId = rzpOrderId;
      await order.save();

      await Payment.create({
        order: order._id,
        orderNo: order.orderNo,
        method: PAYMENT_METHOD.ONLINE,
        provider: 'RAZORPAY',
        amount: chargeAmount,
        currency: 'INR',
        razorpayOrderId: rzpOrderId,
        status: 'CREATED',
      });
    } catch (rzpErr) {
      logger.warn({ err: rzpErr.message, orderNo: order.orderNo }, 'Razorpay order creation fallback to existing id');
    }

    const { env } = require('../../config/env');
    return {
      orderNo: order.orderNo,
      razorpayOrderId: rzpOrderId,
      amount: chargeAmount,
      currency: 'INR',
      keyId: env.RAZORPAY_KEY_ID,
      customer: {
        name: order.guest?.name || order.shippingAddress?.name || '',
        email: order.guest?.email || '',
        phone: order.guest?.phone || order.shippingAddress?.phone || '',
      },
    };
  }

  /**
   * Cron / worker job: expires unpaid orders past expiresAt and releases stock back to batches
   */
  async expirePendingOrders() {
    const now = new Date();
    const expiredOrders = await Order.find({
      status: ORDER_STATUS.PENDING_PAYMENT,
      expiresAt: { $lt: now },
    });

    let expiredCount = 0;
    for (const order of expiredOrders) {
      try {
        // Release batch reservations
        const allocationsByVariant = new Map();
        order.items.forEach((item) => {
          const vId = item.variant.toString();
          if (!allocationsByVariant.has(vId)) allocationsByVariant.set(vId, []);
          allocationsByVariant.get(vId).push({
            batchId: item.batch,
            batchNo: item.batchNo,
            qty: item.qty,
          });
        });

        for (const [vId, allocations] of allocationsByVariant.entries()) {
          await fifoService.releaseReservation({
            variantId: vId,
            allocations,
            refType: 'ORDER',
            refId: order.orderNo,
            note: `Payment expired release ${order.orderNo}`,
          });
        }

        order.status = ORDER_STATUS.CANCELLED;
        order.statusHistory.push({
          status: ORDER_STATUS.CANCELLED,
          at: new Date(),
          by: { role: 'SYSTEM', name: 'Expiry Job' },
          note: 'Order expired due to payment timeout (15 mins)',
        });

        await order.save();
        expiredCount += 1;

        eventBus.publish(EVENT_NAMES.ORDER_CANCELLED, {
          orderId: order._id,
          orderNo: order.orderNo,
          reason: 'Payment timeout',
        });
      } catch (err) {
        logger.error({ err, orderNo: order.orderNo }, 'Failed to expire order');
      }
    }

    logger.info({ expiredCount }, 'Expired pending orders process completed');
    return expiredCount;
  }
}

module.exports = new PaymentService();

