/* eslint-disable no-console */
const Order = require('../../orders/models/order.model');
const Shipment = require('../models/shipment.model');
const Variant = require('../../catalog/models/variant.model');
const Settings = require('../../settings/models/settings.model');
const shippingService = require('../shipping.service');
const safeEventBus = require('../../../core/events/eventBus');
const {
  SHIPMENT_STATUS,
  SHIPMENT_PROVIDER,
  SHIPMENT_TYPE,
  ORDER_STATUS,
  EVENT_NAMES,
} = require('@younora/shared-constants');
const { isThirdPartyShippingEnabled } = require('../../../config/env');
const logger = require('../../../core/logger');

/**
 * Executes forward shipment creation with Bigship
 * @param {Object} payload
 * @param {string} [payload.orderId]
 * @param {string} [payload.orderNo]
 * @param {string} [payload.pickupLocation]
 * @param {Object} [job]
 */
async function createForwardShipmentHandler(payload, _job = null) {
  if (!isThirdPartyShippingEnabled()) {
    logger.info(
      { orderNo: payload?.orderNo, orderId: payload?.orderId },
      'Third-party shipping is disabled; skipping BigShip forward shipment creation'
    );
    return { skipped: true, reason: 'THIRD_PARTY_SHIPPING_DISABLED' };
  }

  const { orderId, orderNo, pickupLocation } = payload;

  const query = {};
  if (orderId) query._id = orderId;
  else if (orderNo) query.orderNo = orderNo;
  else throw new Error('Either orderId or orderNo is required for forward shipment creation');

  const order = await Order.findOne(query);
  if (!order) {
    throw new Error(`Order not found for shipment creation: ${orderNo || orderId}`);
  }

  // Idempotency check: verify if an active forward shipment already exists
  const existingShipment = await Shipment.findOne({
    order: order._id,
    type: SHIPMENT_TYPE.FORWARD,
    status: { $ne: SHIPMENT_STATUS.CANCELLED },
  });

  if (existingShipment && (existingShipment.awb || existingShipment.bigshipOrderId)) {
    logger.info(
      { orderNo: order.orderNo, bigshipOrderId: existingShipment.bigshipOrderId, awb: existingShipment.awb },
      'Order already has an active BigShip shipment, skipping duplicate shipment creation'
    );
    if (!order.shipment || String(order.shipment) !== String(existingShipment._id)) {
      order.shipment = existingShipment._id;
      await order.save();
    }
    return { skipped: true, shipment: existingShipment, bigshipOrderId: existingShipment.bigshipOrderId };
  }

  // Calculate package weight and dimensions from order variant items
  let totalWeightGrams = 0;
  let maxLen = 30;
  let maxBreadth = 25;
  let maxHt = 5;

  const variantIds = order.items.map((i) => i.variant).filter(Boolean);
  const variants = await Variant.find({ _id: { $in: variantIds } });
  const variantMap = new Map(variants.map((v) => [v._id.toString(), v]));

  for (const item of order.items) {
    const v = item.variant ? variantMap.get(item.variant.toString()) : null;
    const itemWeight = v?.weightGrams || 500;
    totalWeightGrams += itemWeight * (item.qty || 1);

    if (v?.lengthCm && v.lengthCm > maxLen) maxLen = v.lengthCm;
    if (v?.breadthCm && v.breadthCm > maxBreadth) maxBreadth = v.breadthCm;
    if (v?.heightCm && v.heightCm > maxHt) maxHt = v.heightCm;
  }

  if (totalWeightGrams <= 0) totalWeightGrams = 500;

  const settings = await Settings.getSettings();
  const autoShippingEnabled = Boolean(settings.features?.autoShipping);

  const effectivePickupLocation =
    pickupLocation ||
    settings.shipping?.pickupAddress?.name ||
    (typeof settings.shipping?.pickupAddress === 'string' ? settings.shipping.pickupAddress : null) ||
    'Main Warehouse';

  if (process.env.NODE_ENV !== 'production') {
    console.log(`\n📦 [FORWARD SHIPMENT] Syncing order ${order.orderNo} with BigShip (Pickup: ${effectivePickupLocation})...`);
  }

  logger.info(
    { orderNo: order.orderNo, pickupLocation: effectivePickupLocation, weightGrams: totalWeightGrams, autoShipping: autoShippingEnabled },
    '📦 Initiating BigShip forward shipment sync for order'
  );

  let shipment = existingShipment;
  if (!shipment) {
    shipment = await Shipment.create({
      order: order._id,
      orderNo: order.orderNo,
      type: SHIPMENT_TYPE.FORWARD,
      provider: SHIPMENT_PROVIDER.BIGSHIP,
      weight: totalWeightGrams,
      dimensions: {
        lengthCm: maxLen,
        breadthCm: maxBreadth,
        heightCm: maxHt,
      },
      status: SHIPMENT_STATUS.CREATED,
    });
  }

  const codAmount =
    order.payment.method === 'COD'
      ? (order.pricing.codCollectAmount || order.pricing.grandTotal)
      : 0;

  try {
    const res = await shippingService.provider.createShipment({
      order,
      shipment,
      pickupLocation: effectivePickupLocation,
      codAmount,
    });

    shipment.bigshipOrderId = res.bigshipOrderId;
    shipment.awb = res.awb || shipment.awb;
    shipment.courier = res.courier || shipment.courier;
    shipment.courierCompanyId = res.courierCompanyId || shipment.courierCompanyId;
    shipment.labelUrl = res.labelUrl || shipment.labelUrl;
    shipment.manifestUrl = res.manifestUrl || shipment.manifestUrl;
    shipment.trackingUrl = res.trackingUrl || shipment.trackingUrl;
    shipment.charges = res.charges || shipment.charges;
    shipment.status = SHIPMENT_STATUS.CREATED;
    shipment.lastError = null;
    shipment.metadata = {
      ...(shipment.metadata || {}),
      bigshipResponse: res.rawResponse,
      lastInteraction: res.lastInteraction,
    };

    shipment.trackingEvents.push({
      status: SHIPMENT_STATUS.CREATED,
      activity: `Order draft synced with BigShip${res.bigshipOrderId ? ` (BigShip ID: ${res.bigshipOrderId})` : ''}`,
      location: effectivePickupLocation,
      timestamp: new Date(),
    });

    await shipment.save();

    // Attach shipment reference to Order
    order.shipment = shipment._id;

    // Transition Order status to READY_TO_SHIP ONLY IF autoShipping is enabled
    if (autoShippingEnabled && [ORDER_STATUS.CONFIRMED, ORDER_STATUS.PACKED].includes(order.status)) {
      order.status = ORDER_STATUS.READY_TO_SHIP;
      order.statusHistory.push({
        status: ORDER_STATUS.READY_TO_SHIP,
        at: new Date(),
        by: 'System',
        note: `Shipment auto-booked via Bigship with AWB: ${res.awb || 'Pending'}`,
      });
    } else {
      order.statusHistory.push({
        status: order.status,
        at: new Date(),
        by: 'System',
        note: `Order synced to BigShip dashboard (ID: ${res.bigshipOrderId || 'Pending'}). Awaiting manual courier assignment.`,
      });
    }

    await order.save();

    logger.info({ orderNo: order.orderNo, bigshipOrderId: res.bigshipOrderId, autoShipping: autoShippingEnabled }, 'Forward shipment synced with BigShip');
    return { success: true, shipment, bigshipOrderId: res.bigshipOrderId, interaction: res.lastInteraction };
  } catch (err) {
    shipment.attempts += 1;
    shipment.lastError = err.message;
    shipment.status = SHIPMENT_STATUS.FAILED;

    // ===========================================================================
    // GRACEFUL FALLBACK:
    // In production, temporary maintenance or transient network errors do not
    // fail the customer order or background job permanently.
    // ===========================================================================
    const isMaintenanceOrNetwork =
      err.statusCode === 503 ||
      err.message?.toLowerCase().includes('maintenance') ||
      err.code === 'ECONNREFUSED' ||
      err.code === 'ENOTFOUND';

    if (isMaintenanceOrNetwork && !autoShippingEnabled) {
      logger.warn(
        { orderNo: order.orderNo, err: err.message },
        '⚠️ BigShip API is currently undergoing maintenance. Order saved for manual courier assignment in CRM.'
      );
      shipment.status = SHIPMENT_STATUS.CREATED;
      await shipment.save();
      return { success: false, reason: 'BigShip under maintenance', orderNo: order.orderNo };
    }

    safeEventBus.publish(EVENT_NAMES.SHIPMENT_FAILED, {
      orderNo: order.orderNo,
      shipmentId: shipment._id,
      error: err.message,
    });
    logger.error({ orderNo: order.orderNo, err: err.message, details: err.details }, '❌ BigShip forward shipment creation failed');

    await shipment.save();
    throw err;
  }
}

module.exports = {
  createForwardShipmentHandler,
};

