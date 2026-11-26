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

function toUtcDateTime(date) {
  const d = date ? new Date(date) : new Date();
  return d.toISOString().slice(0, 19).replace('T', ' ');
}

function toPaymentModeId(paymentMethod) {
  return String(paymentMethod).toUpperCase() === 'COD' ? 2 : 1;
}

/**
 * Builds BigShip Unified Outbound Domestic B2C create-order payload (PDF p. 26-28)
 */
function buildDomesticB2CCreateOrderPayload({ order, shipment, pickupLocationId, codAmount = undefined }) {
  const isCOD = order.payment?.method === 'COD';
  const isReseller = Boolean(order.reselling?.isResellerOrder);
  const cleanInvoiceNo = String(order.orderNo || order._id).replace(/[^a-zA-Z0-9\-_]/g, '-');

  const items = Array.isArray(order.items) && order.items.length > 0 ? order.items : [
    { name: 'Luxury Ethnic Silhouette', qty: 1, sellingPrice: 249900, hsnCode: '6204' },
  ];

  let totalInvoiceRupees = 0;
  const products = items.map((item) => {
    const unitPaise =
      (isReseller
        ? item.resalePrice || item.sellingPrice
        : item.sellingPrice || item.resalePrice) ||
      item.unitPrice ||
      10000;
    const unitRupees = Math.max(1, Math.round(unitPaise / 100));
    const qty = Math.max(1, Number(item.qty) || 1);
    const itemTotalRupees = unitRupees * qty;
    totalInvoiceRupees += itemTotalRupees;

    return {
      productName: String(item.name || 'Artisan Couture').slice(0, 50),
      hsn: String(item.hsnCode || '6204'),
      qty: String(qty),
      amount: String(unitRupees),
      totalAmount: itemTotalRupees,
      collectableAmount: isCOD ? itemTotalRupees : 0,
      categoryId: '1',
    };
  });

  // Reconcile total invoice amount with customer-facing order total (finalPrice for reseller orders, grandTotal otherwise)
  // BigShip rule: MasterOrderInvoiceAmount must equal sum(totalAmount), and each item's collectableAmount <= totalAmount
  const invoiceTotalPaise =
    (isReseller && typeof order.pricing?.finalPrice === 'number' && order.pricing.finalPrice > 0
      ? order.pricing.finalPrice
      : null) ??
    order.pricing?.grandTotal ??
    order.totalAmount ??
    totalInvoiceRupees * 100;
  const invoiceTotalRupees = Math.max(1, Math.round(invoiceTotalPaise / 100));

  if (invoiceTotalRupees > totalInvoiceRupees) {
    const feeRupees = invoiceTotalRupees - totalInvoiceRupees;
    products.push({
      productName: 'Shipping & Delivery Charge',
      hsn: '9968',
      qty: '1',
      amount: String(feeRupees),
      totalAmount: feeRupees,
      collectableAmount: isCOD ? feeRupees : 0,
      categoryId: '1',
    });
    totalInvoiceRupees = invoiceTotalRupees;
  } else if (invoiceTotalRupees < totalInvoiceRupees) {
    let remaining = invoiceTotalRupees;
    for (let i = 0; i < products.length; i++) {
      if (i === products.length - 1) {
        products[i].totalAmount = Math.max(1, remaining);
        products[i].amount = String(Math.max(1, Math.round(products[i].totalAmount / Number(products[i].qty || 1))));
        products[i].collectableAmount = isCOD ? products[i].totalAmount : 0;
      } else {
        const share = Math.max(1, Math.floor((products[i].totalAmount / totalInvoiceRupees) * invoiceTotalRupees));
        products[i].totalAmount = share;
        products[i].amount = String(Math.max(1, Math.round(share / Number(products[i].qty || 1))));
        products[i].collectableAmount = isCOD ? share : 0;
        remaining -= share;
      }
    }
    totalInvoiceRupees = invoiceTotalRupees;
  }

  // Reconcile COD collectableAmount using priority:
  // 1) Explicit codAmount, 2) order.pricing.codCollectAmount, 3) invoiceTotalPaise (grandTotal / finalPrice)
  if (!isCOD) {
    products.forEach((p) => {
      p.collectableAmount = 0;
    });
  } else {
    const hasExplicitCod =
      typeof codAmount === 'number' && Number.isFinite(codAmount) && codAmount >= 0;
    const hasPricingCodCollect =
      typeof order.pricing?.codCollectAmount === 'number' &&
      Number.isFinite(order.pricing.codCollectAmount) &&
      order.pricing.codCollectAmount >= 0;

    const collectablePaise = hasExplicitCod
      ? codAmount
      : hasPricingCodCollect
      ? order.pricing.codCollectAmount
      : invoiceTotalPaise;

    const targetCollectRupees = Math.max(
      0,
      Math.min(totalInvoiceRupees, Math.round(collectablePaise / 100))
    );

    if (targetCollectRupees < totalInvoiceRupees) {
      let remainingCollect = targetCollectRupees;
      for (let i = 0; i < products.length; i++) {
        if (i === products.length - 1) {
          products[i].collectableAmount = Math.min(products[i].totalAmount, Math.max(0, remainingCollect));
        } else {
          const share = Math.min(
            products[i].totalAmount,
            Math.floor((products[i].totalAmount / totalInvoiceRupees) * targetCollectRupees)
          );
          products[i].collectableAmount = share;
          remainingCollect -= share;
        }
      }
    }
  }

  const weightKg = Math.max(0.5, ((shipment?.weight || 500) / 1000));
  const roundedWeightKg = Math.max(1, Math.ceil(weightKg));

  const boxes = [
    {
      weight_unit: 'kg',
      dimension_unit: 'cm',
      noOfBoxes: 1,
      dimensions: [
        {
          length: Number(shipment?.dimensions?.lengthCm) || 10,
          breadth: Number(shipment?.dimensions?.breadthCm) || 10,
          height: Number(shipment?.dimensions?.heightCm) || 10,
          weight: roundedWeightKg,
        },
      ],
      products,
    },
  ];

  const shippingAddr = order.shippingAddress || {};
  const warehouseId = Number(pickupLocationId || process.env.BIGSHIP_DEFAULT_WAREHOUSE_ID || 4074);

  return {
    segment_type: 'domestic_b2c',
    MasterOrderPickUpLocation: warehouseId,
    MasterOrderReturnLocation: warehouseId,
    MasterOrderDate: toUtcDateTime(order.createdAt),
    MasterOrderPaymentMode: toPaymentModeId(order.payment?.method),
    OrderInvoiceNo: cleanInvoiceNo,
    MasterOrderInvoiceAmount: totalInvoiceRupees,

    MasterOrderShippingName: String(shippingAddr.name || 'Customer').slice(0, 75),
    MasterOrderShippingEmail: String(shippingAddr.email || order.customer?.email || order.guest?.email || 'customer@younora.com'),
    MasterOrderShippingMobileNo: String(shippingAddr.phone || process.env.BIGSHIP_TEST_PHONE || '9999999999').replace(/[^0-9]/g, '').slice(-10),
    MasterOrderShippingAddress: String(shippingAddr.line1 || shippingAddr.address || 'Street Address Line 1').slice(0, 100),
    MasterOrderShippingAddress2: String(shippingAddr.line2 || shippingAddr.street || '').slice(0, 100),
    MasterOrderShippingLandmark: String(shippingAddr.landmark || 'N/A').slice(0, 50),
    MasterOrderShippingZipCode: String(shippingAddr.pincode || shippingAddr.postalCode || '110001').trim(),
    MasterOrderShippingCountry: 'India',
    MasterOrderShippingState: String(shippingAddr.state || process.env.BIGSHIP_TEST_DEST_STATE || 'Delhi'),
    MasterOrderShippingCity: String(shippingAddr.city || process.env.BIGSHIP_TEST_DEST_CITY || 'Delhi'),

    totalNumOfBoxes: 1,
    boxes,
  };
}

module.exports = {
  BIGSHIP_STATUS_MAP,
  mapBigshipStatus,
  mapShipmentToOrderStatus,
  toUtcDateTime,
  toPaymentModeId,
  buildDomesticB2CCreateOrderPayload,
};

