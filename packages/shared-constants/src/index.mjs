/**
 * Younora Core Shared Constants and Enums (ESM Entry)
 */
import { PERMISSIONS, ALL_PERMISSIONS } from './permissions.mjs';
import {
  buildInvoiceViewModel,
  formatPaiseINR,
  formatNumberINR,
  amountInWords,
  getGstStateCode,
} from './invoiceViewModel.mjs';

export {
  PERMISSIONS,
  ALL_PERMISSIONS,
  buildInvoiceViewModel,
  formatPaiseINR,
  formatNumberINR,
  amountInWords,
  getGstStateCode,
};

export const ROLES = Object.freeze({
  SUPER_ADMIN: 'SUPER_ADMIN',
  STAFF: 'STAFF',
  CUSTOMER: 'CUSTOMER',
});

export const USER_TYPES = Object.freeze({
  ADMIN: 'ADMIN',
  CUSTOMER: 'CUSTOMER',
});

export const TOKEN_AUDIENCE = Object.freeze({
  ADMIN: 'younora:admin',
  CUSTOMER: 'younora:customer',
});

export const RESELLER_STATUS = Object.freeze({
  NONE: 'NONE',
  PENDING: 'PENDING',
  APPROVED: 'APPROVED',
  REJECTED: 'REJECTED',
  SUSPENDED: 'SUSPENDED',
});

export const ADDRESS_TYPE = Object.freeze({
  HOME: 'HOME',
  WORK: 'WORK',
  OTHER: 'OTHER',
});

export const GENDER = Object.freeze({
  MALE: 'MALE',
  FEMALE: 'FEMALE',
  OTHER: 'OTHER',
});

export const ORDER_STATUS = Object.freeze({
  PENDING_PAYMENT: 'PENDING_PAYMENT',
  CONFIRMED: 'CONFIRMED',
  PACKED: 'PACKED',
  READY_TO_SHIP: 'READY_TO_SHIP',
  SHIPPED: 'SHIPPED',
  OUT_FOR_DELIVERY: 'OUT_FOR_DELIVERY',
  DELIVERED: 'DELIVERED',
  CANCELLED: 'CANCELLED',
  RTO: 'RTO',
  COMPLETED: 'COMPLETED',
});

export const PAYMENT_METHOD = Object.freeze({
  ONLINE: 'ONLINE',
  COD: 'COD',
});

export const PAYMENT_STATUS = Object.freeze({
  PENDING: 'PENDING',
  PAID: 'PAID',
  FAILED: 'FAILED',
  REFUNDED: 'REFUNDED',
  PARTIAL_REFUND: 'PARTIAL_REFUND',
  COD_PENDING: 'COD_PENDING',
  COD_COLLECTED: 'COD_COLLECTED',
});

export const RETURN_STATUS = Object.freeze({
  REQUESTED: 'REQUESTED',
  APPROVED: 'APPROVED',
  REJECTED: 'REJECTED',
  PICKUP_SCHEDULED: 'PICKUP_SCHEDULED',
  PICKED_UP: 'PICKED_UP',
  RECEIVED: 'RECEIVED',
  QC_PASSED: 'QC_PASSED',
  QC_FAILED: 'QC_FAILED',
  REFUNDED: 'REFUNDED',
  EXCHANGE_SHIPPED: 'EXCHANGE_SHIPPED',
  COMPLETED: 'COMPLETED',
  CANCELLED: 'CANCELLED',
});

export const RETURN_REASONS = Object.freeze({
  WRONG_SIZE: 'WRONG_SIZE',
  DEFECTIVE: 'DEFECTIVE',
  DAMAGED: 'DAMAGED',
  WRONG_ITEM: 'WRONG_ITEM',
  NOT_AS_DESCRIBED: 'NOT_AS_DESCRIBED',
  OTHER: 'OTHER',
});

export const NOTIFICATION_RECIPIENT_TYPE = Object.freeze({
  CUSTOMER: 'CUSTOMER',
  ADMIN: 'ADMIN',
});

export const EVENT_NAMES = Object.freeze({
  ORDER_PLACED: 'order.placed',
  PAYMENT_FAILED: 'payment.failed',
  ORDER_SHIPPED: 'order.shipped',
  ORDER_OUT_FOR_DELIVERY: 'order.out_for_delivery',
  ORDER_DELIVERED: 'order.delivered',
  ORDER_CANCELLED: 'order.cancelled',
  SHIPMENT_FAILED: 'shipment.failed',
  STOCK_LOW: 'stock.low',
  STOCK_OUT: 'stock.out',
  REVIEW_CREATED: 'review.created',
  RESELLER_APPLIED: 'reseller.applied',
  RESELLER_APPROVED: 'reseller.approved',
  RESELLER_ACTIVATED: 'reseller.activated',
  RESELLER_ORDER_PLACED: 'reseller.order.placed',
  RESELLER_MARGIN_PENDING: 'reseller.margin.pending',
  RESELLER_EARNING_AVAILABLE: 'reseller.earning.available',
  RESELLER_MARGIN_REVERSED: 'reseller.margin.reversed',
  PAYOUT_REQUESTED: 'payout.requested',
  PAYOUT_APPROVED: 'payout.approved',
  PAYOUT_REJECTED: 'payout.rejected',
  PAYOUT_PAID: 'payout.paid',
  RESELLER_KYC_VERIFIED: 'reseller.kyc.verified',
  RESELLER_KYC_REJECTED: 'reseller.kyc.rejected',
  MANUAL_RETURN_RECORDED: 'manual_return.recorded',
});

export const ATTRIBUTE_TYPE = Object.freeze({
  COLOR: 'COLOR',
  FABRIC: 'FABRIC',
  FIT: 'FIT',
  PATTERN: 'PATTERN',
  OCCASION: 'OCCASION',
  SLEEVE: 'SLEEVE',
  NECK: 'NECK',
  // Accessories & Footwear attributes
  MATERIAL: 'MATERIAL',
  BRAND: 'BRAND',
  DIAL_SIZE: 'DIAL_SIZE',
  STRAP_TYPE: 'STRAP_TYPE',
  VOLUME: 'VOLUME',
  FRAME_SHAPE: 'FRAME_SHAPE',
  CLOSURE: 'CLOSURE',
  SOLE_MATERIAL: 'SOLE_MATERIAL',
});

export const SIZE_CHART_UNIT = Object.freeze({
  INCH: 'INCH',
  CM: 'CM',
});

export const AUDIENCE_NAMES = Object.freeze(['Men', 'Women', 'Unisex', 'Kids']);

export const PRODUCT_STATUS = Object.freeze({
  DRAFT: 'DRAFT',
  ACTIVE: 'ACTIVE',
  HIDDEN: 'HIDDEN',
});

export const BATCH_STATUS = Object.freeze({
  ACTIVE: 'ACTIVE',
  EXHAUSTED: 'EXHAUSTED',
  QUARANTINED: 'QUARANTINED',
});

export const STOCK_MOVEMENT_TYPE = Object.freeze({
  RECEIVE: 'RECEIVE',
  RESERVE: 'RESERVE',
  RELEASE: 'RELEASE',
  SALE: 'SALE',
  RETURN_RESTOCK: 'RETURN_RESTOCK',
  DAMAGE: 'DAMAGE',
  ADJUST: 'ADJUST',
  CANCEL: 'CANCEL',
});

export const STOCK_MOVEMENT_REF_TYPE = Object.freeze({
  ORDER: 'ORDER',
  MANUAL_RETURN: 'MANUAL_RETURN',
  MANUAL: 'MANUAL',
  BATCH: 'BATCH',
});

export const ADJUSTMENT_REASON = Object.freeze({
  STOCK_RECONCILIATION: 'STOCK_RECONCILIATION',
  DAMAGE_WRITE_OFF: 'DAMAGE_WRITE_OFF',
  QUARANTINE: 'QUARANTINE',
  THEFT_LOSS: 'THEFT_LOSS',
  OTHER: 'OTHER',
});

export const COUPON_TYPE = Object.freeze({
  PERCENT: 'PERCENT',
  FLAT: 'FLAT',
});

export const COUPON_SCOPE = Object.freeze({
  ALL: 'ALL',
  CATEGORY: 'CATEGORY',
  PRODUCT: 'PRODUCT',
});

export const SETTINGS_SECTIONS = Object.freeze({
  STORE: 'store',
  PAYMENTS: 'payments',
  SHIPPING: 'shipping',
  RETURNS: 'returns',
  TAX: 'tax',
  INVOICE: 'invoice',
  RESELLING: 'reselling',
  NOTIFICATIONS: 'notifications',
  REVIEWS: 'reviews',
});

export const INVOICE_TYPE = Object.freeze({
  INTERNAL: 'INTERNAL',
  RESELLING: 'RESELLING',
});

export const ORDER_SOURCE = Object.freeze({
  WEB: 'WEB',
  ADMIN: 'ADMIN',
});

export const ORDER_ITEM_STATUS = Object.freeze({
  ACTIVE: 'ACTIVE',
  CANCELLED: 'CANCELLED',
  RETURNED: 'RETURNED',
});

export const SHIPMENT_STATUS = Object.freeze({
  CREATED: 'CREATED',
  PICKUP_SCHEDULED: 'PICKUP_SCHEDULED',
  PICKED_UP: 'PICKED_UP',
  IN_TRANSIT: 'IN_TRANSIT',
  OUT_FOR_DELIVERY: 'OUT_FOR_DELIVERY',
  DELIVERED: 'DELIVERED',
  NDR: 'NDR',
  RTO_INITIATED: 'RTO_INITIATED',
  RTO_DELIVERED: 'RTO_DELIVERED',
  CANCELLED: 'CANCELLED',
  FAILED: 'FAILED',
});

export const SHIPMENT_PROVIDER = Object.freeze({
  BIGSHIP: 'BIGSHIP',
  MANUAL: 'MANUAL',
});

export const SHIPMENT_TYPE = Object.freeze({
  FORWARD: 'FORWARD',
});

export const JOB_STATUS = Object.freeze({
  PENDING: 'PENDING',
  RUNNING: 'RUNNING',
  DONE: 'DONE',
  FAILED: 'FAILED',
});

export const WALLET_TRANSACTION_TYPE = Object.freeze({
  EARNING: 'EARNING',
  EARNING_CANCEL: 'EARNING_CANCEL',
  EARNING_RETURN: 'EARNING_RETURN',
  PAYOUT: 'PAYOUT',
  ADJUSTMENT_CREDIT: 'ADJUSTMENT_CREDIT',
  ADJUSTMENT_DEBIT: 'ADJUSTMENT_DEBIT',
});

export const WALLET_TRANSACTION_STATUS = Object.freeze({
  PENDING: 'PENDING',
  AVAILABLE: 'AVAILABLE',
  PAID: 'PAID',
  REVERSED: 'REVERSED',
});

export const PAYOUT_STATUS = Object.freeze({
  REQUESTED: 'REQUESTED',
  APPROVED: 'APPROVED',
  PAID: 'PAID',
  REJECTED: 'REJECTED',
});

export const CONDITION = Object.freeze({
  RESELLABLE: 'RESELLABLE',
  DAMAGED: 'DAMAGED',
});

export const RETURN_REFUND_MODE = Object.freeze({
  RAZORPAY: 'RAZORPAY',
  UPI: 'UPI',
  BANK: 'BANK',
  NONE: 'NONE',
});

export const MANUAL_RETURN_STATUS = Object.freeze({
  OPEN: 'OPEN',
  COMPLETED: 'COMPLETED',
});

export const FIT_FEEDBACK = Object.freeze({
  RUNS_SMALL: 'RUNS_SMALL',
  TRUE_TO_SIZE: 'TRUE_TO_SIZE',
  RUNS_LARGE: 'RUNS_LARGE',
});

export const REVIEW_STATUS = Object.freeze({
  VISIBLE: 'VISIBLE',
  PENDING: 'PENDING',
  HIDDEN: 'HIDDEN',
});

export const MODERATION_MODE = Object.freeze({
  AUTO: 'AUTO',
  HOLD: 'HOLD',
});
