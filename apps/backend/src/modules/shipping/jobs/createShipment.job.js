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
const logger = require('../../../core/logger');

/**
 * Executes forward shipment creation with Bigship
 * @param {Object} payload
 * @param {string} [payload.orderId]
 * @param {string} [payload.orderNo]
 * @param {string} [payload.pickupLocation]
 * @param {Object} [job]
 */
async function createForwardShipmentHandler(payload, job = null) {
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

  if (existingShipment && existingShipment.awb) {
    logger.info({ orderNo: order.orderNo, awb: existingShipment.awb }, 'Order already has an active AWB, skipping duplicate shipment creation');
    if (!order.shipment || String(order.shipment) !== String(existingShipment._id)) {
      order.shipment = existingShipment._id;
      await order.save();
    }
    return { skipped: true, shipment: existingShipment };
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
  if (settings.features?.autoShipping === false) {
    logger.info({ orderNo: order.orderNo }, 'Auto-shipping is disabled (features.autoShipping=false), skipping automated provider booking');
    return { skipped: true, reason: 'features.autoShipping is disabled' };
  }

  const effectivePickupLocation =
    pickupLocation ||
    settings.shipping?.pickupAddress?.name ||
    'Main Warehouse';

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
    shipment.awb = res.awb;
    shipment.courier = res.courier;
    shipment.courierCompanyId = res.courierCompanyId;
    shipment.labelUrl = res.labelUrl;
    shipment.manifestUrl = res.manifestUrl;
    shipment.trackingUrl = res.trackingUrl;
    shipment.charges = res.charges || shipment.charges;
    shipment.status = SHIPMENT_STATUS.CREATED;
    shipment.lastError = null;

    shipment.trackingEvents.push({
      status: SHIPMENT_STATUS.CREATED,
      activity: `Shipment booked with ${res.courier} (AWB: ${res.awb})`,
      location: effectivePickupLocation,
      timestamp: new Date(),
    });

    await shipment.save();

    // Attach shipment reference to Order
    order.shipment = shipment._id;

    // Transition Order status to READY_TO_SHIP if currently CONFIRMED or PACKED
    if ([ORDER_STATUS.CONFIRMED, ORDER_STATUS.PACKED].includes(order.status)) {
      order.status = ORDER_STATUS.READY_TO_SHIP;
      order.statusHistory.push({
        status: ORDER_STATUS.READY_TO_SHIP,
        at: new Date(),
        by: 'System',
        note: `Shipment created via Bigship with AWB: ${res.awb}`,
      });
    }

    await order.save();

    logger.info({ orderNo: order.orderNo, awb: res.awb }, 'Forward shipment created and order transitioned to READY_TO_SHIP');
    return { success: true, shipment };
  } catch (err) {
    shipment.attempts += 1;
    shipment.lastError = err.message;

    const isFinalAttempt = job && job.attempts >= job.maxAttempts;
    if (isFinalAttempt) {
      shipment.status = SHIPMENT_STATUS.FAILED;
      safeEventBus.publish(EVENT_NAMES.SHIPMENT_FAILED, {
        orderNo: order.orderNo,
        shipmentId: shipment._id,
        error: err.message,
      });
      logger.error({ orderNo: order.orderNo, err: err.message }, 'Shipment creation permanently failed after maximum retries');
    }

    await shipment.save();
    throw err;
  }
}

module.exports = {
  createForwardShipmentHandler,
};

