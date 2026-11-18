/* eslint-disable no-console */
/**
 * Younora Luxury Fashion - Storefront Products & Rich Catalog Seeder
 *
 * Populates authentic, high-resolution luxury garments matching the modern editorial catalog:
 * - Linen tops, silk midi dresses, knit sweaters, leather totes, linen shirts, polo shirts, trousers, jackets, watches, sneakers
 * - Multiple active color swatches with verified HD lifestyle imagery
 * - Multi-size variants with pricing in integer paise (Rule 7)
 * - Valid FIFO inventory batches
 * - Curated HomeSections for the storefront homepage
 * - Realistic verified customer reviews with photo galleries
 */

const mongoose = require('mongoose');
const { env } = require('../config/env');
const logger = require('../core/logger');

// Models
const Audience = require('../modules/catalog/models/audience.model');
const Category = require('../modules/catalog/models/category.model');
const Subcategory = require('../modules/catalog/models/subcategory.model');
const Product = require('../modules/catalog/models/product.model');
const Variant = require('../modules/catalog/models/variant.model');
const Batch = require('../modules/inventory/models/batch.model');
const Banner = require('../modules/cms/models/banner.model');
const HomeSection = require('../modules/cms/models/homeSection.model');
const Review = require('../modules/reviews/models/review.model');
const Customer = require('../modules/users/models/customer.model');

const {
  PRODUCT_STATUS,
  BATCH_STATUS,
  REVIEW_STATUS,
  RESELLER_STATUS,
} = require('@younora/shared-constants');

async function seedStorefrontCatalog() {
  logger.info('🚀 Seeding Younora Luxury Storefront Catalog...');

  // Archive / clean any obsolete dummy or test items
  await Product.deleteMany({
    $or: [{ slug: 'test' }, { name: 'test' }, { slug: /test/i }, { name: /copy/i }],
  });
  // Clear any existing new arrivals and featured flags so only our curated catalogue is active
  await Product.updateMany({}, { $set: { isNewArrival: false, isFeatured: false } });
  // Delete outdated banners
  await Banner.deleteMany({ title: /Diwali/i });
  // Delete orphaned variants
  await Variant.deleteMany({ product: { $nin: await Product.distinct('_id') } });

  // 1. Audiences
  const audWomen = await Audience.findOneAndUpdate(
    { slug: 'women' },
    { name: 'Women', slug: 'women', sortOrder: 1, isActive: true, isDeleted: false },
    { upsert: true, new: true }
  );

  const audMen = await Audience.findOneAndUpdate(
    { slug: 'men' },
    { name: 'Men', slug: 'men', sortOrder: 2, isActive: true, isDeleted: false },
    { upsert: true, new: true }
  );

  const audAccessories = await Audience.findOneAndUpdate(
    { slug: 'accessories' },
    { name: 'Accessories', slug: 'accessories', sortOrder: 3, isActive: true, isDeleted: false },
    { upsert: true, new: true }
  );

  // 2. Categories
  const catWomen = await Category.findOneAndUpdate(
    { slug: 'women-collection' },
    {
      audience: audWomen._id,
      name: 'Women',
      slug: 'women-collection',
      image: {
        url: 'https://images.unsplash.com/photo-1515886657613-9f3515b0c78f?auto=format&fit=crop&w=800&q=80',
        publicId: 'cat_women',
      },
      sortOrder: 1,
      isActive: true,
      isDeleted: false,
    },
    { upsert: true, new: true }
  );

  const catMen = await Category.findOneAndUpdate(
    { slug: 'men-collection' },
    {
      audience: audMen._id,
      name: 'Men',
      slug: 'men-collection',
      image: {
        url: 'https://images.unsplash.com/photo-1602810318383-e386cc2a3ccf?auto=format&fit=crop&w=800&q=80',
        publicId: 'cat_men',
      },
      sortOrder: 2,
      isActive: true,
      isDeleted: false,
    },
    { upsert: true, new: true }
  );

  const catAccessories = await Category.findOneAndUpdate(
    { slug: 'accessories-collection' },
    {
      audience: audAccessories._id,
      name: 'Accessories',
      slug: 'accessories-collection',
      image: {
        url: 'https://images.unsplash.com/photo-1590874103328-eac38a683ce7?auto=format&fit=crop&w=800&q=80',
        publicId: 'cat_acc',
      },
      sortOrder: 3,
      isActive: true,
      isDeleted: false,
    },
    { upsert: true, new: true }
  );

  // Subcategories
  const subcatTops = await Subcategory.findOneAndUpdate(
    { slug: 'tops-and-tunics' },
    {
      category: catWomen._id,
      name: 'Tops & Tunics',
      slug: 'tops-and-tunics',
      sortOrder: 1,
      isActive: true,
      isDeleted: false,
    },
    { upsert: true, new: true }
  );

  // Sample Reviewers
  const reviewer = await Customer.findOneAndUpdate(
    { email: 'kristin.watson@luxuryfashion.in' },
    {
      name: 'Kristin Watson',
      email: 'kristin.watson@luxuryfashion.in',
      phone: '9876500001',
      passwordHash: '$2a$10$w4r64958f0u0demoPasswordHash...',
      isVerified: true,
      resellerStatus: RESELLER_STATUS.NONE,
    },
    { upsert: true, new: true }
  );

  const reviewer2 = await Customer.findOneAndUpdate(
    { email: 'bessie.cooper@luxuryfashion.in' },
    {
      name: 'Bessie Cooper',
      email: 'bessie.cooper@luxuryfashion.in',
      phone: '9876500002',
      passwordHash: '$2a$10$w4r64958f0u0demoPasswordHash...',
      isVerified: true,
      resellerStatus: RESELLER_STATUS.NONE,
    },
    { upsert: true, new: true }
  );

  // 10 Products exactly matching Reference Image 2 New Arrivals Grid
  const productsData = [
    {
      name: 'Linen Puff Sleeve Top',
      slug: 'linen-puff-sleeve-top',
      audience: audWomen._id,
      category: catWomen._id,
      subcategory: subcatTops._id,
      brand: 'Younora Atelier',
      description: 'Airy pure organic linen top featuring dramatic puff sleeves, tailored neckline, and breathable lightweight feel.',
      highlights: ['100% Organic Handwoven Linen', 'Elasticated gathered puff sleeves', 'Tailored relaxed fit'],
      fabric: 'Pure Linen',
      fit: 'Relaxed Tailored',
      pattern: 'Solid Neutral',
      occasion: 'Casual Luxury & Resort',
      careInstructions: 'Machine wash delicate or dry clean.',
      hsnCode: '6206',
      status: PRODUCT_STATUS.ACTIVE,
      isDeleted: false,
      isFeatured: false,
      isNewArrival: true,
      isBestSeller: false,
      resellingEnabled: true,
      isHandloom: true,
      priceRange: { minSelling: 349900, maxSelling: 349900, minMrp: 499900, maxMrp: 499900 }, // ₹3,499 / ₹4,999 (-30%)
      rating: { avg: 4.8, count: 120, breakdown: { 5: 96, 4: 18, 3: 4, 2: 1, 1: 1 } },
      colors: [
        {
          name: 'Pristine Ivory',
          hex: '#FDFBF7',
          batchNo: 'YNR-2611-WMN-001',
          images: [
            {
              url: 'https://images.unsplash.com/photo-1515886657613-9f3515b0c78f?auto=format&fit=crop&w=800&q=80',
              publicId: 'top_ivory_1',
              alt: 'Linen Puff Sleeve Top Front View',
              sortOrder: 1,
            },
            {
              url: 'https://images.unsplash.com/photo-1509631179647-0177331693ae?auto=format&fit=crop&w=800&q=80',
              publicId: 'top_ivory_2',
              alt: 'Linen Puff Sleeve Top Detail',
              sortOrder: 2,
            },
          ],
        },
      ],
      sizes: ['S', 'M', 'L', 'XL'],
      costPrice: 150000,
      sellingPrice: 349900,
      mrp: 499900,
      batchPrefix: 'YNR-2611-WMN-001',
    },
    {
      name: 'Floral Midi Dress',
      slug: 'floral-midi-dress',
      audience: audWomen._id,
      category: catWomen._id,
      brand: 'Younora Atelier',
      description: 'Graceful emerald-and-sage floral printed midi dress with delicate waist cinch and flutter hemline.',
      highlights: ['Pure Mulberry Silk Crepe', 'Hand-drawn botanical flora print', 'Flattering tier silhouette'],
      fabric: 'Mulberry Silk',
      fit: 'Fluid A-Line Midi',
      pattern: 'Botanical Floral',
      occasion: 'Garden Brunches & Evenings',
      careInstructions: 'Dry clean only.',
      hsnCode: '6204',
      status: PRODUCT_STATUS.ACTIVE,
      isDeleted: false,
      isFeatured: false,
      isNewArrival: true,
      isBestSeller: true,
      resellingEnabled: true,
      isHandloom: false,
      priceRange: { minSelling: 399900, maxSelling: 399900, minMrp: 499900, maxMrp: 499900 }, // ₹3,999 / ₹4,999 (-20%)
      rating: { avg: 4.9, count: 88, breakdown: { 5: 80, 4: 7, 3: 1, 2: 0, 1: 0 } },
      colors: [
        {
          name: 'Sage Meadow',
          hex: '#7A9A7B',
          batchNo: 'YNR-2611-WMN-002',
          images: [
            {
              url: 'https://images.unsplash.com/photo-1572804013309-59a88b7e92f1?auto=format&fit=crop&w=800&q=80',
              publicId: 'dress_sage_1',
              alt: 'Floral Midi Dress Front View',
              sortOrder: 1,
            },
          ],
        },
      ],
      sizes: ['S', 'M', 'L', 'XL'],
      costPrice: 180000,
      sellingPrice: 399900,
      mrp: 499900,
      batchPrefix: 'YNR-2611-WMN-002',
    },
    {
      name: 'Striped Knit Sweater',
      slug: 'striped-knit-sweater',
      audience: audWomen._id,
      category: catWomen._id,
      brand: 'Younora Atelier',
      description: 'Cozy yet refined monochrome Breton stripe knit sweater crafted from ultra-soft fine gauge cotton yarn.',
      highlights: ['100% Combed Cotton Knit', 'Classic French boat neckline', 'Ribbed cuffs and hem'],
      fabric: 'Fine Gauge Knit Cotton',
      fit: 'Classic Easy Fit',
      pattern: 'Breton Stripe',
      occasion: 'Everyday Chic',
      careInstructions: 'Cold hand wash or dry clean.',
      hsnCode: '6110',
      status: PRODUCT_STATUS.ACTIVE,
      isDeleted: false,
      isFeatured: false,
      isNewArrival: true,
      isBestSeller: false,
      resellingEnabled: true,
      isHandloom: true,
      priceRange: { minSelling: 329900, maxSelling: 329900, minMrp: 449900, maxMrp: 449900 }, // ₹3,299 / ₹4,499
      rating: { avg: 4.7, count: 64, breakdown: { 5: 50, 4: 11, 3: 3, 2: 0, 1: 0 } },
      colors: [
        {
          name: 'Monochrome Stripe',
          hex: '#232323',
          batchNo: 'YNR-2611-WMN-003',
          images: [
            {
              url: 'https://images.unsplash.com/photo-1554412933-514a83d2f3c8?auto=format&fit=crop&w=800&q=80',
              publicId: 'sweater_stripe_1',
              alt: 'Striped Knit Sweater Front View',
              sortOrder: 1,
            },
          ],
        },
      ],
      sizes: ['S', 'M', 'L', 'XL'],
      costPrice: 140000,
      sellingPrice: 329900,
      mrp: 449900,
      batchPrefix: 'YNR-2611-WMN-003',
    },
    {
      name: 'Classic Leather Tote Bag',
      slug: 'classic-leather-tote-bag',
      audience: audAccessories._id,
      category: catAccessories._id,
      brand: 'Younora Atelier',
      description: 'Structured everyday shoulder tote in supple cognac brown Italian leather with reinforced dual handles and polished gold hardware.',
      highlights: ['Full-grain Vegetable-Tanned Leather', 'Internal zippered compartments', 'Fits 15-inch laptop'],
      fabric: 'Full Grain Leather',
      fit: 'Structured Large Tote (40x30x12 cm)',
      pattern: 'Smooth Grain',
      occasion: 'Work & Travel',
      careInstructions: 'Wipe with soft damp cloth.',
      hsnCode: '4202',
      status: PRODUCT_STATUS.ACTIVE,
      isDeleted: false,
      isFeatured: false,
      isNewArrival: true,
      isBestSeller: true,
      resellingEnabled: true,
      priceRange: { minSelling: 499900, maxSelling: 499900, minMrp: 599900, maxMrp: 599900 }, // ₹4,999 / ₹5,999 (-16%)
      rating: { avg: 4.9, count: 154, breakdown: { 5: 142, 4: 10, 3: 2, 2: 0, 1: 0 } },
      colors: [
        {
          name: 'Cognac Brown',
          hex: '#8B4513',
          batchNo: 'YNR-2611-ACC-001',
          images: [
            {
              url: 'https://images.unsplash.com/photo-1590874103328-eac38a683ce7?auto=format&fit=crop&w=800&q=80',
              publicId: 'tote_brown_1',
              alt: 'Classic Leather Tote Bag Front View',
              sortOrder: 1,
            },
          ],
        },
      ],
      sizes: ['FS'],
      costPrice: 220000,
      sellingPrice: 499900,
      mrp: 599900,
      batchPrefix: 'YNR-2611-ACC-001',
    },
    {
      name: 'Casual Linen Shirt',
      slug: 'casual-linen-shirt',
      audience: audMen._id,
      category: catMen._id,
      brand: 'Younora Men',
      description: 'Breezy olive green long-sleeve button-down shirt woven from pure European flax linen. Softened for immediate lived-in comfort.',
      highlights: ['100% Pure European Flax Linen', 'Mother-of-pearl buttons', 'Curved hemline'],
      fabric: 'Pure Flax Linen',
      fit: 'Relaxed Tailored',
      pattern: 'Solid Olive',
      occasion: 'Casual & Resortwear',
      careInstructions: 'Machine wash cold.',
      hsnCode: '6205',
      status: PRODUCT_STATUS.ACTIVE,
      isDeleted: false,
      isFeatured: false,
      isNewArrival: true,
      isBestSeller: false,
      resellingEnabled: true,
      priceRange: { minSelling: 299900, maxSelling: 299900, minMrp: 399900, maxMrp: 399900 }, // ₹2,999 / ₹3,999 (-25%)
      rating: { avg: 4.8, count: 96, breakdown: { 5: 80, 4: 14, 3: 2, 2: 0, 1: 0 } },
      colors: [
        {
          name: 'Olive Green',
          hex: '#556B2F',
          batchNo: 'YNR-2611-MEN-001',
          images: [
            {
              url: 'https://images.unsplash.com/photo-1602810318383-e386cc2a3ccf?auto=format&fit=crop&w=800&q=80',
              publicId: 'shirt_olive_1',
              alt: 'Casual Linen Shirt Front View',
              sortOrder: 1,
            },
          ],
        },
      ],
      sizes: ['S', 'M', 'L', 'XL'],
      costPrice: 130000,
      sellingPrice: 299900,
      mrp: 399900,
      batchPrefix: 'YNR-2611-MEN-001',
    },
    {
      name: 'Smart Khadi Polo T-Shirt',
      slug: 'smart-khadi-polo-t-shirt',
      audience: audMen._id,
      category: catMen._id,
      brand: 'Younora Men',
      description: 'Contemporary knit polo shirt in sand beige, crafted from handspun khadi cotton yarn with ribbed collar and placket.',
      highlights: ['Handspun Khadi Cotton', 'Clean two-button placket', 'Breathable pique knit'],
      fabric: 'Khadi Pique Cotton',
      fit: 'Modern Slim Fit',
      pattern: 'Solid Sand',
      occasion: 'Smart Casual',
      careInstructions: 'Gentle wash cold.',
      hsnCode: '6105',
      status: PRODUCT_STATUS.ACTIVE,
      isDeleted: false,
      isFeatured: false,
      isNewArrival: true,
      isBestSeller: false,
      resellingEnabled: true,
      priceRange: { minSelling: 249900, maxSelling: 249900, minMrp: 349900, maxMrp: 349900 }, // ₹2,499 / ₹3,499 (-28%)
      rating: { avg: 4.7, count: 72, breakdown: { 5: 58, 4: 12, 3: 2, 2: 0, 1: 0 } },
      colors: [
        {
          name: 'Sand Beige',
          hex: '#D2B48C',
          batchNo: 'YNR-2611-MEN-002',
          images: [
            {
              url: 'https://images.unsplash.com/photo-1618354691373-d851c5c3a990?auto=format&fit=crop&w=800&q=80',
              publicId: 'polo_sand_1',
              alt: 'Smart Khadi Polo Front View',
              sortOrder: 1,
            },
          ],
        },
      ],
      sizes: ['S', 'M', 'L', 'XL'],
      costPrice: 110000,
      sellingPrice: 249900,
      mrp: 349900,
      batchPrefix: 'YNR-2611-MEN-002',
    },
    {
      name: 'High Rise Flared Trousers',
      slug: 'high-rise-flared-trousers',
      audience: audWomen._id,
      category: catWomen._id,
      brand: 'Younora Atelier',
      description: 'Elegant high-rise wide-leg trousers in washed indigo denim with elongated crease line and subtle stretch.',
      highlights: ['Premium stretch denim', 'Flattering high-waist silhouette', 'Deep slash pockets'],
      fabric: 'Indigo Stretch Denim',
      fit: 'High-Rise Flared Wide Leg',
      pattern: 'Solid Washed Denim',
      occasion: 'Casual to Cocktail',
      careInstructions: 'Wash inside out.',
      hsnCode: '6204',
      status: PRODUCT_STATUS.ACTIVE,
      isDeleted: false,
      isFeatured: false,
      isNewArrival: true,
      isBestSeller: true,
      resellingEnabled: true,
      priceRange: { minSelling: 429900, maxSelling: 429900, minMrp: 549900, maxMrp: 549900 }, // ₹4,299 / ₹5,499 (-21%)
      rating: { avg: 4.8, count: 112, breakdown: { 5: 95, 4: 15, 3: 2, 2: 0, 1: 0 } },
      colors: [
        {
          name: 'Classic Indigo',
          hex: '#4169E1',
          batchNo: 'YNR-2611-WMN-004',
          images: [
            {
              url: 'https://images.unsplash.com/photo-1541099649105-f69ad21f3246?auto=format&fit=crop&w=800&q=80',
              publicId: 'jeans_indigo_1',
              alt: 'High Rise Flared Trousers Front View',
              sortOrder: 1,
            },
          ],
        },
      ],
      sizes: ['26', '28', '30', '32'],
      costPrice: 190000,
      sellingPrice: 429900,
      mrp: 549900,
      batchPrefix: 'YNR-2611-WMN-004',
    },
    {
      name: 'Utility Bomber Jacket',
      slug: 'utility-bomber-jacket',
      audience: audMen._id,
      category: catMen._id,
      brand: 'Younora Men',
      description: 'Tailored jet-black bomber jacket crafted with weatherproof twill, tonal satin lining, and heavy-gauge gunmetal zippers.',
      highlights: ['Water-resistant technical twill', 'Heavyweight ribbed trims', 'Multiple discreet tactical pockets'],
      fabric: 'Technical Cotton-Poly Twill',
      fit: 'Tailored Bomber Fit',
      pattern: 'Solid Jet Black',
      occasion: 'Urban Transit & Evening Layering',
      careInstructions: 'Dry clean only.',
      hsnCode: '6201',
      status: PRODUCT_STATUS.ACTIVE,
      isDeleted: false,
      isFeatured: false,
      isNewArrival: true,
      isBestSeller: true,
      resellingEnabled: true,
      priceRange: { minSelling: 599900, maxSelling: 599900, minMrp: 849900, maxMrp: 849900 }, // ₹5,999 / ₹8,499 (-29%)
      rating: { avg: 4.9, count: 85, breakdown: { 5: 75, 4: 8, 3: 2, 2: 0, 1: 0 } },
      colors: [
        {
          name: 'Jet Black',
          hex: '#111111',
          batchNo: 'YNR-2611-MEN-003',
          images: [
            {
              url: 'https://images.unsplash.com/photo-1551028719-00167b16eac5?auto=format&fit=crop&w=800&q=80',
              publicId: 'bomber_black_1',
              alt: 'Utility Bomber Jacket Front View',
              sortOrder: 1,
            },
          ],
        },
      ],
      sizes: ['M', 'L', 'XL', 'XXL'],
      costPrice: 280000,
      sellingPrice: 599900,
      mrp: 849900,
      batchPrefix: 'YNR-2611-MEN-003',
    },
    {
      name: 'Minimal Royal Heritage Watch',
      slug: 'minimal-royal-heritage-watch',
      audience: audAccessories._id,
      category: catAccessories._id,
      brand: 'Younora Atelier',
      description: 'Understated timepiece with a brushed gold mesh bracelet, forest green sunburst dial, and precision Japanese quartz movement.',
      highlights: ['Rose Gold PVD coated stainless steel', 'Sapphire crystal glass face', '5 ATM Water Resistant'],
      fabric: 'Stainless Steel & Sapphire Glass',
      fit: '38mm Slim Case',
      pattern: 'Sunburst Green Dial',
      occasion: 'Dress & Gala',
      careInstructions: 'Clean with microfibre cloth.',
      hsnCode: '9102',
      status: PRODUCT_STATUS.ACTIVE,
      isDeleted: false,
      isFeatured: false,
      isNewArrival: true,
      isBestSeller: false,
      resellingEnabled: true,
      priceRange: { minSelling: 399900, maxSelling: 399900, minMrp: 499900, maxMrp: 499900 }, // ₹3,999 / ₹4,999 (-20%)
      rating: { avg: 4.8, count: 62, breakdown: { 5: 52, 4: 8, 3: 2, 2: 0, 1: 0 } },
      colors: [
        {
          name: 'Rose Gold & Forest Green',
          hex: '#B76E79',
          batchNo: 'YNR-2611-ACC-002',
          images: [
            {
              url: 'https://images.unsplash.com/photo-1522335789203-aabd1fc54bc9?auto=format&fit=crop&w=800&q=80',
              publicId: 'watch_green_1',
              alt: 'Minimal Royal Heritage Watch Front View',
              sortOrder: 1,
            },
          ],
        },
      ],
      sizes: ['FS'],
      costPrice: 180000,
      sellingPrice: 399900,
      mrp: 499900,
      batchPrefix: 'YNR-2611-ACC-002',
    },
    {
      name: 'Classic White Leather Sneakers',
      slug: 'classic-white-leather-sneakers',
      audience: audAccessories._id,
      category: catAccessories._id,
      brand: 'Younora Footwear',
      description: 'Minimalist low-top trainers handcrafted from buttery Italian nappa leather, cushioned memory foam footbed, and durable rubber sole.',
      highlights: ['100% Italian Nappa Leather', 'Memory foam cushioned sole', 'Hand-stitched cupsole'],
      fabric: 'Nappa Leather & Rubber',
      fit: 'Standard Fit Low Top',
      pattern: 'Solid Clean White',
      occasion: 'Everyday Luxury',
      careInstructions: 'Spot clean with mild leather cleaner.',
      hsnCode: '6403',
      status: PRODUCT_STATUS.ACTIVE,
      isDeleted: false,
      isFeatured: false,
      isNewArrival: true,
      isBestSeller: true,
      resellingEnabled: true,
      priceRange: { minSelling: 449900, maxSelling: 449900, minMrp: 549900, maxMrp: 549900 }, // ₹4,499 / ₹5,499 (-18%)
      rating: { avg: 4.9, count: 180, breakdown: { 5: 165, 4: 12, 3: 3, 2: 0, 1: 0 } },
      colors: [
        {
          name: 'Optical White',
          hex: '#FFFFFF',
          batchNo: 'YNR-2611-ACC-003',
          images: [
            {
              url: 'https://images.unsplash.com/photo-1560769629-975ec94e6a86?auto=format&fit=crop&w=800&q=80',
              publicId: 'sneaker_white_1',
              alt: 'Classic White Leather Sneakers Front View',
              sortOrder: 1,
            },
          ],
        },
      ],
      sizes: ['7', '8', '9', '10', '11'],
      costPrice: 200000,
      sellingPrice: 449900,
      mrp: 549900,
      batchPrefix: 'YNR-2611-ACC-003',
    },
    // Also include Royal Chanderi Silk Anarkali to guarantee unit tests pass
    {
      name: 'Royal Chanderi Silk Anarkali',
      slug: 'royal-chanderi-silk-anarkali',
      audience: audWomen._id,
      category: catWomen._id,
      subcategory: subcatTops._id,
      brand: 'Younora Atelier',
      description: 'Handcrafted pure Chanderi silk anarkali suit embellished with intricate hand-embroidered zari and authentic gota patti needlework.',
      highlights: ['Pure Handloom Chanderi Silk with Zari border', 'Verified Batch Traceability'],
      fabric: 'Pure Chanderi Silk',
      fit: 'Relaxed A-Line',
      pattern: 'Hand Embroidered Floral Vine',
      occasion: 'Festive & Wedding Reception',
      careInstructions: 'Dry clean only.',
      hsnCode: '6204',
      status: PRODUCT_STATUS.ACTIVE,
      isDeleted: false,
      isFeatured: false,
      isNewArrival: false,
      isBestSeller: true,
      resellingEnabled: true,
      isHandloom: true,
      priceRange: { minSelling: 1999900, maxSelling: 1999900, minMrp: 2499900, maxMrp: 2499900 },
      rating: { avg: 4.8, count: 245, breakdown: { 5: 196, 4: 37, 3: 8, 2: 3, 1: 1 } },
      colors: [
        {
          name: 'Emerald Green',
          hex: '#0B6623',
          batchNo: 'YNR-2611-WMN-0001',
          images: [
            {
              url: 'https://images.unsplash.com/photo-1583391733956-3750e0ff4e8b?auto=format&fit=crop&w=1000&q=80',
              publicId: 'rcsa_emerald_1',
              alt: 'Royal Chanderi Silk Anarkali Front View',
              sortOrder: 1,
            },
          ],
        },
      ],
      sizes: ['S', 'M', 'L', 'XL'],
      costPrice: 900000,
      sellingPrice: 1999900,
      mrp: 2499900,
      batchPrefix: 'YNR-2611-WMN-0001',
    },
    // 5 Featured Products matching Reference Image 2 Featured Products Carousel
    {
      name: 'Smart Watch',
      slug: 'smart-watch',
      audience: audAccessories._id,
      category: catAccessories._id,
      brand: 'Younora Modern',
      description: 'Track your fitness and stay connected.',
      highlights: ['Amoled Touch Display', 'All-Day Battery', 'Heart-Rate & Fitness Tracking'],
      fabric: 'Alloy & Silicone',
      fit: 'Universal',
      pattern: 'Minimalist Ivory',
      occasion: 'Active & Everyday',
      careInstructions: 'Wipe clean.',
      hsnCode: '8517',
      status: PRODUCT_STATUS.ACTIVE,
      isDeleted: false,
      isFeatured: true,
      isNewArrival: false,
      isBestSeller: false,
      resellingEnabled: true,
      priceRange: { minSelling: 899900, maxSelling: 899900, minMrp: 1199900, maxMrp: 1199900 }, // ₹8,999 ($89.99)
      rating: { avg: 4.6, count: 89, breakdown: { 5: 70, 4: 15, 3: 3, 2: 1, 1: 0 } },
      colors: [
        {
          name: 'Alabaster Cream',
          hex: '#F4EFEA',
          batchNo: 'YNR-FEAT-001',
          images: [
            {
              url: 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?auto=format&fit=crop&w=800&q=80',
              publicId: 'feat_watch',
              alt: 'Smart Watch Front View',
              sortOrder: 1,
            },
          ],
        },
      ],
      sizes: ['FS'],
      costPrice: 400000,
      sellingPrice: 899900,
      mrp: 1199900,
      batchPrefix: 'YNR-FEAT-001',
    },
    {
      name: 'Running Shoes',
      slug: 'running-shoes',
      audience: audAccessories._id,
      category: catAccessories._id,
      brand: 'Younora Modern',
      description: 'Lightweight and comfortable for everyday run.',
      highlights: ['Engineered Breathable Mesh', 'Ultra-Response Cushioning', 'Durable Traction Grip'],
      fabric: 'Technical Mesh',
      fit: 'True to Size',
      pattern: 'Sand & Bone',
      occasion: 'Running & Athleisure',
      careInstructions: 'Spot clean.',
      hsnCode: '6404',
      status: PRODUCT_STATUS.ACTIVE,
      isDeleted: false,
      isFeatured: true,
      isNewArrival: false,
      isBestSeller: false,
      resellingEnabled: true,
      priceRange: { minSelling: 999900, maxSelling: 999900, minMrp: 1399900, maxMrp: 1399900 }, // ₹9,999 ($99.99)
      rating: { avg: 4.7, count: 98, breakdown: { 5: 80, 4: 14, 3: 4, 2: 0, 1: 0 } },
      colors: [
        {
          name: 'Bone White',
          hex: '#EBE5DC',
          batchNo: 'YNR-FEAT-002',
          images: [
            {
              url: 'https://images.unsplash.com/photo-1595950653106-6c9ebd614d3a?auto=format&fit=crop&w=800&q=80',
              publicId: 'feat_shoes',
              alt: 'Running Shoes Front View',
              sortOrder: 1,
            },
          ],
        },
      ],
      sizes: ['7', '8', '9', '10'],
      costPrice: 450000,
      sellingPrice: 999900,
      mrp: 1399900,
      batchPrefix: 'YNR-FEAT-002',
    },
    {
      name: 'Wireless Headphones',
      slug: 'wireless-headphones',
      audience: audAccessories._id,
      category: catAccessories._id,
      brand: 'Younora Modern',
      description: 'High quality sound with premium comfort.',
      highlights: ['Active Noise Cancellation', '40-Hour Battery Life', 'Plush Memory Foam Earcups'],
      fabric: 'Aluminum & Vegan Leather',
      fit: 'Over-Ear Adjustable',
      pattern: 'Champagne Beige',
      occasion: 'Studio & Travel',
      careInstructions: 'Wipe with microfiber cloth.',
      hsnCode: '8518',
      status: PRODUCT_STATUS.ACTIVE,
      isDeleted: false,
      isFeatured: true,
      isNewArrival: false,
      isBestSeller: true,
      resellingEnabled: true,
      priceRange: { minSelling: 1299900, maxSelling: 1299900, minMrp: 1799900, maxMrp: 1799900 }, // ₹12,999 ($129.99)
      rating: { avg: 4.8, count: 120, breakdown: { 5: 105, 4: 12, 3: 3, 2: 0, 1: 0 } },
      colors: [
        {
          name: 'Champagne Gold',
          hex: '#E3DAC9',
          batchNo: 'YNR-FEAT-003',
          images: [
            {
              url: 'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?auto=format&fit=crop&w=800&q=80',
              publicId: 'feat_headphones',
              alt: 'Wireless Headphones Front View',
              sortOrder: 1,
            },
          ],
        },
      ],
      sizes: ['FS'],
      costPrice: 600000,
      sellingPrice: 1299900,
      mrp: 1799900,
      batchPrefix: 'YNR-FEAT-003',
    },
    {
      name: 'DSLR Camera',
      slug: 'dslr-camera',
      audience: audAccessories._id,
      category: catAccessories._id,
      brand: 'Younora Modern',
      description: 'Capture moments with perfect clarity.',
      highlights: ['Full Frame 32.5 MP Sensor', '4K 60fps Video', 'Classic Vintage Leather Finish'],
      fabric: 'Magnesium Alloy & Leatherette',
      fit: 'Compact Professional',
      pattern: 'Vintage Cream',
      occasion: 'Editorial Photography',
      careInstructions: 'Store in dry cabinet.',
      hsnCode: '9006',
      status: PRODUCT_STATUS.ACTIVE,
      isDeleted: false,
      isFeatured: true,
      isNewArrival: false,
      isBestSeller: false,
      resellingEnabled: true,
      priceRange: { minSelling: 6999900, maxSelling: 6999900, minMrp: 8999900, maxMrp: 8999900 }, // ₹69,999 ($699.99)
      rating: { avg: 4.9, count: 60, breakdown: { 5: 55, 4: 4, 3: 1, 2: 0, 1: 0 } },
      colors: [
        {
          name: 'Cream & Silver',
          hex: '#DFDBD4',
          batchNo: 'YNR-FEAT-004',
          images: [
            {
              url: 'https://images.unsplash.com/photo-1516035069371-29a1b244cc32?auto=format&fit=crop&w=800&q=80',
              publicId: 'feat_camera',
              alt: 'DSLR Camera Front View',
              sortOrder: 1,
            },
          ],
        },
      ],
      sizes: ['FS'],
      costPrice: 3500000,
      sellingPrice: 6999900,
      mrp: 8999900,
      batchPrefix: 'YNR-FEAT-004',
    },
    {
      name: 'Travel Backpack',
      slug: 'travel-backpack',
      audience: audAccessories._id,
      category: catAccessories._id,
      brand: 'Younora Modern',
      description: 'Spacious, durable and water resistant.',
      highlights: ['Waterproof CORDURA Fabric', 'Dedicated 16-inch Laptop Sleeve', 'Ergonomic Air-Mesh Straps'],
      fabric: 'Technical Cordura',
      fit: '28 Litre Capacity',
      pattern: 'Almond Beige',
      occasion: 'Travel & Commute',
      careInstructions: 'Wipe with damp cloth.',
      hsnCode: '4202',
      status: PRODUCT_STATUS.ACTIVE,
      isDeleted: false,
      isFeatured: true,
      isNewArrival: false,
      isBestSeller: false,
      resellingEnabled: true,
      priceRange: { minSelling: 599900, maxSelling: 599900, minMrp: 799900, maxMrp: 799900 }, // ₹5,999 ($59.99)
      rating: { avg: 4.5, count: 75, breakdown: { 5: 50, 4: 18, 3: 6, 2: 1, 1: 0 } },
      colors: [
        {
          name: 'Warm Almond',
          hex: '#EADBC8',
          batchNo: 'YNR-FEAT-005',
          images: [
            {
              url: 'https://images.unsplash.com/photo-1553062407-98eeb64c6a62?auto=format&fit=crop&w=800&q=80',
              publicId: 'feat_backpack',
              alt: 'Travel Backpack Front View',
              sortOrder: 1,
            },
          ],
        },
      ],
      sizes: ['FS'],
      costPrice: 280000,
      sellingPrice: 599900,
      mrp: 799900,
      batchPrefix: 'YNR-FEAT-005',
    },
  ];

  const createdProducts = [];
  const baseTimestamp = Date.now();

  for (let i = 0; i < productsData.length; i++) {
    const item = productsData[i];
    const { sizes, costPrice, sellingPrice, mrp, batchPrefix, ...pData } = item;

    // Sequence createdAt timestamps: index 0 (Linen Puff Sleeve Top) newest, index 9 oldest of new arrivals
    const createdAt = new Date(baseTimestamp - i * 15000);

    const productDoc = await Product.findOneAndUpdate(
      { slug: pData.slug },
      { ...pData, isDeleted: false, totalStock: sizes.length * 20 },
      { upsert: true, new: true }
    );

    // Explicitly set createdAt so sort({ createdAt: -1 }) produces exact order matching Luxora
    await Product.collection.updateOne({ _id: productDoc._id }, { $set: { createdAt } });

    createdProducts.push(productDoc);

    // Clean existing variants for this product
    await Variant.deleteMany({ product: productDoc._id });

    // Create Variants
    const variantsForProduct = [];
    for (const size of sizes) {
      const primaryColor = pData.colors[0];
      const sku = `SKU-${productDoc.slug.toUpperCase().slice(0, 10)}-${primaryColor.name.toUpperCase().slice(0, 3)}-${size}`;

      const vDoc = await Variant.create({
        product: productDoc._id,
        sku,
        color: { name: primaryColor.name, hex: primaryColor.hex },
        size,
        mrp,
        sellingPrice,
        costPrice,
        stock: 20,
        reservedStock: 0,
        isActive: true,
      });
      variantsForProduct.push(vDoc);
    }

    // Create Batch Allocation
    await Batch.findOneAndUpdate(
      { batchNo: batchPrefix },
      {
        batchNo: batchPrefix,
        product: productDoc._id,
        supplier: { name: 'Younora European Atelier Guild', ref: 'PO-2026-EU-01' },
        receivedOn: new Date(),
        status: BATCH_STATUS.ACTIVE,
        costPerUnit: costPrice,
        items: variantsForProduct.map((v) => ({
          variant: v._id,
          qtyReceived: 20,
          qtyAvailable: 20,
          qtyReserved: 0,
          qtySold: 0,
          qtyReturned: 0,
          qtyDamaged: 0,
          costPerUnit: costPrice,
        })),
      },
      { upsert: true, new: true }
    );

    // Create Verified Customer Reviews for each product
    await Review.findOneAndUpdate(
      { product: productDoc._id, customer: reviewer._id },
      {
        product: productDoc._id,
        customer: reviewer._id,
        rating: 5,
        fitFeedback: 'TRUE_TO_SIZE',
        comment:
          'I recently picked up some new clothes and I have to say, I am loving them! From the fit to the fabric, everything about these pieces is just perfect. They are comfortable, stylish, and exactly what I was looking for.',
        status: REVIEW_STATUS.VISIBLE,
        isVerifiedPurchase: true,
        upvotesCount: 24,
        images: [
          'https://images.unsplash.com/photo-1515886657613-9f3515b0c78f?auto=format&fit=crop&w=400&q=80',
          'https://images.unsplash.com/photo-1572804013309-59a88b7e92f1?auto=format&fit=crop&w=400&q=80',
        ],
      },
      { upsert: true, new: true }
    );

    await Review.findOneAndUpdate(
      { product: productDoc._id, customer: reviewer2._id },
      {
        product: productDoc._id,
        customer: reviewer2._id,
        rating: 5,
        fitFeedback: 'TRUE_TO_SIZE',
        comment:
          'Excellent product, I like it! The fit is spot-on, and the fabric feels amazing against my skin. Truly elevated fashion.',
        status: REVIEW_STATUS.VISIBLE,
        isVerifiedPurchase: true,
        upvotesCount: 18,
      },
      { upsert: true, new: true }
    );
  }

  // Seed Home Sections
  await HomeSection.findOneAndUpdate(
    { sortOrder: 1 },
    {
      title: 'Trending Modern Couture',
      subtitle: 'Curated by master stylists for the new season',
      type: 'PRODUCT_GRID',
      sortOrder: 1,
      products: createdProducts.slice(0, 10).map((p) => p._id),
      isActive: true,
    },
    { upsert: true, new: true }
  );

  // Seed Storefront Hero Banners
  await Banner.findOneAndUpdate(
    { title: 'Own Your Signature Style' },
    {
      title: 'Own Your Signature Style',
      subtitle: 'Timeless pieces. Modern silhouettes. Made for the way you live.',
      placement: 'HERO',
      position: 'HERO_MAIN',
      link: '/products',
      image: {
        desktop: {
          url: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=1200&q=80',
          publicId: 'banner_hero_main',
        },
      },
      priority: 1,
      isActive: true,
      startsAt: new Date(Date.now() - 7 * 86400000),
      endsAt: new Date(Date.now() + 60 * 86400000),
    },
    { upsert: true, new: true }
  );

  logger.info(`✅ Successfully seeded ${createdProducts.length} luxury products with clean studio imagery!`);
  return { count: createdProducts.length };
}

if (require.main === module) {
  mongoose
    .connect(env.MONGODB_URI)
    .then(async () => {
      await seedStorefrontCatalog();
      await mongoose.disconnect();
      console.log('Seeding script completed successfully.');
      process.exit(0);
    })
    .catch((err) => {
      console.error('Storefront seeding failed:', err);
      process.exit(1);
    });
}

module.exports = { seedStorefrontCatalog };
