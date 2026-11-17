const mongoose = require('mongoose');

const wishlistSchema = new mongoose.Schema(
  {
    customer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Customer',
      default: null,
      index: true,
    },
    guestToken: {
      type: String,
      default: null,
      index: true,
      trim: true,
    },
    product: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Product',
      required: [true, 'Product reference is required'],
      index: true,
    },
    addedAt: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: true,
    collection: 'wishlists',
  }
);

// Compound unique index ensuring one wishlist entry per customer and product
wishlistSchema.index(
  { customer: 1, product: 1 },
  { unique: true, partialFilterExpression: { customer: { $type: 'objectId' } } }
);
// Compound unique index ensuring one wishlist entry per guestToken and product
wishlistSchema.index(
  { guestToken: 1, product: 1 },
  { unique: true, partialFilterExpression: { guestToken: { $type: 'string' } } }
);
wishlistSchema.index({ customer: 1, addedAt: -1 });
wishlistSchema.index({ guestToken: 1, addedAt: -1 });

const Wishlist = mongoose.models.Wishlist || mongoose.model('Wishlist', wishlistSchema);

module.exports = Wishlist;

