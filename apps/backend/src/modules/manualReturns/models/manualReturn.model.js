const mongoose = require('mongoose');
const {
  CONDITION,
  RETURN_REFUND_MODE,
  RETURN_REASONS,
  MANUAL_RETURN_STATUS,
} = require('@younora/shared-constants');

const manualReturnItemSchema = new mongoose.Schema(
  {
    product: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Product',
      required: true,
    },
    variant: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Variant',
      required: true,
    },
    batch: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Batch',
      required: true,
    },
    batchNo: {
      type: String,
      required: true,
      trim: true,
    },
    sku: {
      type: String,
      required: true,
      trim: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
    },
    qty: {
      type: Number,
      required: true,
      min: 1,
      validate: {
        validator: Number.isInteger,
        message: 'Return item quantity must be an integer',
      },
    },
    condition: {
      type: String,
      enum: Object.values(CONDITION),
      required: true,
    },
    reason: {
      type: String,
      enum: Object.values(RETURN_REASONS),
      required: true,
    },
    reasonDetails: {
      type: String,
      trim: true,
      default: '',
    },
    itemPrice: {
      type: Number,
      required: true, // selling price per unit in paise
    },
    itemRefundAmount: {
      type: Number,
      required: true, // prorated refund for this item line in paise
    },
    restocked: {
      type: Boolean,
      default: false,
    },
  },
  { _id: false }
);

const manualReturnRefundSchema = new mongoose.Schema(
  {
    mode: {
      type: String,
      enum: Object.values(RETURN_REFUND_MODE),
      required: true,
    },
    amount: {
      type: Number,
      default: 0, // in integer paise
      min: 0,
    },
    status: {
      type: String,
      enum: ['NONE', 'PENDING', 'PROCESSED', 'FAILED'],
      default: 'NONE',
    },
    reference: {
      type: String,
      trim: true,
      default: null,
    },
    razorpayRefundId: {
      type: String,
      trim: true,
      default: null,
    },
    processedAt: {
      type: Date,
      default: null,
    },
  },
  { _id: false }
);

const resellerReversalSchema = new mongoose.Schema(
  {
    isResellerOrder: {
      type: Boolean,
      default: false,
    },
    reseller: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Customer',
      default: null,
    },
    amountReversed: {
      type: Number,
      default: 0, // in integer paise
      min: 0,
    },
    transactionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'WalletTransaction',
      default: null,
    },
  },
  { _id: false }
);

const manualReturnSchema = new mongoose.Schema(
  {
    returnNo: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      uppercase: true,
      index: true,
    },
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
    customer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Customer',
      default: null,
      index: true,
    },
    items: {
      type: [manualReturnItemSchema],
      required: true,
      validate: {
        validator: (val) => Array.isArray(val) && val.length > 0,
        message: 'Manual return must include at least one item',
      },
    },
    status: {
      type: String,
      enum: Object.values(MANUAL_RETURN_STATUS),
      default: MANUAL_RETURN_STATUS.COMPLETED,
      index: true,
    },
    refund: {
      type: manualReturnRefundSchema,
      required: true,
    },
    resellerReversal: {
      type: resellerReversalSchema,
      default: () => ({}),
    },
    notes: {
      type: String,
      trim: true,
      default: '',
    },
    createdBy: {
      id: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'AdminUser',
        default: null,
      },
      name: {
        type: String,
        default: 'Staff',
      },
      role: {
        type: String,
        default: 'STAFF',
      },
    },
  },
  {
    timestamps: true,
    collection: 'manual_returns',
  }
);

manualReturnSchema.index({ createdAt: -1 });

const ManualReturn =
  mongoose.models.ManualReturn || mongoose.model('ManualReturn', manualReturnSchema);

module.exports = ManualReturn;

