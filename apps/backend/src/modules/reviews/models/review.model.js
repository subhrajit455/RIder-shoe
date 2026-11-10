const mongoose = require('mongoose');
const {
  FIT_FEEDBACK,
  REVIEW_STATUS,
} = require('@younora/shared-constants');

const reviewPhotoSchema = new mongoose.Schema(
  {
    url: { type: String, required: true, trim: true },
    publicId: { type: String, default: null, trim: true },
  },
  { _id: false }
);

const adminReplySchema = new mongoose.Schema(
  {
    text: { type: String, required: true, trim: true },
    by: {
      id: { type: mongoose.Schema.Types.ObjectId, ref: 'AdminUser', default: null },
      name: { type: String, default: 'Younora Concierge' },
      role: { type: String, default: 'STAFF' },
    },
    at: { type: Date, default: Date.now },
  },
  { _id: false }
);

const reviewSchema = new mongoose.Schema(
  {
    customer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Customer',
      required: [true, 'Customer is required for a review'],
      index: true,
    },
    product: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Product',
      required: [true, 'Product is required for a review'],
      index: true,
    },
    variant: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Variant',
      default: null,
    },
    order: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Order',
      required: [true, 'Order is required for verified purchase review'],
      index: true,
    },
    isVerifiedPurchase: {
      type: Boolean,
      default: true,
    },
    rating: {
      type: Number,
      required: [true, 'Rating is required'],
      min: [1, 'Minimum rating is 1'],
      max: [5, 'Maximum rating is 5'],
      validate: {
        validator: Number.isInteger,
        message: 'Rating must be an integer between 1 and 5',
      },
    },
    title: {
      type: String,
      trim: true,
      default: '',
      maxlength: [100, 'Title cannot exceed 100 characters'],
    },
    comment: {
      type: String,
      required: [true, 'Review comment is required'],
      trim: true,
      minlength: [3, 'Comment must be at least 3 characters'],
      maxlength: [2000, 'Comment cannot exceed 2000 characters'],
    },
    photos: {
      type: [reviewPhotoSchema],
      default: [],
      validate: {
        validator: (val) => val.length <= 5,
        message: 'Maximum 5 photos allowed per review',
      },
    },
    fitFeedback: {
      type: String,
      enum: Object.values(FIT_FEEDBACK),
      default: FIT_FEEDBACK.TRUE_TO_SIZE,
    },
    status: {
      type: String,
      enum: Object.values(REVIEW_STATUS),
      default: REVIEW_STATUS.VISIBLE,
      index: true,
    },
    hiddenReason: {
      type: String,
      trim: true,
      default: null,
    },
    bannedWordsDetected: {
      type: [String],
      default: [],
    },
    adminReply: {
      type: adminReplySchema,
      default: null,
    },
    helpfulCount: {
      type: Number,
      default: 0,
      min: 0,
    },
    helpfulUsers: {
      type: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Customer' }],
      default: [],
    },
    reportedCount: {
      type: Number,
      default: 0,
      min: 0,
    },
    reportedUsers: {
      type: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Customer' }],
      default: [],
    },
  },
  {
    timestamps: true,
    collection: 'reviews',
  }
);

// One review per customer per product per order (Rule 8.6)
reviewSchema.index({ customer: 1, product: 1, order: 1 }, { unique: true });
reviewSchema.index({ product: 1, status: 1, createdAt: -1 });
reviewSchema.index({ createdAt: -1 });

const Review = mongoose.models.Review || mongoose.model('Review', reviewSchema);

module.exports = Review;

