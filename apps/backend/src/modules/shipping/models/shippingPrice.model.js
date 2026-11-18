const mongoose = require('mongoose');

const shippingPriceSchema = new mongoose.Schema(
  {
    pincode: {
      type: String,
      required: [true, 'Pincode is required'],
      unique: true,
      trim: true,
      index: true,
      match: [/^[1-9][0-9]{5}$/, 'Must be a valid 6-digit Indian PIN code'],
    },
    price: {
      type: Number,
      required: [true, 'Shipping price in integer paise is required'],
      min: [0, 'Shipping price cannot be negative'],
      default: 0,
    },
    notes: {
      type: String,
      trim: true,
      default: '',
    },
    isActive: {
      type: Boolean,
      default: true,
      index: true,
    },
  },
  {
    timestamps: true,
    collection: 'shipping_prices',
  }
);

shippingPriceSchema.index({ pincode: 1, isActive: 1 });

const ShippingPrice =
  mongoose.models.ShippingPrice ||
  mongoose.model('ShippingPrice', shippingPriceSchema);

module.exports = ShippingPrice;
