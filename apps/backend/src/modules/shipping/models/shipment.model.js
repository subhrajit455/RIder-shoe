const mongoose = require('mongoose');
const {
  SHIPMENT_STATUS,
  SHIPMENT_PROVIDER,
  SHIPMENT_TYPE,
} = require('@younora/shared-constants');

const trackingEventSchema = new mongoose.Schema(
  {
    status: {
      type: String,
      required: true,
    },
    activity: {
      type: String,
      default: '',
    },
    location: {
      type: String,
      default: '',
    },
    timestamp: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: false }
);

const shipmentSchema = new mongoose.Schema(
  {
    order: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Order',
      required: true,
      index: true,
    },
    orderNo: {
      type: String,
      required: true,
      trim: true,
      index: true,
    },
    type: {
      type: String,
      enum: Object.values(SHIPMENT_TYPE),
      default: SHIPMENT_TYPE.FORWARD,
    },
    provider: {
      type: String,
      enum: Object.values(SHIPMENT_PROVIDER),
      default: SHIPMENT_PROVIDER.BIGSHIP,
      index: true,
    },
    bigshipOrderId: {
      type: String,
      default: null,
      trim: true,
      index: true,
      sparse: true,
    },
    awb: {
      type: String,
      default: null,
      trim: true,
      index: true,
      sparse: true,
    },
    courier: {
      type: String,
      default: null,
      trim: true,
    },
    courierCompanyId: {
      type: String,
      default: null,
      trim: true,
    },
    labelUrl: {
      type: String,
      default: null,
    },
    manifestUrl: {
      type: String,
      default: null,
    },
    trackingUrl: {
      type: String,
      default: null,
    },
    status: {
      type: String,
      enum: Object.values(SHIPMENT_STATUS),
      default: SHIPMENT_STATUS.CREATED,
      index: true,
    },
    rawStatus: {
      type: String,
      default: null,
    },
    trackingEvents: {
      type: [trackingEventSchema],
      default: [],
    },
    weight: {
      type: Number,
      default: 500, // grams
    },
    dimensions: {
      lengthCm: { type: Number, default: 30 },
      breadthCm: { type: Number, default: 25 },
      heightCm: { type: Number, default: 5 },
    },
    charges: {
      freightCharge: { type: Number, default: 0 }, // in integer paise
      codCharges: { type: Number, default: 0 },
      totalCharges: { type: Number, default: 0 },
    },
    pickupScheduledAt: {
      type: Date,
      default: null,
    },
    pickedUpAt: {
      type: Date,
      default: null,
    },
    deliveredAt: {
      type: Date,
      default: null,
    },
    rtoInitiatedAt: {
      type: Date,
      default: null,
    },
    rtoDeliveredAt: {
      type: Date,
      default: null,
    },
    attempts: {
      type: Number,
      default: 0,
    },
    lastError: {
      type: String,
      default: null,
    },
    lastSyncedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

shipmentSchema.index({ order: 1, type: 1 });
shipmentSchema.index({ status: 1, lastSyncedAt: 1 });

const Shipment = mongoose.model('Shipment', shipmentSchema);

module.exports = Shipment;

