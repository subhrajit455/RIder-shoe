const { SHIPMENT_STATUS, ORDER_STATUS } = require('@younora/shared-constants');

/**
 * Bigship raw status mapping dictionary (docs/PLAN.md §13)
 */
const BIGSHIP_STATUS_MAP = Object.freeze({
  // Created / Booked
  NEW: SHIPMENT_STATUS.CREATED,
  ORDER_CREATED: SHIPMENT_STATUS.CREATED,
  MANIFEST_GENERATED: SHIPMENT_STATUS.CREATED,
  BOOKED: SHIPMENT_STATUS.CREATED,
  CONFIRMED: SHIPMENT_STATUS.CREATED,

  // Pickup Scheduled
  PICKUP_SCHEDULED: SHIPMENT_STATUS.PICKUP_SCHEDULED,
  READY_FOR_PICKUP: SHIPMENT_STATUS.PICKUP_SCHEDULED,
  PICKUP_QUEUED: SHIPMENT_STATUS.PICKUP_SCHEDULED,
  PICKUP_RESCHEDULED: SHIPMENT_STATUS.PICKUP_SCHEDULED,

  // Picked Up
  PICKED_UP: SHIPMENT_STATUS.PICKED_UP,
  PICKUP_DONE: SHIPMENT_STATUS.PICKED_UP,
  IN_HUB: SHIPMENT_STATUS.PICKED_UP,
  PICKED: SHIPMENT_STATUS.PICKED_UP,

  // In Transit
  IN_TRANSIT: SHIPMENT_STATUS.IN_TRANSIT,
  TRANSIT: SHIPMENT_STATUS.IN_TRANSIT,
  DISPATCHED: SHIPMENT_STATUS.IN_TRANSIT,
  SHIPPED: SHIPMENT_STATUS.IN_TRANSIT,
  REACHED_DESTINATION_HUB: SHIPMENT_STATUS.IN_TRANSIT,
  OUT_FOR_HUB: SHIPMENT_STATUS.IN_TRANSIT,

  // Out for Delivery
  OUT_FOR_DELIVERY: SHIPMENT_STATUS.OUT_FOR_DELIVERY,
  OFD: SHIPMENT_STATUS.OUT_FOR_DELIVERY,

  // Delivered
  DELIVERED: SHIPMENT_STATUS.DELIVERED,
  COMPLETED: SHIPMENT_STATUS.DELIVERED,

  // NDR (Non-Delivery Report)
  NDR: SHIPMENT_STATUS.NDR,
  UNDELIVERED: SHIPMENT_STATUS.NDR,
  ATTEMPT_FAILED: SHIPMENT_STATUS.NDR,
  CUSTOMER_UNAVAILABLE: SHIPMENT_STATUS.NDR,
  ADDRESS_ISSUE: SHIPMENT_STATUS.NDR,
  DELIVERY_FAILED: SHIPMENT_STATUS.NDR,

  // RTO
  RTO_INITIATED: SHIPMENT_STATUS.RTO_INITIATED,
  RTO_IN_TRANSIT: SHIPMENT_STATUS.RTO_INITIATED,
  RETURN_TO_ORIGIN: SHIPMENT_STATUS.RTO_INITIATED,
  RTO_OFD: SHIPMENT_STATUS.RTO_INITIATED,
  RTO_DELIVERED: SHIPMENT_STATUS.RTO_DELIVERED,
  RETURN_RECEIVED: SHIPMENT_STATUS.RTO_DELIVERED,
  RETURN_DELIVERED: SHIPMENT_STATUS.RTO_DELIVERED,

  // Cancelled & Failed
  CANCELLED: SHIPMENT_STATUS.CANCELLED,
  CANCELED: SHIPMENT_STATUS.CANCELLED,
  FAILED: SHIPMENT_STATUS.FAILED,
  LOST: SHIPMENT_STATUS.FAILED,
  DAMAGED: SHIPMENT_STATUS.FAILED,
  PICKUP_EXCEPTION: SHIPMENT_STATUS.FAILED,
});

/**
 * Maps raw provider status string to canonical SHIPMENT_STATUS.
 * Guaranteed never to crash on unknown statuses.
 * @param {string} rawStatus
 * @param {string} [currentStatus]
 * @returns {string} Canonical SHIPMENT_STATUS
 */
function mapBigshipStatus(rawStatus, currentStatus = SHIPMENT_STATUS.CREATED) {
  if (!rawStatus || typeof rawStatus !== 'string') {
    return currentStatus;
  }

  // Normalize: uppercase, trim, replace spaces/hyphens with underscore
  const normalized = rawStatus.trim().toUpperCase().replace(/[\s-]+/g, '_');

  if (BIGSHIP_STATUS_MAP[normalized]) {
    return BIGSHIP_STATUS_MAP[normalized];
  }

  // Fallback: If unknown status, retain currentStatus and log warning
  return currentStatus;
}

/**
 * Maps canonical shipment status to the corresponding Order lifecycle status.
 * Returns null if the shipment status does not trigger an order status transition.
 * @param {string} shipmentStatus
 * @returns {string|null} Canonical ORDER_STATUS or null
 */
function mapShipmentToOrderStatus(shipmentStatus) {
  switch (shipmentStatus) {
    case SHIPMENT_STATUS.IN_TRANSIT:
    case SHIPMENT_STATUS.PICKED_UP:
      return ORDER_STATUS.SHIPPED;
    case SHIPMENT_STATUS.OUT_FOR_DELIVERY:
      return ORDER_STATUS.OUT_FOR_DELIVERY;
    case SHIPMENT_STATUS.DELIVERED:
      return ORDER_STATUS.DELIVERED;
    case SHIPMENT_STATUS.RTO_INITIATED:
    case SHIPMENT_STATUS.RTO_DELIVERED:
      return ORDER_STATUS.RTO;
    default:
      return null;
  }
}

module.exports = {
  BIGSHIP_STATUS_MAP,
  mapBigshipStatus,
  mapShipmentToOrderStatus,
};

