const mongoose = require('mongoose');
const {
  WALLET_TRANSACTION_TYPE,
  WALLET_TRANSACTION_STATUS,
} = require('@younora/shared-constants');

const walletTransactionSchema = new mongoose.Schema(
  {
    reseller: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Customer',
      required: [true, 'Reseller customer reference is required'],
      index: true,
    },
    type: {
      type: String,
      enum: Object.values(WALLET_TRANSACTION_TYPE),
      required: [true, 'Transaction type is required'],
      index: true,
    },
    amount: {
      type: Number,
      required: [true, 'Amount is required'],
      min: [1, 'Amount must be a positive integer in paise'],
      validate: {
        validator: Number.isInteger,
        message: 'Amount must be an integer (in paise)',
      },
    },
    status: {
      type: String,
      enum: Object.values(WALLET_TRANSACTION_STATUS),
      default: WALLET_TRANSACTION_STATUS.PENDING,
      index: true,
    },
    order: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Order',
      default: null,
      index: true,
    },
    orderItem: {
      type: mongoose.Schema.Types.ObjectId,
      default: null,
    },
    availableOn: {
      type: Date,
      default: null,
      index: true,
    },
    payoutRequest: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'PayoutRequest',
      default: null,
      index: true,
    },
    note: {
      type: String,
      trim: true,
      default: '',
    },
    idempotencyKey: {
      type: String,
      trim: true,
      sparse: true,
      unique: true,
    },
    actor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'AdminUser',
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

walletTransactionSchema.index({ reseller: 1, status: 1, availableOn: 1 });
walletTransactionSchema.index({ reseller: 1, createdAt: -1 });

const WalletTransaction =
  mongoose.models.WalletTransaction ||
  mongoose.model('WalletTransaction', walletTransactionSchema);

module.exports = WalletTransaction;

