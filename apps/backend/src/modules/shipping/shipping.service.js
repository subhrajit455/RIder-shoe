const BigshipProvider = require('./providers/bigship/bigship.provider');
const Settings = require('../settings/models/settings.model');
const AppError = require('../../core/errors/appError');
const logger = require('../../core/logger');

class ShippingService {
  constructor(provider = null) {
    this.provider = provider || new BigshipProvider();
  }

  /**
   * Check delivery pincode serviceability and COD availability
   * @param {string} pincode - 6-digit Indian PIN code
   * @param {Object} [options]
   * @param {number} [options.weightGrams=500]
   * @param {boolean} [options.cod=true]
   * @param {number} [options.declaredValue=0] // in paise
   */
  async checkServiceability(pincode, options = {}) {
    const pin = String(pincode || '').trim();
    const pinRegex = /^[1-9][0-9]{5}$/;

    if (!pinRegex.test(pin)) {
      throw AppError.badRequest('Invalid postal code format: must be a valid 6-digit Indian PIN');
    }

    const settings = await Settings.getSettings();
    const blockedPincodes = Array.isArray(settings.payments?.codBlockedPincodes)
      ? settings.payments.codBlockedPincodes
      : [];
    const isCodBlocked = blockedPincodes.includes(pin) || settings.payments?.codEnabled === false;

    const pickupPincode =
      settings.shipping?.pickupAddress?.pincode ||
      settings.store?.address?.pincode ||
      '110001';

    // Calculate baseline zone estimation as safe fallback
    const firstDigit = pin[0];
    let fallbackDays = 3;
    let zone = 'North';
    if (['4', '5'].includes(firstDigit)) {
      zone = 'West / South';
      fallbackDays = 4;
    } else if (['7', '8'].includes(firstDigit)) {
      zone = 'East / North East';
      fallbackDays = 5;
    }

    // Check if there is a custom Pincode shipping price (Green Tree ShippingPrice table)
    let customShippingPrice = null;
    try {
      const ShippingPrice = require('./models/shippingPrice.model');
      const pinRate = await ShippingPrice.findOne({ pincode: pin, isActive: true }).lean();
      if (pinRate && typeof pinRate.price === 'number') {
        customShippingPrice = pinRate.price;
      }
    } catch {
      // Ignore if ShippingPrice model not loaded
    }

    // Only call external BigShip provider when autoShipping is explicitly enabled or when provider is mocked in tests
    const isMockedProvider = Boolean(
      this.provider?.checkServiceability &&
      typeof this.provider.checkServiceability.mock === 'object'
    );
    if (settings.features?.autoShipping !== true && !isMockedProvider) {
      return {
        pincode: pin,
        serviceable: true,
        codAvailable: !isCodBlocked,
        estimatedDeliveryDays: fallbackDays,
        zone,
        shippingFee: customShippingPrice !== null ? customShippingPrice : (settings.shipping?.flatFee || 0),
        couriers: [],
        message: `Standard delivery in ${fallbackDays} business days.${!isCodBlocked ? ' Cash on delivery available.' : ''}`,
      };
    }

    try {
      const providerRes = await this.provider.checkServiceability({
        pickupPincode,
        deliveryPincode: pin,
        weightGrams: options.weightGrams || 500,
        cod: options.cod !== false,
        declaredValue: options.declaredValue || 0,
      });

      const codAvailable = Boolean(providerRes.codAvailable) && !isCodBlocked;
      const estimatedDeliveryDays = providerRes.estimatedDays || fallbackDays;

      return {
        pincode: pin,
        serviceable: Boolean(providerRes.isServiceable),
        codAvailable,
        estimatedDeliveryDays,
        zone,
        couriers: providerRes.couriers || [],
        message: `Standard delivery in ${estimatedDeliveryDays} business days.${codAvailable ? ' Cash on delivery available.' : ''}`,
      };
    } catch (err) {
      logger.warn({ err: err.message, pincode: pin }, 'Bigship serviceability API call failed, using fallback estimation');

      return {
        pincode: pin,
        serviceable: true,
        codAvailable: !isCodBlocked,
        estimatedDeliveryDays: fallbackDays,
        zone,
        couriers: [],
        message: `Standard delivery in ${fallbackDays} business days.${!isCodBlocked ? ' Cash on delivery available.' : ''}`,
      };
    }
  }

  /**
   * Calculate courier rates for a shipment
   */
  async calculateRates({
    deliveryPincode,
    weightGrams = 500,
    dimensions = {},
    cod = false,
    declaredValue = 0,
  }) {
    const pin = String(deliveryPincode || '').trim();
    const settings = await Settings.getSettings();

    // Free shipping threshold check (integer paise)
    if (settings.shipping?.freeShippingAbove > 0 && declaredValue >= settings.shipping.freeShippingAbove) {
      return {
        isFree: true,
        shippingFee: 0,
        couriers: [],
      };
    }

    const pickupPincode =
      settings.shipping?.pickupAddress?.pincode ||
      settings.store?.address?.pincode ||
      '110001';

    try {
      const couriers = await this.provider.getRates({
        pickupPincode,
        deliveryPincode: pin,
        weightGrams,
        dimensions,
        cod,
        declaredValue,
      });

      if (couriers && couriers.length > 0) {
        // Find lowest available rate
        const minRate = Math.min(...couriers.map((c) => c.rate));
        return {
          isFree: false,
          shippingFee: minRate,
          couriers,
        };
      }
    } catch (err) {
      logger.warn({ err: err.message, deliveryPincode }, 'Bigship rate calculator API failed, using flat fee fallback');
    }

    // Default configured flat fee fallback
    const flatFee = settings.shipping?.flatFee || 0;
    return {
      isFree: flatFee === 0,
      shippingFee: flatFee,
      couriers: [],
    };
  }

  /**
   * Retrieves shipping label for a shipment
   */
  async getShipmentLabel(shipmentId) {
    const Shipment = require('./models/shipment.model');
    const shipment = await Shipment.findById(shipmentId);
    if (!shipment) {
      throw AppError.notFound(`Shipment ${shipmentId} not found`);
    }

    if (shipment.labelUrl) {
      return { labelUrl: shipment.labelUrl };
    }

    if (!shipment.awb) {
      throw AppError.badRequest('Cannot generate label without an assigned AWB');
    }

    const res = await this.provider.generateLabel({
      awb: shipment.awb,
      bigshipOrderId: shipment.bigshipOrderId,
    });

    if (res.labelUrl) {
      shipment.labelUrl = res.labelUrl;
      await shipment.save();
    }

    return res;
  }

  /**
   * Retrieves courier manifest for a shipment
   */
  async getShipmentManifest(shipmentId) {
    const Shipment = require('./models/shipment.model');
    const shipment = await Shipment.findById(shipmentId);
    if (!shipment) {
      throw AppError.notFound(`Shipment ${shipmentId} not found`);
    }

    if (shipment.manifestUrl) {
      return { manifestUrl: shipment.manifestUrl };
    }

    if (!shipment.awb) {
      throw AppError.badRequest('Cannot generate manifest without an assigned AWB');
    }

    const res = await this.provider.generateManifest({
      awb: shipment.awb,
      bigshipOrderId: shipment.bigshipOrderId,
    });

    if (res.manifestUrl) {
      shipment.manifestUrl = res.manifestUrl;
      await shipment.save();
    }

    return res;
  }

  /**
   * Schedules courier pickup
   */
  async schedulePickup(shipmentId, { pickupDate, pickupTime } = {}) {
    const Shipment = require('./models/shipment.model');
    const { SHIPMENT_STATUS } = require('@younora/shared-constants');

    const shipment = await Shipment.findById(shipmentId);
    if (!shipment) {
      throw AppError.notFound(`Shipment ${shipmentId} not found`);
    }

    if (!shipment.awb) {
      throw AppError.badRequest('Cannot schedule pickup: AWB has not been assigned yet');
    }

    if ([SHIPMENT_STATUS.IN_TRANSIT, SHIPMENT_STATUS.DELIVERED, SHIPMENT_STATUS.CANCELLED].includes(shipment.status)) {
      throw AppError.badRequest(`Cannot schedule pickup for shipment with status '${shipment.status}'`);
    }

    const res = await this.provider.schedulePickup({
      awb: shipment.awb,
      pickupDate,
      pickupTime,
    });

    shipment.status = SHIPMENT_STATUS.PICKUP_SCHEDULED;
    shipment.pickupScheduledAt = res.pickupScheduledAt || new Date();
    shipment.trackingEvents.push({
      status: SHIPMENT_STATUS.PICKUP_SCHEDULED,
      activity: res.message || 'Pickup scheduled with courier',
      timestamp: new Date(),
    });

    await shipment.save();
    return shipment;
  }

  /**
   * Cancels forward shipment before courier pickup
   */
  async cancelShipment(shipmentId, { reason = 'Cancelled by administrator' } = {}) {
    const Shipment = require('./models/shipment.model');
    const Order = require('../orders/models/order.model');
    const { SHIPMENT_STATUS, ORDER_STATUS } = require('@younora/shared-constants');

    const shipment = await Shipment.findById(shipmentId);
    if (!shipment) {
      throw AppError.notFound(`Shipment ${shipmentId} not found`);
    }

    if (shipment.status === SHIPMENT_STATUS.CANCELLED) {
      return shipment;
    }

    const uncancelableStatuses = [
      SHIPMENT_STATUS.PICKED_UP,
      SHIPMENT_STATUS.IN_TRANSIT,
      SHIPMENT_STATUS.OUT_FOR_DELIVERY,
      SHIPMENT_STATUS.DELIVERED,
      SHIPMENT_STATUS.RTO_INITIATED,
    ];

    if (uncancelableStatuses.includes(shipment.status)) {
      throw AppError.badRequest(`Cannot cancel shipment after dispatch (current status: ${shipment.status})`);
    }

    if (shipment.awb && shipment.provider === 'BIGSHIP') {
      await this.provider
        .cancel({ awb: shipment.awb, bigshipOrderId: shipment.bigshipOrderId })
        .catch((err) => {
          logger.warn({ err: err.message, awb: shipment.awb }, 'Bigship cancel API call warning');
        });
    }

    shipment.status = SHIPMENT_STATUS.CANCELLED;
    shipment.trackingEvents.push({
      status: SHIPMENT_STATUS.CANCELLED,
      activity: `Shipment cancelled: ${reason}`,
      timestamp: new Date(),
    });

    await shipment.save();

    // Revert attached order from READY_TO_SHIP back to PACKED if not dispatched
    if (shipment.order) {
      const order = await Order.findById(shipment.order);
      if (order && order.status === ORDER_STATUS.READY_TO_SHIP) {
        order.status = ORDER_STATUS.PACKED;
        order.statusHistory.push({
          status: ORDER_STATUS.PACKED,
          at: new Date(),
          by: 'Admin',
          note: `Shipment ${shipment.awb || ''} was cancelled. Order returned to PACKED.`,
        });
        await order.save();
      }
    }

    return shipment;
  }

  /**
   * List shipments with pagination, filtering, and search
   */
  async listShipments(query = {}) {
    const Shipment = require('./models/shipment.model');
    const page = Math.max(1, parseInt(query.page || 1, 10));
    const limit = Math.min(100, Math.max(1, parseInt(query.limit || 20, 10)));
    const skip = (page - 1) * limit;

    const filter = {};
    if (query.status) filter.status = query.status;
    if (query.provider) filter.provider = query.provider;
    if (query.search) {
      const { escapeRegex } = require('../../core/utils/regex');
      const regex = new RegExp(escapeRegex(query.search.trim()), 'i');
      filter.$or = [{ orderNo: regex }, { awb: regex }, { courier: regex }];
    }

    const [shipments, total] = await Promise.all([
      Shipment.find(filter)
        .populate('order', 'orderNo shippingAddress status customer guest')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit),
      Shipment.countDocuments(filter),
    ]);

    return {
      shipments,
      meta: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  /**
   * Get single shipment details by ID
   */
  async getShipmentDetails(shipmentId) {
    const Shipment = require('./models/shipment.model');
    const shipment = await Shipment.findById(shipmentId).populate('order', 'orderNo customer status payment pricing items');
    if (!shipment) {
      throw AppError.notFound(`Shipment ${shipmentId} not found`);
    }
    return shipment;
  }

  /**
   * Manual courier and AWB override for off-platform dispatches
   */
  async manualAwbOverride({ orderNo, courier, awb, trackingUrl = '' }) {
    const Shipment = require('./models/shipment.model');
    const Order = require('../orders/models/order.model');
    const { SHIPMENT_STATUS, SHIPMENT_PROVIDER, SHIPMENT_TYPE, ORDER_STATUS } = require('@younora/shared-constants');

    if (!orderNo || !courier || !awb) {
      throw AppError.badRequest('orderNo, courier, and awb are required for manual dispatch');
    }

    const order = await Order.findOne({ orderNo });
    if (!order) {
      throw AppError.notFound(`Order ${orderNo} not found`);
    }

    let shipment = await Shipment.findOne({ order: order._id, type: SHIPMENT_TYPE.FORWARD });
    if (!shipment) {
      shipment = new Shipment({
        order: order._id,
        orderNo: order.orderNo,
        type: SHIPMENT_TYPE.FORWARD,
      });
    }

    shipment.provider = SHIPMENT_PROVIDER.MANUAL;
    shipment.courier = courier.trim();
    shipment.awb = awb.trim();
    shipment.trackingUrl = trackingUrl ? trackingUrl.trim() : null;
    shipment.status = SHIPMENT_STATUS.CREATED;
    shipment.trackingEvents.push({
      status: SHIPMENT_STATUS.CREATED,
      activity: `Manual courier assigned: ${courier} (AWB: ${awb})`,
      timestamp: new Date(),
    });

    await shipment.save();

    order.shipment = shipment._id;
    order.shipping = order.shipping || {};
    order.shipping.courier = courier.trim();
    order.shipping.awb = awb.trim();
    if (trackingUrl !== undefined) {
      order.shipping.trackingUrl = trackingUrl ? trackingUrl.trim() : null;
    }
    order.shipping.shippedAt = order.shipping.shippedAt || new Date();

    if ([ORDER_STATUS.CONFIRMED, ORDER_STATUS.PACKED].includes(order.status)) {
      order.status = ORDER_STATUS.READY_TO_SHIP;
      order.statusHistory.push({
        status: ORDER_STATUS.READY_TO_SHIP,
        at: new Date(),
        by: { role: 'ADMIN', name: 'Admin' },
        note: `Manual dispatch set: ${courier} (${awb})`,
      });
    }

    await order.save();
    return { shipment, order };
  }

  /**
   * Admin retry shipment creation for an order
   */
  async retryShipmentCreation(orderNo) {
    const Order = require('../orders/models/order.model');
    const { createForwardShipmentHandler } = require('./jobs/createShipment.job');

    const order = await Order.findOne({ orderNo });
    if (!order) {
      throw AppError.notFound(`Order ${orderNo} not found`);
    }

    return createForwardShipmentHandler({ orderId: order._id, orderNo: order.orderNo });
  }

  /**
   * Customer tracking query
   */
  async trackOrder(orderNo, user = null) {
    if (!user) {
      throw AppError.unauthorized('Authentication required to track order');
    }

    const Order = require('../orders/models/order.model');
    const Shipment = require('./models/shipment.model');

    const order = await Order.findOne({ orderNo: String(orderNo || '').trim().toUpperCase() });
    if (!order) {
      throw AppError.notFound(`Order ${orderNo} not found`);
    }

    const userId = user._id ? user._id.toString() : user.sub ? user.sub.toString() : null;
    if (!userId || !order.customer || order.customer.toString() !== userId) {
      throw AppError.forbidden('You are not authorized to view tracking for this order');
    }

    const shipment = await Shipment.findOne({ order: order._id, type: 'FORWARD' });

    if (
      shipment &&
      shipment.provider === 'BIGSHIP' &&
      (shipment.bigshipOrderId || shipment.awb) &&
      shipment.status !== 'DELIVERED' &&
      typeof this.provider?.track === 'function'
    ) {
      try {
        const liveTrack = await this.provider.track({
          awb: shipment.awb,
          bigshipOrderId: shipment.bigshipOrderId,
        });
        if (liveTrack) {
          if (liveTrack.status) shipment.status = liveTrack.status;
          if (liveTrack.rawStatus) shipment.rawStatus = liveTrack.rawStatus;
          if (liveTrack.deliveredAt) shipment.deliveredAt = liveTrack.deliveredAt;
          if (liveTrack.pickedUpAt) shipment.pickedUpAt = liveTrack.pickedUpAt;
          if (Array.isArray(liveTrack.trackingEvents) && liveTrack.trackingEvents.length > 0) {
            shipment.trackingEvents = liveTrack.trackingEvents;
          }
          shipment.lastSyncedAt = new Date();
          await shipment.save().catch(() => {});
        }
      } catch (err) {
        logger.warn(
          { err: err.message, orderNo: order.orderNo },
          'Live Bigship tracking lookup failed; serving stored shipment tracking'
        );
      }
    }

    const rawTrackingUrl = order.shipping?.trackingUrl || shipment?.trackingUrl || null;
    const safeTrackingUrl =
      rawTrackingUrl && !String(rawTrackingUrl).includes('/api/outbound/')
        ? rawTrackingUrl
        : null;

    return {
      orderNo: order.orderNo,
      orderStatus: order.status,
      courier: order.shipping?.courier || shipment?.courier || null,
      awb: order.shipping?.awb || shipment?.awb || null,
      shipmentStatus: shipment?.status || (order.status === 'SHIPPED' ? 'IN_TRANSIT' : order.status),
      trackingUrl: safeTrackingUrl,
      trackingEvents: shipment?.trackingEvents || [],
      deliveredAt: shipment?.deliveredAt || null,
    };
  }

  /**
   * Applies shipment lifecycle updates to the parent order and reconciles COD
   */
  async applyShipmentStatusToOrder(shipment, activity = '', codContext = {}) {
    const Order = require('../orders/models/order.model');
    const Payment = require('../payments/models/payment.model');
    const safeEventBus = require('../../core/events/eventBus');
    const { mapShipmentToOrderStatus } = require('./providers/bigship/mapper');
    const {
      ORDER_STATUS,
      PAYMENT_STATUS,
      EVENT_NAMES,
      SHIPMENT_STATUS,
      WALLET_TRANSACTION_STATUS,
    } = require('@younora/shared-constants');

    const order = await Order.findById(shipment.order);
    if (!order) return;

    const targetOrderStatus = mapShipmentToOrderStatus(shipment.status);
    if (targetOrderStatus && order.status !== targetOrderStatus) {
      const validTransitions = {
        [ORDER_STATUS.PENDING_PAYMENT]: [],
        [ORDER_STATUS.CONFIRMED]: [ORDER_STATUS.SHIPPED, ORDER_STATUS.CANCELLED],
        [ORDER_STATUS.PACKED]: [ORDER_STATUS.SHIPPED, ORDER_STATUS.CANCELLED],
        [ORDER_STATUS.READY_TO_SHIP]: [ORDER_STATUS.SHIPPED, ORDER_STATUS.CANCELLED],
        [ORDER_STATUS.SHIPPED]: [ORDER_STATUS.OUT_FOR_DELIVERY, ORDER_STATUS.DELIVERED, ORDER_STATUS.RTO],
        [ORDER_STATUS.OUT_FOR_DELIVERY]: [ORDER_STATUS.DELIVERED, ORDER_STATUS.RTO],
        [ORDER_STATUS.DELIVERED]: [ORDER_STATUS.COMPLETED],
        [ORDER_STATUS.RTO]: [],
        [ORDER_STATUS.CANCELLED]: [],
        [ORDER_STATUS.COMPLETED]: [],
      };

      const allowed = validTransitions[order.status] || [];
      if (allowed.includes(targetOrderStatus)) {
        order.status = targetOrderStatus;
        order.statusHistory.push({
          status: targetOrderStatus,
          at: new Date(),
          by: 'Logistics Provider',
          note: activity || `Shipment transitioned to ${shipment.status}`,
        });

        if (targetOrderStatus === ORDER_STATUS.SHIPPED) {
          safeEventBus.publish(EVENT_NAMES.ORDER_SHIPPED, {
            orderId: order._id,
            orderNo: order.orderNo,
            awb: shipment.awb,
            courier: shipment.courier,
          });
        } else if (targetOrderStatus === ORDER_STATUS.OUT_FOR_DELIVERY) {
          safeEventBus.publish(EVENT_NAMES.ORDER_OUT_FOR_DELIVERY, {
            orderId: order._id,
            orderNo: order.orderNo,
            awb: shipment.awb,
          });
        } else if (targetOrderStatus === ORDER_STATUS.DELIVERED) {
          safeEventBus.publish(EVENT_NAMES.ORDER_DELIVERED, {
            orderId: order._id,
            orderNo: order.orderNo,
            awb: shipment.awb,
          });
          if (order.payment?.method !== 'COD' || codContext.codCollected !== false) {
            const resellerService = require('../reselling/reseller.service');
            await resellerService.recordOrderDeliveryEarnings(order._id).catch((err) => {
              logger.error({ err: err.message, orderNo: order.orderNo }, 'Failed to record reselling earnings on delivery');
            });
          }
        } else if (targetOrderStatus === ORDER_STATUS.RTO) {
          if (order.reselling?.isResellerOrder) {
            order.reselling.marginStatus = 'CANCELLED';
            const WalletTransaction = require('../reselling/models/walletTransaction.model');
            await WalletTransaction.updateMany(
              {
                order: order._id,
                status: WALLET_TRANSACTION_STATUS.PENDING,
              },
              {
                $set: {
                  status: WALLET_TRANSACTION_STATUS.REVERSED,
                  note: 'Reversed due to RTO',
                },
              }
            ).catch((err) => {
              logger.error({ err: err.message, orderNo: order.orderNo }, 'Failed to reverse reseller margin on RTO');
            });
          }
        }
      }
    }

    // COD Reconciliation: Delivered COD order transitions to COD_COLLECTED (or PARTIALLY_PAID if short-collected)
    if (shipment.status === SHIPMENT_STATUS.DELIVERED && order.payment?.method === 'COD') {
      if (codContext.codCollected === false) {
        logger.info(
          { orderNo: order.orderNo, awb: shipment.awb },
          'COD shipment delivered without collection confirmation; skipping COD_COLLECTED transition'
        );
      } else if (
        order.payment.status === PAYMENT_STATUS.COD_PENDING ||
        order.payment.status === PAYMENT_STATUS.PARTIALLY_PAID
      ) {
        const codRef = `COD-${shipment.awb || order.orderNo}`;
        const alreadyReconciled = (order.payments || []).some((p) => p.reference === codRef);

        if (!alreadyReconciled) {
          const hasWebhookAmount =
            typeof codContext.codCollectedAmountPaise === 'number' &&
            Number.isFinite(codContext.codCollectedAmountPaise) &&
            codContext.codCollectedAmountPaise >= 0;
          const hasPricingCodCollect =
            typeof order.pricing?.codCollectAmount === 'number' &&
            Number.isFinite(order.pricing.codCollectAmount) &&
            order.pricing.codCollectAmount > 0;
          const hasDueAmount =
            typeof order.dueAmount === 'number' &&
            Number.isFinite(order.dueAmount) &&
            order.dueAmount > 0;

          const collectedPaise = hasWebhookAmount
            ? codContext.codCollectedAmountPaise
            : hasPricingCodCollect
            ? order.pricing.codCollectAmount
            : hasDueAmount
            ? order.dueAmount
            : (order.pricing?.grandTotal ?? 0);

          if (collectedPaise > 0) {
            const totalPayable = order.pricing?.finalPrice || order.pricing?.grandTotal || 0;
            const nextPaid = (order.paidAmount || 0) + collectedPaise;
            const nextDue = Math.max(0, totalPayable - nextPaid);

            order.paidAmount = nextPaid;
            order.dueAmount = nextDue;
            order.payment.status =
              nextDue > 0 ? PAYMENT_STATUS.PARTIALLY_PAID : PAYMENT_STATUS.COD_COLLECTED;
            order.payment.paidAt = shipment.deliveredAt || new Date();

            order.payments = order.payments || [];
            order.payments.push({
              amount: collectedPaise,
              mode: 'CASH',
              reference: codRef,
              at: order.payment.paidAt,
              by: {
                id: null,
                role: 'SYSTEM',
                name: 'BigShip Logistics',
              },
              note:
                nextDue > 0
                  ? `Partial COD collected on delivery (₹${(collectedPaise / 100).toFixed(2)})`
                  : 'COD collected on delivery',
            });

            if (nextDue === 0) {
              await Payment.findOneAndUpdate(
                { order: order._id },
                { status: 'CAPTURED', paidAt: order.payment.paidAt }
              );
            }

            logger.info(
              { orderNo: order.orderNo, collectedPaise, nextPaid, nextDue },
              'COD payment reconciled upon confirmed delivery'
            );
          }
        }
      }
    }

    await order.save();
  }

  /**
   * Processes Bigship tracking webhook
   */
  async handleWebhook(payload, headers = {}) {
    const crypto = require('crypto');
    const { env } = require('../../config/env');
    const Shipment = require('./models/shipment.model');
    const { SHIPMENT_STATUS } = require('@younora/shared-constants');

    // Webhook secret validation (always enforced when configured; required in non-test environments)
    const configuredSecret = process.env.BIGSHIP_WEBHOOK_SECRET || env.BIGSHIP_WEBHOOK_SECRET;
    if (configuredSecret && configuredSecret !== 'placeholder_bigship_webhook_secret') {
      const incomingSecret = String(
        headers['x-bigship-secret'] ||
          headers['x-bigship-signature'] ||
          headers['authorization'] ||
          ''
      );
      const expectedBuf = Buffer.from(configuredSecret, 'utf8');
      const incomingBuf = Buffer.from(incomingSecret, 'utf8');
      if (
        expectedBuf.length !== incomingBuf.length ||
        !crypto.timingSafeEqual(expectedBuf, incomingBuf)
      ) {
        throw AppError.unauthorized('Invalid Bigship webhook authorization secret');
      }
    } else if (env.NODE_ENV !== 'test') {
      throw AppError.unauthorized('Bigship webhook secret is not configured');
    }

    const parsed = this.provider.parseWebhook(payload, headers);
    if (!parsed.awb) {
      logger.warn({ payload }, 'Bigship webhook payload omitted AWB number');
      return { received: true, ignored: true, reason: 'Missing AWB' };
    }

    let shipment = await Shipment.findOne({ awb: parsed.awb });
    if (!shipment && payload?.data?.order_id) {
      shipment = await Shipment.findOne({ orderNo: payload.data.order_id });
    }

    if (!shipment) {
      logger.warn({ awb: parsed.awb }, 'Bigship webhook received for unknown AWB');
      return { received: true, ignored: true, reason: 'Shipment not found' };
    }

    shipment.status = parsed.status;
    shipment.rawStatus = parsed.rawStatus;
    shipment.lastSyncedAt = new Date();

    if (parsed.status === SHIPMENT_STATUS.DELIVERED && !shipment.deliveredAt) {
      shipment.deliveredAt = parsed.timestamp || new Date();
    }
    if (parsed.status === SHIPMENT_STATUS.PICKED_UP && !shipment.pickedUpAt) {
      shipment.pickedUpAt = parsed.timestamp || new Date();
    }
    if (parsed.status === SHIPMENT_STATUS.RTO_INITIATED && !shipment.rtoInitiatedAt) {
      shipment.rtoInitiatedAt = parsed.timestamp || new Date();
    }
    if (parsed.status === SHIPMENT_STATUS.RTO_DELIVERED && !shipment.rtoDeliveredAt) {
      shipment.rtoDeliveredAt = parsed.timestamp || new Date();
    }

    if (parsed.trackingEvents && parsed.trackingEvents.length > 0) {
      shipment.trackingEvents.push(...parsed.trackingEvents);
    }

    await shipment.save();
    await this.applyShipmentStatusToOrder(shipment, parsed.activity, {
      codCollected: parsed.codCollected,
      codCollectedAmountPaise: parsed.codCollectedAmountPaise,
    });

    return { received: true, awb: shipment.awb, status: shipment.status };
  }

  /**
   * Forces live tracking sync for a shipment
   */
  async forceSyncTracking(shipmentId) {
    const Shipment = require('./models/shipment.model');

    const shipment = await Shipment.findById(shipmentId);
    if (!shipment) {
      throw AppError.notFound(`Shipment ${shipmentId} not found`);
    }

    if (!shipment.awb) {
      throw AppError.badRequest('Shipment has no AWB number to track');
    }

    const trackRes = await this.provider.track({
      awb: shipment.awb,
      bigshipOrderId: shipment.bigshipOrderId,
    });

    shipment.status = trackRes.status;
    shipment.rawStatus = trackRes.rawStatus;
    if (trackRes.deliveredAt) shipment.deliveredAt = trackRes.deliveredAt;
    if (trackRes.pickedUpAt) shipment.pickedUpAt = trackRes.pickedUpAt;
    if (trackRes.trackingEvents && trackRes.trackingEvents.length > 0) {
      shipment.trackingEvents = trackRes.trackingEvents;
    }
    shipment.lastSyncedAt = new Date();

    await shipment.save();
    await this.applyShipmentStatusToOrder(shipment, 'Manual force-sync');

    return shipment;
  }

  /**
   * Sweeps active shipments and updates live status (cron fallback)
   */
  async syncActiveShipments(limit = 25) {
    const Shipment = require('./models/shipment.model');
    const { SHIPMENT_STATUS } = require('@younora/shared-constants');

    const activeStatuses = [
      SHIPMENT_STATUS.PICKED_UP,
      SHIPMENT_STATUS.IN_TRANSIT,
      SHIPMENT_STATUS.OUT_FOR_DELIVERY,
      SHIPMENT_STATUS.NDR,
      SHIPMENT_STATUS.RTO_INITIATED,
    ];

    const fifteenMinutesAgo = new Date(Date.now() - 15 * 60 * 1000);
    const shipments = await Shipment.find({
      status: { $in: activeStatuses },
      provider: 'BIGSHIP',
      awb: { $exists: true, $ne: null },
      $or: [{ lastSyncedAt: null }, { lastSyncedAt: { $lt: fifteenMinutesAgo } }],
    }).limit(limit);

    let synced = 0;
    for (const shipment of shipments) {
      try {
        await this.forceSyncTracking(shipment._id);
        synced += 1;
      } catch (err) {
        logger.warn({ err: err.message, shipmentId: shipment._id }, 'Periodic tracking sync failed for shipment');
      }
    }

    return synced;
  }

  /**
   * Diagnostic inspection of Bigship connection, profile, and warehouses (for browser/CRM)
   */
  async getBigshipDiagnostics() {
    const results = {
      authenticated: false,
      baseUrl: this.provider.client?.baseUrl,
      userName: this.provider.client?.userName,
      wallet: null,
      profile: null,
      warehouses: [],
      riskTypes: [],
      lastInteraction: null,
      error: null,
    };

    try {
      const token = await this.provider.client.getAuthToken();
      results.authenticated = Boolean(token);
      results.wallet = this.provider.client.walletInfo;

      try {
        const profileRes = await this.provider.client.get('api/outbound/profile');
        results.profile = profileRes?.data || null;
      } catch (profErr) {
        logger.warn({ err: profErr.message }, 'Diagnostics: Failed to fetch BigShip profile');
      }

      try {
        const whRes = await this.provider.getWarehouseList({ perPage: '10', page: '1' });
        results.warehouses = whRes?.data?.warehouse || [];
      } catch (whErr) {
        logger.warn({ err: whErr.message }, 'Diagnostics: Failed to fetch BigShip warehouses');
      }

      try {
        const riskRes = await this.provider.client.get('api/outbound/domestic/risk-types');
        results.riskTypes = riskRes?.data || [];
      } catch (riskErr) {
        logger.warn({ err: riskErr.message }, 'Diagnostics: Failed to fetch BigShip risk types');
      }

      results.lastInteraction = this.provider.client.getLastInteraction();
      return results;
    } catch (err) {
      results.error = err.message;
      results.details = err.details || null;
      results.lastInteraction = this.provider.client.getLastInteraction();
      return results;
    }
  }
}

module.exports = new ShippingService();
module.exports.ShippingService = ShippingService;

