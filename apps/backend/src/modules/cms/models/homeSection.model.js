const mongoose = require('mongoose');

const homeSectionSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Home section title is required'],
      trim: true,
    },
    subtitle: {
      type: String,
      trim: true,
      default: '',
    },
    type: {
      type: String,
      enum: [
        'HERO_CAROUSEL',
        'FEATURED_CATEGORIES',
        'PRODUCT_CAROUSEL',
        'GRID_BANNER',
        'TEXT_BLOCK',
        'FEATURED_COLLECTION',
        'BEST_SELLERS',
        'NEW_ARRIVALS',
        'EDITORIAL_GRID',
        'BANNER_GRID',
      ],
      required: [true, 'Home section type is required'],
      index: true,
    },
    products: {
      type: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Product' }],
      default: [],
    },
    categories: {
      type: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Category' }],
      default: [],
    },
    banners: {
      type: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Banner' }],
      default: [],
    },
    content: {
      type: String,
      trim: true,
      default: '',
    },
    sortOrder: {
      type: Number,
      default: 0,
      index: true,
    },
    isActive: {
      type: Boolean,
      default: true,
      index: true,
    },
    config: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
  },
  {
    timestamps: true,
    collection: 'home_sections',
  }
);

homeSectionSchema.index({ sortOrder: 1, createdAt: -1 });

const HomeSection =
  mongoose.models.HomeSection || mongoose.model('HomeSection', homeSectionSchema);

module.exports = HomeSection;

