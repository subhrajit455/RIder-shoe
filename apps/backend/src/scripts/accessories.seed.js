/* eslint-disable no-console */
/**
 * Rider Shoe and Fashion — Accessories & Footwear Seed Script
 *
 * Idempotently populates:
 * - Super Admin account
 * - Store Settings (Rider Shoe and Fashion, Razorpay + pure COD, no BigShip/Reselling)
 * - Audiences (Men, Women, Unisex)
 * - 9 Core Categories: Shoes, Watches, Bags, Goggles & Sunglasses,
 *   Crocs & Sliders, Belts, Men's Wallets, Socks, Perfumes
 * - Accessories Attributes
 * - Sample Products, Variants & Auto-Initialized Stock Batches
 */

const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const { env } = require('../config/env');
const logger = require('../core/logger');

const AdminUser = require('../modules/users/models/adminUser.model');
const Settings = require('../modules/settings/models/settings.model');
const Audience = require('../modules/catalog/models/audience.model');
const Category = require('../modules/catalog/models/category.model');
const Subcategory = require('../modules/catalog/models/subcategory.model');
const Attribute = require('../modules/catalog/models/attribute.model');
const Product = require('../modules/catalog/models/product.model');
const productService = require('../modules/catalog/product.service');

const {
  ROLES,
  ALL_PERMISSIONS,
  ATTRIBUTE_TYPE,
  PRODUCT_STATUS,
} = require('@younora/shared-constants');

const CATEGORY_IMAGES = {
  shoes: 'https://images.unsplash.com/photo-1542291026-7eec264c27ff?auto=format&fit=crop&w=900&q=80',
  watches: 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?auto=format&fit=crop&w=900&q=80',
  bags: 'https://images.unsplash.com/photo-1553062407-98eeb64c6a62?auto=format&fit=crop&w=900&q=80',
  'goggles-sunglasses': 'https://images.unsplash.com/photo-1511499767150-a48a237f0083?auto=format&fit=crop&w=900&q=80',
  'crocs-sliders': 'https://images.unsplash.com/photo-1603808033192-082d6919d3e1?auto=format&fit=crop&w=900&q=80',
  belts: 'https://images.unsplash.com/photo-1608461864721-b8f50c91c147?auto=format&fit=crop&w=900&q=80',
  'mens-wallets': 'https://images.unsplash.com/photo-1627123424574-724758594e93?auto=format&fit=crop&w=900&q=80',
  socks: 'https://images.unsplash.com/photo-1585499583264-491df5142e83?auto=format&fit=crop&w=900&q=80',
  perfumes: 'https://images.unsplash.com/photo-1541643600914-78b084683601?auto=format&fit=crop&w=900&q=80',
};

const PLACEHOLDER_IMG = (slug) => {
  const categoryKey = Object.keys(CATEGORY_IMAGES).find((k) => slug.includes(k)) || 'shoes';
  const matchedUrl = CATEGORY_IMAGES[slug] || CATEGORY_IMAGES[categoryKey];
  return {
    url: matchedUrl,
    publicId: `rider/${slug}`,
    alt: slug,
    sortOrder: 0,
  };
};

async function seedAccessoriesStore() {
  logger.info('Starting Rider Shoe and Fashion seed...');

  // 1. Super Admin
  const adminPasswordHash = await bcrypt.hash(env.SUPER_ADMIN_PASSWORD, 12);
  await AdminUser.findOneAndUpdate(
    { email: env.SUPER_ADMIN_EMAIL.toLowerCase() },
    {
      $setOnInsert: {
        name: env.SUPER_ADMIN_NAME,
        email: env.SUPER_ADMIN_EMAIL.toLowerCase(),
        passwordHash: adminPasswordHash,
        role: ROLES.SUPER_ADMIN,
        permissions: ALL_PERMISSIONS,
        isActive: true,
      },
    },
    { upsert: true, new: true }
  );

  // 2. Store Settings (Rider Shoe and Fashion, Razorpay + Pure COD, BigShip & Reselling disabled)
  await Settings.findOneAndUpdate(
    { key: 'default' },
    {
      $set: {
        'store.name': 'Rider Shoe and Fashion',
        'store.email': 'support@ridershoeandfashion.com',
        'payments.onlineEnabled': true,
        'payments.codEnabled': true,
        'payments.codAdvanceRequired': false,
        'payments.codMinOrder': 0,
        'payments.codMaxOrder': 2500000, // ₹25,000
        'shipping.freeShippingAbove': 99900, // ₹999
        'shipping.flatFee': 7900, // ₹79
        'shipping.defaultPackaging': 'Rider Shoe and Fashion Protective Box',
        'returns.policyText':
          '7-day return policy for unused footwear and accessories in original packaging with tags attached.',
        'invoice.footerNote': 'Thank you for shopping with Rider Shoe and Fashion.',
        'features.autoShipping': false,
        'features.reseller': false,
        'reselling.enabled': false,
      },
    },
    { upsert: true, new: true }
  );

  // 3. Audiences
  const audienceDefs = [
    { name: 'Men', slug: 'men', sortOrder: 1 },
    { name: 'Women', slug: 'women', sortOrder: 2 },
    { name: 'Unisex', slug: 'unisex', sortOrder: 3 },
  ];

  const audiences = {};
  for (const def of audienceDefs) {
    audiences[def.slug] = await Audience.findOneAndUpdate(
      { slug: def.slug },
      { $set: { ...def, isActive: true, isDeleted: false } },
      { upsert: true, new: true }
    );
  }

  await Audience.updateMany(
    { slug: { $nin: audienceDefs.map((audience) => audience.slug) } },
    { $set: { isActive: false, isDeleted: true } }
  );

  // 4. All 9 Accessory & Footwear Categories
  const categoryDefs = [
    { name: 'Shoes', slug: 'shoes', audience: audiences.men._id, sortOrder: 1, image: { url: CATEGORY_IMAGES.shoes, publicId: 'rider/cat-shoes' } },
    { name: 'Watches', slug: 'watches', audience: audiences.unisex._id, sortOrder: 2, image: { url: CATEGORY_IMAGES.watches, publicId: 'rider/cat-watches' } },
    { name: 'Bags', slug: 'bags', audience: audiences.unisex._id, sortOrder: 3, image: { url: CATEGORY_IMAGES.bags, publicId: 'rider/cat-bags' } },
    { name: 'Goggles & Sunglasses', slug: 'goggles-sunglasses', audience: audiences.unisex._id, sortOrder: 4, image: { url: CATEGORY_IMAGES['goggles-sunglasses'], publicId: 'rider/cat-goggles' } },
    { name: 'Crocs & Sliders', slug: 'crocs-sliders', audience: audiences.unisex._id, sortOrder: 5, image: { url: CATEGORY_IMAGES['crocs-sliders'], publicId: 'rider/cat-crocs' } },
    { name: 'Belts', slug: 'belts', audience: audiences.men._id, sortOrder: 6, image: { url: CATEGORY_IMAGES.belts, publicId: 'rider/cat-belts' } },
    { name: "Men's Wallets", slug: 'mens-wallets', audience: audiences.men._id, sortOrder: 7, image: { url: CATEGORY_IMAGES['mens-wallets'], publicId: 'rider/cat-wallets' } },
    { name: 'Socks', slug: 'socks', audience: audiences.unisex._id, sortOrder: 8, image: { url: CATEGORY_IMAGES.socks, publicId: 'rider/cat-socks' } },
    { name: 'Perfumes', slug: 'perfumes', audience: audiences.unisex._id, sortOrder: 9, image: { url: CATEGORY_IMAGES.perfumes, publicId: 'rider/cat-perfumes' } },
  ];

  const categories = {};
  for (const def of categoryDefs) {
    categories[def.slug] = await Category.findOneAndUpdate(
      { slug: def.slug },
      { $set: { ...def, isActive: true, isDeleted: false } },
      { upsert: true, new: true }
    );
  }

  const allowedCategorySlugs = categoryDefs.map((category) => category.slug);
  const legacyCategories = await Category.find({
    slug: { $nin: allowedCategorySlugs },
    isDeleted: { $ne: true },
  }).select('_id');

  if (legacyCategories.length > 0) {
    const legacyCategoryIds = legacyCategories.map((category) => category._id);

    await Category.updateMany(
      { _id: { $in: legacyCategoryIds } },
      { $set: { isActive: false, isDeleted: true } }
    );
    await Subcategory.updateMany(
      { category: { $in: legacyCategoryIds } },
      { $set: { isActive: false, isDeleted: true } }
    );
    await Product.updateMany(
      { category: { $in: legacyCategoryIds } },
      { $set: { status: PRODUCT_STATUS.HIDDEN, isActive: false, isDeleted: true } }
    );
  }

  // 5. Accessory Attributes
  const attributeDefs = [
    { type: ATTRIBUTE_TYPE.COLOR, name: 'Black', value: '#111111' },
    { type: ATTRIBUTE_TYPE.COLOR, name: 'Brown', value: '#6B3E26' },
    { type: ATTRIBUTE_TYPE.COLOR, name: 'White', value: '#FFFFFF' },
    { type: ATTRIBUTE_TYPE.COLOR, name: 'Navy', value: '#1B2A4A' },
    { type: ATTRIBUTE_TYPE.COLOR, name: 'Silver', value: '#C0C0C0' },
    { type: ATTRIBUTE_TYPE.MATERIAL, name: 'Genuine Leather', value: 'Leather' },
    { type: ATTRIBUTE_TYPE.MATERIAL, name: 'EVA Foam', value: 'EVA' },
    { type: ATTRIBUTE_TYPE.MATERIAL, name: 'Mesh & Synthetic', value: 'Mesh' },
    { type: ATTRIBUTE_TYPE.MATERIAL, name: 'Stainless Steel', value: 'Steel' },
    { type: ATTRIBUTE_TYPE.VOLUME, name: '50ML', value: '50ml' },
    { type: ATTRIBUTE_TYPE.VOLUME, name: '100ML', value: '100ml' },
    { type: ATTRIBUTE_TYPE.FRAME_SHAPE, name: 'Aviator', value: 'Aviator' },
    { type: ATTRIBUTE_TYPE.FRAME_SHAPE, name: 'Wayfarer', value: 'Wayfarer' },
    { type: ATTRIBUTE_TYPE.STRAP_TYPE, name: 'Metal Bracelet', value: 'Metal' },
    { type: ATTRIBUTE_TYPE.STRAP_TYPE, name: 'Leather Strap', value: 'Leather' },
    { type: ATTRIBUTE_TYPE.SOLE_MATERIAL, name: 'Rubber', value: 'Rubber' },
  ];

  for (const attr of attributeDefs) {
    await Attribute.findOneAndUpdate(
      { type: attr.type, name: attr.name },
      { $set: { ...attr, isActive: true } },
      { upsert: true, new: true }
    );
  }

  // 6. Sample Products across all 9 Categories (prices in integer paise)
  const sampleProducts = [
    {
      name: 'Rider Street Runner Sneakers',
      slug: 'rider-street-runner-sneakers',
      description: 'Lightweight cushioned running and everyday sneakers with breathable mesh upper and anti-slip rubber sole.',
      highlights: ['Breathable mesh upper', 'Shock-absorbing sole', 'Everyday street comfort'],
      audience: audiences.men._id,
      category: categories.shoes._id,
      brand: 'Rider Shoe and Fashion',
      hsnCode: '6404',
      gstPercent: 12,
      specifications: [
        { key: 'Upper Material', value: 'Breathable Mesh' },
        { key: 'Sole Material', value: 'Anti-Slip Rubber' },
        { key: 'Closure', value: 'Lace-Up' },
      ],
      colors: [{ name: 'Black', hex: '#111111', isFeatured: true, images: [PLACEHOLDER_IMG('shoes')] }],
      variants: ['UK 7', 'UK 8', 'UK 9', 'UK 10'].map((size) => ({
        color: { name: 'Black', hex: '#111111' },
        size,
        mrp: 249900,
        sellingPrice: 179900,
        costPrice: 95000,
        stock: 15,
      })),
      status: PRODUCT_STATUS.ACTIVE,
      isFeatured: true,
      isNewArrival: true,
    },
    {
      name: 'Rider Classic Chronograph Watch',
      slug: 'rider-classic-chronograph-watch',
      description: 'Minimalist stainless-steel analog watch with quartz movement and scratch-resistant mineral glass.',
      highlights: ['Quartz movement', '3 ATM splash resistant', 'Stainless steel strap'],
      audience: audiences.unisex._id,
      category: categories.watches._id,
      brand: 'Rider Shoe and Fashion',
      hsnCode: '9102',
      gstPercent: 18,
      specifications: [
        { key: 'Dial Size', value: '42mm' },
        { key: 'Strap Material', value: 'Stainless Steel' },
        { key: 'Water Resistance', value: '3 ATM' },
      ],
      colors: [{ name: 'Silver', hex: '#C0C0C0', isFeatured: true, images: [PLACEHOLDER_IMG('watches')] }],
      variants: [
        {
          color: { name: 'Silver', hex: '#C0C0C0' },
          size: 'FREE SIZE',
          mrp: 299900,
          sellingPrice: 199900,
          costPrice: 100000,
          stock: 20,
        },
      ],
      status: PRODUCT_STATUS.ACTIVE,
      isFeatured: true,
    },
    {
      name: 'Rider Urban Daypack Backpack',
      slug: 'rider-urban-daypack-backpack',
      description: 'Water-resistant daily backpack with padded 15.6-inch laptop compartment and organizer pockets.',
      highlights: ['Fits 15.6-inch laptop', 'Water-resistant fabric', 'Padded shoulder straps'],
      audience: audiences.unisex._id,
      category: categories.bags._id,
      brand: 'Rider Shoe and Fashion',
      hsnCode: '4202',
      gstPercent: 18,
      specifications: [
        { key: 'Capacity', value: '24 Litres' },
        { key: 'Material', value: 'Water-Resistant Polyester' },
        { key: 'Compartments', value: '2 Main + 1 Laptop Sleeve' },
      ],
      colors: [{ name: 'Navy', hex: '#1B2A4A', images: [PLACEHOLDER_IMG('bags')] }],
      variants: [
        {
          color: { name: 'Navy', hex: '#1B2A4A' },
          size: 'FREE SIZE',
          mrp: 199900,
          sellingPrice: 129900,
          costPrice: 65000,
          stock: 18,
        },
      ],
      status: PRODUCT_STATUS.ACTIVE,
    },
    {
      name: 'Rider UV400 Polarized Aviator Goggles',
      slug: 'rider-uv400-polarized-aviator-goggles',
      description: 'Polarized UV400 aviator sunglasses with lightweight metal frame for glare-free riding and driving.',
      highlights: ['UV400 Polarized lenses', 'Lightweight metal frame', 'Includes hard case'],
      audience: audiences.unisex._id,
      category: categories['goggles-sunglasses']._id,
      brand: 'Rider Shoe and Fashion',
      hsnCode: '9004',
      gstPercent: 18,
      specifications: [
        { key: 'Frame Shape', value: 'Aviator' },
        { key: 'Lens Protection', value: 'UV400 Polarized' },
      ],
      colors: [{ name: 'Black', hex: '#111111', images: [PLACEHOLDER_IMG('goggles-sunglasses')] }],
      variants: [
        {
          color: { name: 'Black', hex: '#111111' },
          size: 'FREE SIZE',
          mrp: 129900,
          sellingPrice: 79900,
          costPrice: 35000,
          stock: 25,
        },
      ],
      status: PRODUCT_STATUS.ACTIVE,
    },
    {
      name: 'Rider Cloud Comfort Clogs & Sliders',
      slug: 'rider-cloud-comfort-clogs-sliders',
      description: 'Ultra-lightweight EVA foam clogs/sliders with contoured footbed and pivoting heel strap.',
      highlights: ['Soft EVA cushioning', 'Water-friendly & washable', 'Anti-skid outsole'],
      audience: audiences.unisex._id,
      category: categories['crocs-sliders']._id,
      brand: 'Rider Shoe and Fashion',
      hsnCode: '6402',
      gstPercent: 12,
      specifications: [
        { key: 'Material', value: 'EVA Foam' },
        { key: 'Waterproof', value: 'Yes' },
      ],
      colors: [{ name: 'White', hex: '#FFFFFF', images: [PLACEHOLDER_IMG('crocs-sliders')] }],
      variants: ['UK 7', 'UK 8', 'UK 9', 'UK 10'].map((size) => ({
        color: { name: 'White', hex: '#FFFFFF' },
        size,
        mrp: 119900,
        sellingPrice: 69900,
        costPrice: 30000,
        stock: 20,
      })),
      status: PRODUCT_STATUS.ACTIVE,
      isBestSeller: true,
    },
    {
      name: 'Rider Reversible Leather Belt',
      slug: 'rider-reversible-leather-belt',
      description: 'Two-in-one black and brown genuine leather formal & casual belt with twist-lock buckle.',
      highlights: ['Reversible Black/Brown', 'Genuine leather', 'Brushed metal buckle'],
      audience: audiences.men._id,
      category: categories.belts._id,
      brand: 'Rider Shoe and Fashion',
      hsnCode: '4203',
      gstPercent: 18,
      specifications: [
        { key: 'Material', value: 'Genuine Leather' },
        { key: 'Buckle Type', value: 'Twist-Lock Reversible' },
      ],
      colors: [{ name: 'Brown', hex: '#6B3E26', images: [PLACEHOLDER_IMG('belts')] }],
      variants: ['32', '34', '36', 'FREE SIZE'].map((size) => ({
        color: { name: 'Brown', hex: '#6B3E26' },
        size,
        mrp: 99900,
        sellingPrice: 59900,
        costPrice: 25000,
        stock: 15,
      })),
      status: PRODUCT_STATUS.ACTIVE,
    },
    {
      name: "Rider Slim RFID Men's Wallet",
      slug: 'rider-slim-rfid-mens-wallet',
      description: 'Compact bi-fold leather wallet with RFID blocking lining, 6 card slots, and coin pocket.',
      highlights: ['RFID blocking protection', '6 card slots + 2 cash sleeves', 'Gift box included'],
      audience: audiences.men._id,
      category: categories['mens-wallets']._id,
      brand: 'Rider Shoe and Fashion',
      hsnCode: '4202',
      gstPercent: 18,
      specifications: [
        { key: 'Material', value: 'Genuine Leather' },
        { key: 'Card Slots', value: '6' },
      ],
      colors: [{ name: 'Brown', hex: '#6B3E26', images: [PLACEHOLDER_IMG('mens-wallets')] }],
      variants: [
        {
          color: { name: 'Brown', hex: '#6B3E26' },
          size: 'FREE SIZE',
          mrp: 89900,
          sellingPrice: 54900,
          costPrice: 22000,
          stock: 30,
        },
      ],
      status: PRODUCT_STATUS.ACTIVE,
    },
    {
      name: 'Rider Combed Cotton Ankle Socks (Pack of 3)',
      slug: 'rider-combed-cotton-ankle-socks-pack-3',
      description: 'Breathable anti-odor combed cotton ankle socks with cushioned heel and toe.',
      highlights: ['Pack of 3 pairs', 'Combed cotton stretch', 'Anti-odor finish'],
      audience: audiences.unisex._id,
      category: categories.socks._id,
      brand: 'Rider Shoe and Fashion',
      hsnCode: '6115',
      gstPercent: 5,
      specifications: [
        { key: 'Pack Size', value: '3 Pairs' },
        { key: 'Material', value: '80% Combed Cotton, 18% Nylon, 2% Elastane' },
      ],
      colors: [{ name: 'Black', hex: '#111111', images: [PLACEHOLDER_IMG('socks')] }],
      variants: [
        {
          color: { name: 'Black', hex: '#111111' },
          size: 'FREE SIZE',
          mrp: 49900,
          sellingPrice: 29900,
          costPrice: 12000,
          stock: 40,
        },
      ],
      status: PRODUCT_STATUS.ACTIVE,
    },
    {
      name: 'Rider Midnight Oud Eau De Parfum',
      slug: 'rider-midnight-oud-eau-de-parfum',
      description: 'Long-lasting woody and spicy Eau De Parfum crafted for day-to-night wear.',
      highlights: ['Long-lasting EDP (8+ hours)', 'Woody & spicy notes', 'Travel-friendly atomizer'],
      audience: audiences.unisex._id,
      category: categories.perfumes._id,
      brand: 'Rider Shoe and Fashion',
      hsnCode: '3303',
      gstPercent: 18,
      specifications: [
        { key: 'Concentration', value: 'Eau De Parfum (EDP)' },
        { key: 'Top Notes', value: 'Bergamot, Black Pepper' },
        { key: 'Base Notes', value: 'Oud, Amber, Sandalwood' },
      ],
      colors: [{ name: 'Black', hex: '#111111', images: [PLACEHOLDER_IMG('perfumes')] }],
      variants: [
        {
          color: { name: 'Black', hex: '#111111' },
          size: '50ML',
          mrp: 99900,
          sellingPrice: 69900,
          costPrice: 30000,
          stock: 20,
        },
        {
          color: { name: 'Black', hex: '#111111' },
          size: '100ML',
          mrp: 169900,
          sellingPrice: 119900,
          costPrice: 52000,
          stock: 15,
        },
      ],
      status: PRODUCT_STATUS.ACTIVE,
      isFeatured: true,
    },
  ];

  let createdCount = 0;
  for (const prod of sampleProducts) {
    const existing = await Product.findOne({ slug: prod.slug, isDeleted: { $ne: true } });
    if (!existing) {
      await productService.createProduct(prod);
      createdCount += 1;
    }
  }

  logger.info(
    {
      audiences: Object.keys(audiences).length,
      categories: Object.keys(categories).length,
      productsCreated: createdCount,
    },
    'Rider Shoe and Fashion seed completed successfully'
  );
}

if (require.main === module) {
  mongoose
    .connect(env.MONGODB_URI)
    .then(async () => {
      await seedAccessoriesStore();
      await mongoose.disconnect();
      process.exit(0);
    })
    .catch((err) => {
      console.error('Accessories seed failed:', err);
      process.exit(1);
    });
}

module.exports = { seedAccessoriesStore };
