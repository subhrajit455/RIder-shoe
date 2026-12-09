const mongoose = require('mongoose');

const settingsSchema = new mongoose.Schema(
  {
    key: {
      type: String,
      default: 'default',
      unique: true,
      immutable: true,
    },
    store: {
      name: { type: String, default: 'Rider Shoe and Fashion' },
      email: { type: String, default: 'support@ridershoeandfashion.com' },
      phone: { type: String, default: '+91 83273 23942' },
      returnPhone: { type: String, default: '+91 83273 23942' },
      address: {
        type: String,
        default:
          'JL No - 41, Dag No - 2775, Chakla, P.O - Chakla, P.S - Deganga, Subarnapur, North 24 Parganas, West Bengal - 743424',
      },
      gstin: { type: String, default: '07AAAAA0000A1Z5' },
      stateCode: { type: String, default: '19' }, // West Bengal state code
      logo: { type: String, default: null },
    },
    payments: {
      onlineEnabled: { type: Boolean, default: true },
      codEnabled: { type: Boolean, default: true },
      codMinOrder: { type: Number, default: 100000 }, // in integer paise (₹1,000)
      codMaxOrder: { type: Number, default: 5000000 }, // in integer paise (₹50,000)
      codFee: { type: Number, default: 0 }, // in integer paise (₹0)
      codAdvanceOptions: { type: [Number], default: [20, 50, 80] },
      codAdvanceRequired: { type: Boolean, default: false },
      codBlockedPincodes: { type: [String], default: [] },
      prepaidDiscount: {
        enabled: { type: Boolean, default: false },
        percent: { type: Number, default: 0 },
        maxPaise: { type: Number, default: null }, // in integer paise
      },
    },
    shipping: {
      freeShippingAbove: { type: Number, default: 500000 }, // in integer paise (₹5,000)
      flatFee: { type: Number, default: 15000 }, // in integer paise (₹150)
      pickupAddress: {
        type: String,
        default:
          'JL No - 41, Dag No - 2775, Chakla, P.O - Chakla, P.S - Deganga, Subarnapur, North 24 Parganas, West Bengal - 743424',
      },
      defaultPackaging: { type: String, default: 'Rider Shoe and Fashion Protective Box' },
    },
    returns: {
      policyText: {
        type: String,
        default: '7-day return policy for unused footwear and accessories in original packaging with tags attached.',
      },
      windowDays: { type: Number, default: 7 },
      returnPhone: { type: String, default: '+91 83273 23942' },
    },
    tax: {
      pricesInclusiveOfTax: { type: Boolean, default: true },
    },
    invoice: {
      prefix: { type: String, default: 'INV' },
      resellingPrefix: { type: String, default: 'RINV' },
      footerNote: { type: String, default: 'Thank you for shopping with Rider Shoe and Fashion.' },
      termsText: {
        type: String,
        default: 'Goods once sold can be returned/exchanged within 7 days if unused and in original packaging.',
      },
    },
    reselling: {
      enabled: { type: Boolean, default: false },
      invoiceMode: {
        type: String,
        enum: ['FINAL_PRICE', 'BASE_PRICE'],
        default: 'FINAL_PRICE',
      },
      senderNameEnabled: { type: Boolean, default: false },
      dailyOrderCap: { type: Number, default: 30 },
      marginLimitsByCategory: {
        type: Map,
        of: new mongoose.Schema(
          {
            minPaise: { type: Number, default: 0 },
            maxPaise: { type: Number, default: null },
            maxPercent: { type: Number, default: 40 },
          },
          { _id: false }
        ),
        default: () => new Map(),
      },
      defaultMaxMarginPercent: { type: Number, default: 40 },
      priceMayExceedMrp: { type: Boolean, default: false },
      couponsAllowedOnResellerOrders: { type: Boolean, default: false },
      holdDays: { type: Number, default: 10 },
      minPayout: { type: Number, default: 50000 }, // in integer paise (₹500)
      hiddenFields: {
        type: Map,
        of: Boolean,
        default: () => new Map(),
      },
    },
    notifications: {
      adminEvents: {
        type: Map,
        of: Boolean,
        default: () => new Map(),
      },
    },
    reviews: {
      moderationMode: {
        type: String,
        enum: ['AUTO', 'HOLD'],
        default: 'HOLD',
      },
    },
    features: {
      autoShipping: { type: Boolean, default: false },
      reseller: { type: Boolean, default: false },
    },
  },
  {
    timestamps: true,
    collection: 'settings',
  }
);

/**
 * Returns the singleton settings document, creating it with defaults if it does not yet exist.
 * @returns {Promise<Document>}
 */
settingsSchema.statics.getSettings = async function () {
  let doc = await this.findOne({ key: 'default' });
  if (!doc) {
    doc = await this.create({ key: 'default' });
  } else if (doc.features?.autoShipping === true && process.env.ENABLE_AUTO_SHIPPING !== 'true') {
    doc.features.autoShipping = false;
    await doc.save();
  }
  return doc;
};

const Settings = mongoose.models.Settings || mongoose.model('Settings', settingsSchema);

module.exports = Settings;

