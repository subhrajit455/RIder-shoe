const mongoose = require('mongoose');
const Order = require('./models/order.model');
const Customer = require('../users/models/customer.model');
const Payment = require('../payments/models/payment.model');
const Variant = require('../catalog/models/variant.model');
const Settings = require('../settings/models/settings.model');
const fifoService = require('../inventory/fifo.service');
const razorpayService = require('../payments/razorpay.service');
const invoiceService = require('./invoice.service');
const { generateOrderNo } = require('../../core/utils/counters');
const { calculatePriceBreakup } = require('../pricing/pricing.engine');
const eventBus = require('../../core/events/eventBus');
const AppError = require('../../core/errors/appError');
const logger = require('../../core/logger');
const {
  ORDER_STATUS,
  PAYMENT_STATUS,
  PAYMENT_METHOD,
  ORDER_SOURCE,
  ORDER_ITEM_STATUS,
  PRODUCT_STATUS,
  EVENT_NAMES,
  WALLET_TRANSACTION_STATUS,
  ROLES,
} = require('@younora/shared-constants');

// Allowed state transitions per docs/PLAN.md §6.6 & Green Tree commerce operations
const ALLOWED_TRANSITIONS = {
  [ORDER_STATUS.PENDING_PAYMENT]: [
    ORDER_STATUS.CONFIRMED,
    ORDER_STATUS.PACKED,
    ORDER_STATUS.READY_TO_SHIP,
    ORDER_STATUS.CANCELLED,
  ],
  [ORDER_STATUS.CONFIRMED]: [
    ORDER_STATUS.PACKED,
    ORDER_STATUS.READY_TO_SHIP,
    ORDER_STATUS.SHIPPED,
    ORDER_STATUS.CANCELLED,
  ],
  [ORDER_STATUS.PACKED]: [
    ORDER_STATUS.READY_TO_SHIP,
    ORDER_STATUS.SHIPPED,
    ORDER_STATUS.CANCELLED,
  ],
  [ORDER_STATUS.READY_TO_SHIP]: [
    ORDER_STATUS.SHIPPED,
    ORDER_STATUS.CANCELLED,
  ],
  [ORDER_STATUS.SHIPPED]: [
    ORDER_STATUS.OUT_FOR_DELIVERY,
    ORDER_STATUS.DELIVERED,
    ORDER_STATUS.RTO,
  ],
  [ORDER_STATUS.OUT_FOR_DELIVERY]: [
    ORDER_STATUS.DELIVERED,
    ORDER_STATUS.RTO,
  ],
  [ORDER_STATUS.DELIVERED]: [
    ORDER_STATUS.COMPLETED,
  ],
  [ORDER_STATUS.COMPLETED]: [],
  [ORDER_STATUS.CANCELLED]: [],
  [ORDER_STATUS.RTO]: [],
};

class OrderService {
  /**
   * Helper to backfill/enrich paidAmount and dueAmount for orders (Rule 6: server decides money)
   */
  _enrichOrderFinancials(order) {
    if (!order) return order;
    const pricing = order.pricing || {};
    const items = Array.isArray(order.items) ? order.items : [];
    const itemsCalcTotal = items.reduce(
      (sum, it) => sum + (it.lineTotal ?? ((it.sellingPrice ?? it.baseSellingPrice ?? it.unitPrice ?? 0) * (it.qty || 1))),
      0
    );
    const grandTotal = pricing.grandTotal ?? pricing.finalPrice ?? itemsCalcTotal;
    const isPaid = order.payment?.status === 'PAID' || order.status === 'DELIVERED';
    if ((!order.paidAmount || order.paidAmount === 0) && isPaid) {
      order.paidAmount = grandTotal;
      order.dueAmount = 0;
    } else if (order.dueAmount === undefined || order.dueAmount === null) {
      order.dueAmount = isPaid ? 0 : Math.max(0, grandTotal - (order.paidAmount || 0));
    }

    if (order.reselling && (order.reselling.isResellerOrder || order.reselling.reseller)) {
      const resellerObj =
        order.reselling.reseller && typeof order.reselling.reseller === 'object'
          ? order.reselling.reseller
          : null;
      const wholesaleTotal =
        order.reselling.wholesaleTotal ??
        order.reselling.baseAmount ??
        pricing.grandTotal ??
        null;
      const resellerMarginTotal =
        order.reselling.resellerMarginTotal ??
        order.reselling.marginTotal ??
        null;
      const customerFinalPrice =
        order.reselling.customerFinalPrice ??
        order.reselling.buyerAmount ??
        pricing.finalPrice ??
        null;

      order.reselling = {
        ...order.reselling,
        resellerBusinessName:
          order.reselling.resellerBusinessName ||
          resellerObj?.resellerBusinessName ||
          resellerObj?.name ||
          null,
        resellerCode:
          order.reselling.resellerCode ||
          resellerObj?.resellerCode ||
          null,
        wholesaleTotal,
        resellerMarginTotal,
        customerFinalPrice,
      };
    }

    return order;
  }

  /**
   * List customer orders (strictly excludes orders where payment has not been successful)
   */
  async getCustomerOrders(customerId, query = {}) {
    const { page = 1, limit = 10, status } = query;
    const filter = {
      customer: customerId,
      $nor: [
        {
          'payment.method': PAYMENT_METHOD.ONLINE,
          status: ORDER_STATUS.PENDING_PAYMENT,
        },
        {
          'payment.method': PAYMENT_METHOD.ONLINE,
          'payment.status': { $in: [PAYMENT_STATUS.PENDING, PAYMENT_STATUS.FAILED] },
          status: { $in: [ORDER_STATUS.PENDING_PAYMENT, ORDER_STATUS.CANCELLED] },
        },
      ],
    };
    if (status) filter.status = status;

    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.min(50, Math.max(1, parseInt(limit, 10) || 10));
    const skip = (pageNum - 1) * limitNum;

    const [orders, total] = await Promise.all([
      Order.find(filter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limitNum)
        .populate('invoices')
        .lean(),
      Order.countDocuments(filter),
    ]);

    return {
      items: orders.map((o) => this._enrichOrderFinancials(o)),
      pagination: {
        page: pageNum,
        limit: limitNum,
        total,
        totalPages: Math.ceil(total / limitNum),
      },
    };
  }

  /**
   * Get customer order details by orderNo (strictly excludes unpaid/unconfirmed orders)
   */
  async getCustomerOrderDetails(orderNo, customerId = null, _guestToken = null) {
    if (!customerId) {
      throw AppError.unauthorized('Authentication required to view order details');
    }

    const filter = {
      orderNo: orderNo.trim().toUpperCase(),
      customer: customerId,
      $nor: [
        {
          'payment.method': PAYMENT_METHOD.ONLINE,
          status: ORDER_STATUS.PENDING_PAYMENT,
        },
        {
          'payment.method': PAYMENT_METHOD.ONLINE,
          'payment.status': { $in: [PAYMENT_STATUS.PENDING, PAYMENT_STATUS.FAILED] },
          status: { $in: [ORDER_STATUS.PENDING_PAYMENT, ORDER_STATUS.CANCELLED] },
        },
      ],
    };

    const order = await Order.findOne(filter).populate('invoices').lean();
    if (!order) {
      throw AppError.notFound(`Order ${orderNo} not found or payment incomplete`);
    }

    return this._enrichOrderFinancials(order);
  }

  /**
   * Cancel order (customer self-service before shipment)
   */
  async cancelCustomerOrder(orderNo, customerId, reason = 'Cancelled by customer') {
    const order = await Order.findOne({
      orderNo: orderNo.trim().toUpperCase(),
      customer: customerId,
    });

    if (!order) {
      throw AppError.notFound(`Order ${orderNo} not found`);
    }

    const cancellableStatuses = [
      ORDER_STATUS.PENDING_PAYMENT,
      ORDER_STATUS.CONFIRMED,
      ORDER_STATUS.PACKED,
      ORDER_STATUS.READY_TO_SHIP,
    ];

    if (!cancellableStatuses.includes(order.status)) {
      throw AppError.badRequest(`Order cannot be cancelled in '${order.status}' status`);
    }

    return this.transitionOrderStatus({
      orderNo,
      targetStatus: ORDER_STATUS.CANCELLED,
      actor: { id: customerId, role: 'CUSTOMER', name: 'Customer' },
      note: reason,
    });
  }

  /**
   * List admin orders with comprehensive filtering and search
   */
  async getAdminOrders(query = {}) {
    const {
      page = 1,
      limit = 20,
      status,
      paymentStatus,
      paymentMethod,
      customerId,
      customer,
      search,
      startDate,
      endDate,
    } = query;

    const filter = {
      $nor: [
        {
          'payment.method': PAYMENT_METHOD.ONLINE,
          status: ORDER_STATUS.PENDING_PAYMENT,
        },
        {
          'payment.method': PAYMENT_METHOD.ONLINE,
          'payment.status': { $in: [PAYMENT_STATUS.PENDING, PAYMENT_STATUS.FAILED] },
          status: { $in: [ORDER_STATUS.PENDING_PAYMENT, ORDER_STATUS.CANCELLED] },
        },
      ],
    };
    if (status) filter.status = status;
    if (paymentStatus) filter['payment.status'] = paymentStatus;
    if (paymentMethod) filter['payment.method'] = paymentMethod;
    if (customerId || customer) filter.customer = customerId || customer;

    if (search) {
      const { escapeRegex } = require('../../core/utils/regex');
      const rawSearch = search.trim();
      const s = escapeRegex(rawSearch);
      const cleanDigits = rawSearch.replace(/\D/g, '');

      // Lookup matching registered customers by phone, email, or name
      let customerIds = [];
      try {
        const custQueries = [
          { phone: { $regex: s, $options: 'i' } },
          { email: { $regex: s, $options: 'i' } },
          { name: { $regex: s, $options: 'i' } },
        ];
        if (cleanDigits && cleanDigits.length >= 7) {
          custQueries.push({ phone: { $regex: cleanDigits, $options: 'i' } });
        }
        const matchedCustomers = await Customer.find({ $or: custQueries }).select('_id').lean();
        customerIds = matchedCustomers.map((c) => c._id);
      } catch (custErr) {
        logger.warn({ err: custErr.message }, 'Failed to lookup customers for order search');
      }

      const searchOr = [
        { orderNo: { $regex: s, $options: 'i' } },
        { 'shippingAddress.name': { $regex: s, $options: 'i' } },
        { 'shippingAddress.phone': { $regex: s, $options: 'i' } },
        { 'shippingAddress.city': { $regex: s, $options: 'i' } },
        { 'shippingAddress.pincode': { $regex: s, $options: 'i' } },
        { 'billingAddress.phone': { $regex: s, $options: 'i' } },
        { 'billingAddress.name': { $regex: s, $options: 'i' } },
        { 'guest.name': { $regex: s, $options: 'i' } },
        { 'guest.email': { $regex: s, $options: 'i' } },
        { 'guest.phone': { $regex: s, $options: 'i' } },
        { 'items.batchNo': { $regex: s, $options: 'i' } },
        { 'items.name': { $regex: s, $options: 'i' } },
        { 'items.sku': { $regex: s, $options: 'i' } },
      ];

      if (cleanDigits && cleanDigits.length >= 7) {
        searchOr.push({ 'shippingAddress.phone': { $regex: cleanDigits, $options: 'i' } });
        searchOr.push({ 'billingAddress.phone': { $regex: cleanDigits, $options: 'i' } });
        searchOr.push({ 'guest.phone': { $regex: cleanDigits, $options: 'i' } });
      }

      if (customerIds.length > 0) {
        searchOr.push({ customer: { $in: customerIds } });
      }

      filter.$or = searchOr;
    }

    if (startDate || endDate) {
      filter.createdAt = {};
      if (startDate) filter.createdAt.$gte = new Date(startDate);
      if (endDate) filter.createdAt.$lte = new Date(endDate);
    }

    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 20));
    const skip = (pageNum - 1) * limitNum;

    const [orders, total] = await Promise.all([
      Order.find(filter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limitNum)
        .populate('customer', 'name email phone')
        .populate('invoices')
        .lean(),
      Order.countDocuments(filter),
    ]);

    return {
      items: orders.map((o) => this._enrichOrderFinancials(o)),
      pagination: {
        page: pageNum,
        limit: limitNum,
        total,
        totalPages: Math.ceil(total / limitNum),
      },
    };
  }

  /**
   * Get single order by orderNo for admin inspection
   */
  async getAdminOrderDetails(orderNo) {
    const s = String(orderNo || '').trim();
    const query = mongoose.isValidObjectId(s)
      ? { $or: [{ orderNo: s.toUpperCase() }, { _id: s }] }
      : { orderNo: s.toUpperCase() };

    // Unsuccessful/abandoned online payments must not appear in the CRM order details
    query.$nor = [
      {
        'payment.method': PAYMENT_METHOD.ONLINE,
        status: ORDER_STATUS.PENDING_PAYMENT,
      },
      {
        'payment.method': PAYMENT_METHOD.ONLINE,
        'payment.status': { $in: [PAYMENT_STATUS.PENDING, PAYMENT_STATUS.FAILED] },
        status: { $in: [ORDER_STATUS.PENDING_PAYMENT, ORDER_STATUS.CANCELLED] },
      },
    ];

    const order = await Order.findOne(query)
      .populate('customer', 'name email phone resellerStatus')
      .populate('reselling.reseller', 'name email phone resellerCode resellerBusinessName')
      .populate('invoices')
      .populate('items.product', 'name slug brand fabric')
      .populate('items.variant', 'sku color size mrp sellingPrice costPrice')
      .populate('items.batch', 'batchNo receivedOn supplier')
      .lean();

    if (!order) {
      throw AppError.notFound(`Order ${orderNo} not found or payment incomplete`);
    }

    return this._enrichOrderFinancials(order);
  }

  /**
   * Transitions an order's status strictly enforcing the state machine (§6.6 & Spec §2.3)
   */
  async transitionOrderStatus({ orderNo, targetStatus, actor, note = '', reason = '', shippingData = null }) {
    const order = await Order.findOne({ orderNo: orderNo.trim().toUpperCase() });
    if (!order) {
      throw AppError.notFound(`Order ${orderNo} not found`);
    }

    const currentStatus = order.status;
    if (currentStatus === targetStatus) {
      return order; // Idempotent
    }

    const isSuperAdmin = actor?.role === ROLES.SUPER_ADMIN || actor?.role === 'SUPER_ADMIN';

    // Spec §2.3: Delivered is final (no further status change except by SUPER_ADMIN with an explicit reason).
    if (currentStatus === ORDER_STATUS.DELIVERED) {
      if (!isSuperAdmin || !note?.trim()) {
        throw AppError.forbidden(
          'Orders in DELIVERED state are locked and cannot be modified without Super Admin authorization and an audit reason.'
        );
      }
    }

    const allowedNextStatuses = ALLOWED_TRANSITIONS[currentStatus] || [];
    if (!allowedNextStatuses.includes(targetStatus)) {
      throw AppError.badRequest(
        `Invalid status transition from '${currentStatus}' to '${targetStatus}'. Allowed: ${allowedNextStatuses.join(', ') || 'none'}`
      );
    }

    // Spec §2.3 & Acceptance Scenario 5: Moving to Shipped strictly requires courier + AWB
    if (targetStatus === ORDER_STATUS.SHIPPED) {
      const incomingCourier = shippingData?.courier || shippingData?.shipping?.courier;
      const incomingAwb = shippingData?.awb || shippingData?.shipping?.awb;
      const incomingTrackingUrl = shippingData?.trackingUrl || shippingData?.shipping?.trackingUrl;

      if (incomingCourier) {
        order.shipping = order.shipping || {};
        order.shipping.courier = incomingCourier.trim();
      }
      if (incomingAwb) {
        order.shipping = order.shipping || {};
        order.shipping.awb = incomingAwb.trim();
      }
      if (incomingTrackingUrl) {
        order.shipping = order.shipping || {};
        order.shipping.trackingUrl = incomingTrackingUrl.trim();
      }

      const effectiveCourier = order.shipping?.courier || order.shipment?.courier;
      const effectiveAwb = order.shipping?.awb || order.shipment?.awb;

      if (!effectiveCourier || !effectiveAwb) {
        throw AppError.badRequest(
          'Moving order to Shipped requires both courier partner and AWB tracking number.'
        );
      }

      order.shipping = order.shipping || {};
      order.shipping.courier = effectiveCourier;
      order.shipping.awb = effectiveAwb;
      order.shipping.shippedAt = order.shipping.shippedAt || new Date();

      // Synchronize manual Shipment document when transitioning to SHIPPED
      try {
        const Shipment = require('../shipping/models/shipment.model');
        const { SHIPMENT_STATUS, SHIPMENT_PROVIDER, SHIPMENT_TYPE } = require('@younora/shared-constants');
        let shipment = await Shipment.findOne({ order: order._id, type: SHIPMENT_TYPE.FORWARD });
        if (!shipment) {
          shipment = new Shipment({
            order: order._id,
            orderNo: order.orderNo,
            type: SHIPMENT_TYPE.FORWARD,
            provider: SHIPMENT_PROVIDER.MANUAL,
          });
        }
        shipment.provider = shipment.provider || SHIPMENT_PROVIDER.MANUAL;
        shipment.courier = effectiveCourier;
        shipment.awb = effectiveAwb;
        if (order.shipping?.trackingUrl) {
          shipment.trackingUrl = order.shipping.trackingUrl;
        }
        shipment.status = SHIPMENT_STATUS.IN_TRANSIT;
        shipment.pickedUpAt = shipment.pickedUpAt || order.shipping.shippedAt;
        shipment.trackingEvents.push({
          status: SHIPMENT_STATUS.IN_TRANSIT,
          activity: note || `Order dispatched via ${effectiveCourier} (AWB: ${effectiveAwb})`,
          timestamp: new Date(),
        });
        await shipment.save();
        order.shipment = shipment._id;
      } catch (shipErr) {
        logger.warn({ err: shipErr.message, orderNo }, 'Failed to sync shipment on SHIPPED transition');
      }
    }

    // If transitioning to DELIVERED, also mark linked Shipment as DELIVERED
    if (targetStatus === ORDER_STATUS.DELIVERED && order.shipment) {
      try {
        const Shipment = require('../shipping/models/shipment.model');
        const { SHIPMENT_STATUS } = require('@younora/shared-constants');
        await Shipment.findByIdAndUpdate(order.shipment, {
          $set: {
            status: SHIPMENT_STATUS.DELIVERED,
            deliveredAt: new Date(),
          },
          $push: {
            trackingEvents: {
              status: SHIPMENT_STATUS.DELIVERED,
              activity: note || 'Order marked as Delivered',
              timestamp: new Date(),
            },
          },
        });
      } catch (shipErr) {
        logger.warn({ err: shipErr.message, orderNo }, 'Failed to sync shipment on DELIVERED transition');
      }
    }

    // Handle cancellation side effects (stock release + refund if applicable)
    if (targetStatus === ORDER_STATUS.CANCELLED) {
      const cancelReason = (reason || note || '').trim() || 'Cancelled by staff';
      await this._handleOrderCancellation(order, actor, cancelReason);
      order.cancellation = {
        reason: cancelReason,
        cancelledAt: new Date(),
        cancelledBy: {
          id: actor?.id || actor?._id || null,
          name: actor?.name || actor?.fullName || 'Staff',
          role: actor?.role || 'ADMIN',
        },
      };
      order.notes = order.notes || [];
      order.notes.push({
        text: `Order cancelled: ${cancelReason}`,
        at: new Date(),
        by: actor?.name || actor?.fullName || 'Staff',
      });
      note = cancelReason;
    }

    // If transitioning from PENDING_PAYMENT to active fulfillment, commit stock reservation to sale
    if (currentStatus === ORDER_STATUS.PENDING_PAYMENT && targetStatus !== ORDER_STATUS.CANCELLED) {
      for (const item of order.items) {
        if (item.itemStatus === ORDER_ITEM_STATUS.ACTIVE) {
          const vId = item.variant?.toString();
          const allocations = [
            {
              batchId: item.batch,
              batchNo: item.batchNo,
              qty: item.qty,
            },
          ];
          await fifoService.commitReservationToSale({
            variantId: vId,
            allocations,
          }).catch((err) => {
            logger.warn({ err: err.message, orderNo }, 'Commit sale during status progression');
          });
        }
      }
    }

    order.status = targetStatus;
    order.statusHistory.push({
      status: targetStatus,
      at: new Date(),
      by: {
        id: actor?.id || actor?._id || null,
        role: actor?.role || 'SYSTEM',
        name: actor?.name || actor?.fullName || 'Staff',
      },
      note,
    });

    await order.save();
    logger.info({ orderNo, from: currentStatus, to: targetStatus }, 'Order status transitioned');

    // Emit lifecycle events with complete customer coordinates for in-app notifications
    if (targetStatus === ORDER_STATUS.CANCELLED) {
      eventBus.publish(EVENT_NAMES.ORDER_CANCELLED, {
        orderId: order._id,
        orderNo: order.orderNo,
        customerId: order.customer,
        userId: order.customer,
        reason: note,
      });
    } else if (targetStatus === ORDER_STATUS.SHIPPED) {
      eventBus.publish(EVENT_NAMES.ORDER_SHIPPED, {
        orderId: order._id,
        orderNo: order.orderNo,
        customerId: order.customer,
        userId: order.customer,
        courier: order.shipping?.courier || 'Courier',
        awb: order.shipping?.awb || '',
      });
    } else if (targetStatus === ORDER_STATUS.OUT_FOR_DELIVERY) {
      eventBus.publish(EVENT_NAMES.ORDER_OUT_FOR_DELIVERY, {
        orderId: order._id,
        orderNo: order.orderNo,
        customerId: order.customer,
        userId: order.customer,
      });
    } else if (targetStatus === ORDER_STATUS.DELIVERED) {
      eventBus.publish(EVENT_NAMES.ORDER_DELIVERED, {
        orderId: order._id,
        orderNo: order.orderNo,
        customerId: order.customer,
        userId: order.customer,
      });
      const resellerService = require('../reselling/reseller.service');
      await resellerService.recordOrderDeliveryEarnings(order._id).catch((err) => {
        logger.error({ err: err.message, orderNo }, 'Failed to record reselling earnings on delivery');
      });
    }

    return order;
  }

  /**
   * Spec §2.3 & Acceptance Scenario 6: Audited editing of courier and AWB
   */
  async updateOrderShipping(orderNo, shippingData, actor) {
    const order = await Order.findOne({ orderNo: orderNo.trim().toUpperCase() });
    if (!order) {
      throw AppError.notFound(`Order ${orderNo} not found`);
    }

    const { courier, awb, trackingUrl, shippedAt } = shippingData;
    if (!courier?.trim() || !awb?.trim()) {
      throw AppError.badRequest('Both courier partner and AWB number are required to update shipping details.');
    }

    const oldCourier = order.shipping?.courier || 'None';
    const oldAwb = order.shipping?.awb || 'None';

    order.shipping = order.shipping || {};
    order.shipping.courier = courier.trim();
    order.shipping.awb = awb.trim();
    if (trackingUrl !== undefined) {
      order.shipping.trackingUrl = trackingUrl ? trackingUrl.trim() : null;
    }
    if (shippedAt) {
      order.shipping.shippedAt = new Date(shippedAt);
    } else if (!order.shipping.shippedAt && order.status === ORDER_STATUS.SHIPPED) {
      order.shipping.shippedAt = new Date();
    }

    order.notes.push({
      text: `Shipping details updated: Courier '${oldCourier}' → '${courier.trim()}', AWB '${oldAwb}' → '${awb.trim()}'`,
      at: new Date(),
      by: actor?.name || actor?.fullName || 'Staff',
    });

    // Also synchronize manual Shipment document so CRM Shipments list reflects manual dispatch
    try {
      const Shipment = require('../shipping/models/shipment.model');
      const { SHIPMENT_STATUS, SHIPMENT_PROVIDER, SHIPMENT_TYPE } = require('@younora/shared-constants');
      let shipment = await Shipment.findOne({ order: order._id, type: SHIPMENT_TYPE.FORWARD });
      if (!shipment) {
        shipment = new Shipment({
          order: order._id,
          orderNo: order.orderNo,
          type: SHIPMENT_TYPE.FORWARD,
          provider: SHIPMENT_PROVIDER.MANUAL,
        });
      }
      shipment.provider = SHIPMENT_PROVIDER.MANUAL;
      shipment.courier = courier.trim();
      shipment.awb = awb.trim();
      if (trackingUrl !== undefined) {
        shipment.trackingUrl = trackingUrl ? trackingUrl.trim() : null;
      }
      if (!shipment.status) {
        shipment.status = SHIPMENT_STATUS.CREATED;
      }
      shipment.trackingEvents.push({
        status: shipment.status || SHIPMENT_STATUS.CREATED,
        activity: `Manual courier updated: ${courier.trim()} (AWB: ${awb.trim()})`,
        timestamp: new Date(),
      });
      await shipment.save();
      order.shipment = shipment._id;
    } catch (shipErr) {
      logger.warn({ err: shipErr.message, orderNo }, 'Failed to sync manual shipment document');
    }

    await order.save();
    logger.info({ orderNo, courier, awb }, 'Order shipping details updated and audited');
    return order;
  }

  /**
   * Handles stock replenishment and refund when order is cancelled
   */
  async _handleOrderCancellation(order, actor, note) {
    // 1. Release reserved/sold stock back to original batches
    const allocationsByVariant = new Map();
    order.items.forEach((item) => {
      if (item.itemStatus === ORDER_ITEM_STATUS.ACTIVE) {
        const vId = item.variant.toString();
        if (!allocationsByVariant.has(vId)) allocationsByVariant.set(vId, []);
        allocationsByVariant.get(vId).push({
          batchId: item.batch,
          batchNo: item.batchNo,
          qty: item.qty,
        });
        item.itemStatus = ORDER_ITEM_STATUS.CANCELLED;
      }
    });

    const isPendingPayment = order.status === ORDER_STATUS.PENDING_PAYMENT;

    for (const [vId, allocations] of allocationsByVariant.entries()) {
      if (isPendingPayment) {
        await fifoService.releaseReservation({
          variantId: vId,
          allocations,
          refType: 'ORDER',
          refId: order.orderNo,
          actor: actor?.id || actor?._id,
          note: `Order cancelled (${order.orderNo}): ${note}`,
        }).catch((err) => {
          logger.error({ err, orderNo: order.orderNo, variantId: vId }, 'Stock release on cancel failed');
        });
      } else {
        await fifoService.restockCancelledSale({
          variantId: vId,
          allocations,
          refType: 'ORDER',
          refId: order.orderNo,
          actor: actor?.id || actor?._id,
          note: `Order cancelled (${order.orderNo}): ${note}`,
        }).catch((err) => {
          logger.error({ err, orderNo: order.orderNo, variantId: vId }, 'Stock restock on cancel failed');
        });
      }
    }

    // 2. If online payment was captured or advance paid, issue Razorpay refund
    const hasOnlinePaid =
      (order.payment?.status === PAYMENT_STATUS.PAID ||
        order.payment?.status === PAYMENT_STATUS.PARTIALLY_PAID) &&
      order.payment.razorpayPaymentId &&
      (order.paidAmount > 0 || order.pricing.grandTotal > 0);

    if (hasOnlinePaid) {
      try {
        const refundAmount = order.paidAmount > 0 ? order.paidAmount : order.pricing.grandTotal;
        const rzpRefund = await razorpayService.createRefund({
          paymentId: order.payment.razorpayPaymentId,
          amount: refundAmount,
          notes: {
            orderNo: order.orderNo,
            reason: note || 'Order cancelled before shipment',
          },
        });

        order.payment.status = PAYMENT_STATUS.REFUNDED;
        await Payment.findOneAndUpdate(
          { order: order._id },
          {
            status: 'REFUNDED',
            $push: {
              refunds: {
                razorpayRefundId: rzpRefund.id,
                amount: refundAmount,
                status: 'PROCESSED',
                reason: note,
                at: new Date(),
              },
            },
          }
        );
      } catch (refundErr) {
        logger.error({ err: refundErr.message, orderNo: order.orderNo }, 'Automated refund failed on cancellation');
      }
    }

    // 3. Cancel reseller margin if applicable
    if (order.reselling?.isResellerOrder) {
      order.reselling.marginStatus = 'CANCELLED';
      await Order.findByIdAndUpdate(order._id, {
        'reselling.marginStatus': 'CANCELLED',
      }).catch(() => {});
      const WalletTransaction = require('../reselling/models/walletTransaction.model');
      await WalletTransaction.updateMany(
        {
          order: order._id,
          status: WALLET_TRANSACTION_STATUS.PENDING,
        },
        {
          $set: {
            status: WALLET_TRANSACTION_STATUS.REVERSED,
            note: 'Reversed due to order cancellation',
          },
        }
      ).catch((err) => {
        logger.error({ err: err.message, orderNo: order.orderNo }, 'Failed to reverse reseller margin on order cancel');
      });
    }
  }

  /**
   * Attaches packaging proof (image/video URL) for fulfillment verification
   */
  async attachPackingProof(orderNo, { url, publicId = null, type = 'IMAGE' }, adminUser) {
    const order = await Order.findOne({ orderNo: orderNo.trim().toUpperCase() });
    if (!order) {
      throw AppError.notFound(`Order ${orderNo} not found`);
    }

    order.packingProof.push({
      url,
      publicId,
      type,
      at: new Date(),
      by: {
        id: adminUser._id,
        name: adminUser.fullName || adminUser.name || 'Staff',
      },
    });

    await order.save();
    return order;
  }

  /**
   * Creates a manual order taken via phone/WhatsApp (source: ADMIN)
   */
  async createManualOrder(data, adminUser) {
    const { items, customer, guest, shippingAddress, billingAddress, paymentMethod, notes } = data;

    if (!items || !items.length) {
      throw AppError.badRequest('At least one line item is required');
    }
    if (!shippingAddress) {
      throw AppError.badRequest('Shipping address is required');
    }

    // 1. Resolve & normalize customer / guest identities
    let resolvedCustomerId = null;
    let resolvedGuest = null;

    if (customer && (typeof customer === 'string' || mongoose.isObjectIdOrHexString(customer))) {
      resolvedCustomerId = customer;
    } else if (customer && typeof customer === 'object') {
      if (customer._id && mongoose.isObjectIdOrHexString(customer._id)) {
        resolvedCustomerId = customer._id;
      } else {
        // Customer was provided as an inline object { name, phone, email }
        const cleanPhone = (customer.phone || '').replace(/\D/g, '').slice(-10);
        const query = [];
        if (cleanPhone) query.push({ phone: cleanPhone });
        if (customer.email) query.push({ email: customer.email.toLowerCase().trim() });

        let existingCust = null;
        if (query.length > 0) {
          existingCust = await Customer.findOne({ $or: query });
        }

        if (existingCust) {
          resolvedCustomerId = existingCust._id;
        } else {
          resolvedGuest = {
            name: (customer.name || guest?.name || 'Customer').trim(),
            phone: cleanPhone || (guest?.phone || '').trim(),
            email: (customer.email || guest?.email || '').trim().toLowerCase() || null,
          };
        }
      }
    }

    if (!resolvedCustomerId && guest) {
      const cleanPhone = (guest.phone || '').replace(/\D/g, '').slice(-10);
      const query = [];
      if (cleanPhone) query.push({ phone: cleanPhone });
      if (guest.email) query.push({ email: guest.email.toLowerCase().trim() });

      let existingCust = null;
      if (query.length > 0) {
        existingCust = await Customer.findOne({ $or: query });
      }

      if (existingCust) {
        resolvedCustomerId = existingCust._id;
        resolvedGuest = null;
      } else {
        resolvedGuest = {
          name: (guest.name || 'Guest Buyer').trim(),
          phone: cleanPhone || (guest.phone || '').trim(),
          email: (guest.email || '').trim().toLowerCase() || null,
        };
      }
    }

    // 2. Normalize addresses (handles both line1 / addressLine1, pincode / postalCode, name / fullName)
    const normalizeAddress = (rawAddr, fallbackName = '', fallbackPhone = '') => {
      if (!rawAddr) return null;
      return {
        name: (rawAddr.name || rawAddr.fullName || fallbackName || 'Customer').trim(),
        phone: (rawAddr.phone || fallbackPhone || '').trim(),
        line1: (rawAddr.line1 || rawAddr.addressLine1 || '').trim(),
        line2: (rawAddr.line2 || rawAddr.addressLine2 || '').trim(),
        landmark: (rawAddr.landmark || '').trim(),
        city: (rawAddr.city || '').trim(),
        state: (rawAddr.state || 'Delhi').trim(),
        stateCode: (rawAddr.stateCode || '07').trim(),
        pincode: String(rawAddr.pincode || rawAddr.postalCode || '').trim(),
        country: (rawAddr.country === 'India' ? 'IN' : rawAddr.country || 'IN').trim(),
      };
    };

    const defaultName = resolvedGuest?.name || (typeof customer === 'object' && customer?.name) || 'Customer';
    const defaultPhone = resolvedGuest?.phone || (typeof customer === 'object' && customer?.phone) || '';

    const normalizedShipping = normalizeAddress(shippingAddress, defaultName, defaultPhone);
    if (!normalizedShipping || !normalizedShipping.line1 || !normalizedShipping.city || !normalizedShipping.pincode) {
      throw AppError.badRequest('Address line 1, city, and pincode are required for shipping address');
    }
    if (!normalizedShipping.phone) {
      normalizedShipping.phone = defaultPhone || '9876543210';
    }

    const normalizedBilling = billingAddress
      ? normalizeAddress(billingAddress, defaultName, defaultPhone)
      : normalizedShipping;
    if (!normalizedBilling.phone) {
      normalizedBilling.phone = normalizedShipping.phone;
    }

    const settings = await Settings.getSettings();

    // 3. Load variants and products
    const variantIds = items.map((i) => i.variantId);
    const variants = await Variant.find({ _id: { $in: variantIds } })
      .populate('product')
      .lean();

    const variantMap = new Map();
    variants.forEach((v) => variantMap.set(v._id.toString(), v));

    const pricingEngineItems = [];
    for (const item of items) {
      const variant = variantMap.get(item.variantId.toString());
      if (!variant) throw AppError.badRequest(`Variant ${item.variantId} not found`);
      const product = variant.product;
      if (!product || product.isDeleted || product.status !== PRODUCT_STATUS.ACTIVE) {
        throw AppError.badRequest(`Product '${product ? product.name : item.variantId}' is not active`);
      }

      pricingEngineItems.push({
        variantId: variant._id,
        productId: product._id,
        categoryId: product.category,
        qty: item.qty,
        baseSellingPrice: variant.sellingPrice,
        mrp: variant.mrp,
        gstPercent: product.gstPercent ?? 0,
        resellingEnabled: false,
      });
    }

    // 4. Pricing
    const pMethod = paymentMethod || PAYMENT_METHOD.COD;
    let customShippingRate = null;
    if (normalizedShipping.pincode) {
      try {
        const ShippingPrice = require('../shipping/models/shippingPrice.model');
        const pinRate = await ShippingPrice.findOne({
          pincode: String(normalizedShipping.pincode).trim(),
          isActive: true,
        }).lean();
        if (pinRate && typeof pinRate.price === 'number') {
          customShippingRate = pinRate.price;
        }
      } catch {
        // Fallback silently to settings default flatFee
      }
    }

    const pricing = calculatePriceBreakup({
      items: pricingEngineItems,
      deliveryAddress: {
        stateCode: normalizedShipping.stateCode || settings.store?.stateCode || '07',
        pincode: normalizedShipping.pincode,
      },
      paymentMethod: pMethod,
      shippingFeeOverride: customShippingRate,
      settings,
    });

    const orderNo = await generateOrderNo();

    // 3. FIFO Reservation
    const reservedBatchRecords = [];
    for (const item of items) {
      const reservation = await fifoService.reserveStock({
        variantId: item.variantId,
        qty: item.qty,
        refType: 'ORDER',
        refId: orderNo,
        actor: adminUser._id,
        note: `Manual order reservation ${orderNo}`,
      });

      reservedBatchRecords.push({
        variantId: item.variantId,
        allocations: reservation.allocations,
      });
    }

    // 4. Assemble lines
    const orderItems = [];
    const pricingLineMap = new Map();
    pricing.items.forEach((pItem) => {
      pricingLineMap.set(pItem.variantId.toString(), pItem);
    });

    for (const record of reservedBatchRecords) {
      const variant = variantMap.get(record.variantId.toString());
      const product = variant.product;
      const pLine = pricingLineMap.get(record.variantId.toString());

      for (const alloc of record.allocations) {
        const splitRatio = alloc.qty / pLine.qty;
        const splitTaxable = Math.round((pLine.taxableValue || 0) * splitRatio);
        const splitGst = Math.round((pLine.gstAmount || 0) * splitRatio);
        const splitLineTotal = pLine.effectiveSellingPrice * alloc.qty;

        orderItems.push({
          product: product._id,
          variant: variant._id,
          name: product.name,
          sku: variant.sku,
          color: variant.color,
          size: variant.size,
          hsnCode: product.hsnCode || '',
          gstPercent: product.gstPercent ?? 0,
          batchNo: alloc.batchNo,
          batch: alloc.batchId,
          mrp: variant.mrp,
          baseSellingPrice: variant.sellingPrice,
          marginPerUnit: 0,
          sellingPrice: pLine.effectiveSellingPrice,
          qty: alloc.qty,
          discount: 0,
          taxableValue: splitTaxable,
          gstAmount: splitGst,
          lineTotal: splitLineTotal,
          itemStatus: ORDER_ITEM_STATUS.ACTIVE,
        });
      }
    }

    const initialPaid = Math.max(0, Math.round(Number(data.paidAmount) || 0));
    const isFullyPaid = initialPaid >= pricing.grandTotal;
    const isPartiallyPaid = initialPaid > 0 && initialPaid < pricing.grandTotal;

    const paymentStatus = isFullyPaid
      ? PAYMENT_STATUS.PAID
      : isPartiallyPaid
      ? PAYMENT_STATUS.PARTIALLY_PAID
      : (pMethod === PAYMENT_METHOD.COD ? PAYMENT_STATUS.COD_PENDING : PAYMENT_STATUS.PENDING);

    const initialPayments = initialPaid > 0 ? [
      {
        amount: initialPaid,
        mode: data.paymentMode || (pMethod === PAYMENT_METHOD.COD ? 'CASH' : 'BANK'),
        reference: data.paymentRef || '',
        at: new Date(),
        by: {
          id: adminUser._id,
          name: adminUser.fullName || adminUser.name || 'Staff',
          role: 'STAFF',
        },
        note: data.paymentNote || 'Payment recorded at order creation',
      },
    ] : [];

    const orderDoc = new Order({
      orderNo,
      customer: resolvedCustomerId,
      guest: resolvedGuest,
      items: orderItems,
      shippingAddress: normalizedShipping,
      billingAddress: normalizedBilling,
      pricing: {
        itemsTotal: pricing.itemsTotal,
        discount: 0,
        couponCode: null,
        couponDiscount: 0,
        taxableAmount: pricing.taxableAmount,
        gstTotal: pricing.gstTotal,
        shippingFee: pricing.shippingFee,
        codFee: pricing.codFee,
        roundOff: pricing.roundOff,
        grandTotal: pricing.grandTotal,
      },
      payment: {
        method: pMethod,
        status: paymentStatus,
        paidAt: initialPaid > 0 ? new Date() : null,
      },
      paidAmount: initialPaid,
      dueAmount: Math.max(0, pricing.grandTotal - initialPaid),
      payments: initialPayments,
      status: ORDER_STATUS.CONFIRMED,
      statusHistory: [
        {
          status: ORDER_STATUS.CONFIRMED,
          at: new Date(),
          by: {
            id: adminUser._id,
            role: 'STAFF',
            name: adminUser.fullName || adminUser.name || 'Staff',
          },
          note: `Manual order created by staff: ${notes || ''}`,
        },
      ],
      reselling: {
        isResellerOrder: false,
      },
      source: ORDER_SOURCE.ADMIN,
      notes: notes ? [{ text: notes, at: new Date(), by: adminUser.name || 'Staff' }] : [],
    });

    await orderDoc.save();

    // Commit reservations to sale
    for (const record of reservedBatchRecords) {
      await fifoService.commitReservationToSale({
        variantId: record.variantId,
        allocations: record.allocations,
      }).catch(() => {});
    }

    // Generate invoices
    const invoices = await invoiceService.generateInvoicesForOrder(orderDoc);
    orderDoc.invoices = invoices.map((inv) => inv._id);
    await orderDoc.save();

    // ===========================================================================
    // PRODUCTION ASYNC DISPATCH:
    // In production, forward shipment creation is enqueued asynchronously.
    // ===========================================================================
    if (require('../../config/env').isThirdPartyShippingEnabled()) {
      const jobRunner = require('../../core/jobs');
      await jobRunner
        .enqueue({
          type: 'CREATE_FORWARD_SHIPMENT',
          payload: { orderId: orderDoc._id, orderNo: orderDoc.orderNo },
          idempotencyKey: `shipment-${orderDoc.orderNo}`,
        })
        .catch((err) => {
          logger.error({ err, orderNo: orderDoc.orderNo }, 'Failed to enqueue shipment job for manual order');
        });
    }

    eventBus.publish(EVENT_NAMES.ORDER_PLACED, {
      orderId: orderDoc._id,
      orderNo: orderDoc.orderNo,
      grandTotal: orderDoc.pricing.grandTotal,
    });

    return orderDoc;
  }

  /**
   * Adds an offline or recorded payment to an order (POST /admin/orders/:orderNo/payments)
   */
  async addOrderPayment(orderNo, paymentData, adminUser) {
    const order = await Order.findOne({ orderNo: orderNo.trim().toUpperCase() });
    if (!order) {
      throw AppError.notFound(`Order ${orderNo} not found`);
    }

    const amount = Math.round(Number(paymentData.amount) || 0);
    if (amount <= 0) {
      throw AppError.badRequest('Payment amount must be greater than 0 paise');
    }

    const total = order.pricing?.finalPrice || order.pricing?.grandTotal || 0;
    const currentDue = order.dueAmount ?? Math.max(0, total - (order.paidAmount || 0));

    if (amount > currentDue) {
      throw AppError.badRequest(
        `Payment amount (₹${(amount / 100).toFixed(2)}) cannot exceed due amount (₹${(currentDue / 100).toFixed(2)})`
      );
    }

    const newPayment = {
      amount,
      mode: paymentData.mode || 'CASH',
      reference: paymentData.reference || '',
      at: new Date(),
      by: {
        id: adminUser?._id || null,
        name: adminUser?.fullName || adminUser?.name || 'Staff',
        role: adminUser?.role || 'STAFF',
      },
      note: paymentData.note || '',
    };

    order.payments = order.payments || [];
    order.payments.push(newPayment);
    order.paidAmount = (order.paidAmount || 0) + amount;
    order.dueAmount = Math.max(0, currentDue - amount);

    if (order.dueAmount === 0) {
      order.payment.status = PAYMENT_STATUS.PAID;
      order.payment.paidAt = new Date();
    } else {
      order.payment.status = PAYMENT_STATUS.PARTIALLY_PAID;
    }

    order.statusHistory.push({
      status: order.status,
      at: new Date(),
      by: {
        id: adminUser?._id || null,
        role: 'STAFF',
        name: adminUser?.fullName || adminUser?.name || 'Staff',
      },
      note: `Payment of ₹${(amount / 100).toFixed(2)} received via ${newPayment.mode}${newPayment.reference ? ` (Ref: ${newPayment.reference})` : ''}`,
    });

    await order.save();
    return order;
  }
}

const orderService = new OrderService();
orderService.ALLOWED_TRANSITIONS = ALLOWED_TRANSITIONS;

module.exports = orderService;

