const mongoose = require('mongoose');
const { PAYOUT_STATUS } = require('@younora/shared-constants');

const payoutRequestSchema = new mongoose.Schema(
  {
    payoutNo: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    reseller: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Customer',
      required: true,
      index: true,
    },
    amount: {
      type: Number,
      required: true,
      min: [1, 'Amount must be positive integer paise'],
      validate: {
        validator: Number.isInteger,
        message: 'Amount must be an integer (in paise)',
      },
    },
    status: {
      type: String,
      enum: Object.values(PAYOUT_STATUS),
      default: PAYOUT_STATUS.REQUESTED,
      index: true,
    },
    payoutMethod: {
      type: String,
      enum: ['BANK', 'UPI'],
      default: 'BANK',
    },
    accountSnapshot: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
    encryptedAccountSnapshot: {
      type: mongoose.Schema.Types.Mixed,
      default: null,
      select: false,
    },
    resellerNote: {
      type: String,
      trim: true,
      default: '',
    },
    utr: {
      type: String,
      trim: true,
      default: null,
    },
    paymentMode: {
      type: String,
      trim: true,
      default: 'IMPS',
    },
    adminNote: {
      type: String,
      trim: true,
      default: '',
    },
    processedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'AdminUser',
      default: null,
    },
    settledAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

payoutRequestSchema.index({ reseller: 1, createdAt: -1 });

const PayoutRequest =
  mongoose.models.PayoutRequest ||
  mongoose.model('PayoutRequest', payoutRequestSchema);

module.exports = PayoutRequest;

