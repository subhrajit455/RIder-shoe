/* eslint-disable no-console */
/**
 * Comprehensive Staging & Demo Dataset Seed Script (Phase B13)
 *
 * Populates a complete luxury e-commerce ecosystem:
 * - Admin Staff & Role Permissions
 * - Taxonomy & Attributes
 * - Products, Variants Matrix & FIFO Inventory Batches
 * - System Settings (Store, GST, Shipping, Reseller)
 * - CMS Banners, Pages & Home Sections
 * - Customer Accounts & Verified Resellers
 * - Active Coupons
 * - Sample Placed Orders with Invoices & Reviews
 */

const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const { env } = require('../config/env');
const logger = require('../core/logger');

// Models
const AdminUser = require('../modules/users/models/adminUser.model');
const Customer = require('../modules/users/models/customer.model');
const Audience = require('../modules/catalog/models/audience.model');
const Category = require('../modules/catalog/models/category.model');
const Subcategory = require('../modules/catalog/models/subcategory.model');
const Product = require('../modules/catalog/models/product.model');
const Variant = require('../modules/catalog/models/variant.model');
const Batch = require('../modules/inventory/models/batch.model');
const Banner = require('../modules/cms/models/banner.model');
const CmsPage = require('../modules/cms/models/cmsPage.model');
const HomeSection = require('../modules/cms/models/homeSection.model');
const Coupon = require('../modules/pricing/models/coupon.model');
const ResellerShare = require('../modules/pricing/models/resellerShare.model');
const WalletTransaction = require('../modules/reselling/models/walletTransaction.model');
const Order = require('../modules/orders/models/order.model');
const Invoice = require('../modules/orders/models/invoice.model');
const Review = require('../modules/reviews/models/review.model');

// Constants
const {
  ROLES,
  PERMISSIONS,
  ALL_PERMISSIONS,
  PRODUCT_STATUS,
  BATCH_STATUS,
  COUPON_TYPE,
  RESELLER_STATUS,
  WALLET_TRANSACTION_TYPE,
  WALLET_TRANSACTION_STATUS,
  ORDER_STATUS,
  PAYMENT_METHOD,
  PAYMENT_STATUS,
  ORDER_ITEM_STATUS,
  INVOICE_TYPE,
  REVIEW_STATUS,
} = require('@younora/shared-constants');

async function runDemoSeed() {
  logger.info('Starting Younora Luxury Fashion Demo Dataset Seed...');
  const defaultPasswordHash = await bcrypt.hash('DemoPass@123', 10);

  // 1. Staff Users
  logger.info('Seeding staff users...');
  const adminPasswordHash = await bcrypt.hash(env.SUPER_ADMIN_PASSWORD || 'SuperAdmin@123456', 10);

  await AdminUser.findOneAndUpdate(
    { email: 'admin@younora.com' },
    {
      name: 'Super Admin',
      email: 'admin@younora.com',
      passwordHash: adminPasswordHash,
      role: ROLES.SUPER_ADMIN,
      permissions: ALL_PERMISSIONS,
      isActive: true,
    },
    { upsert: true, new: true }
  );

  await AdminUser.findOneAndUpdate(
    { email: 'ops@younora.com' },
    {
      name: 'Operations Manager',
      email: 'ops@younora.com',
      passwordHash: defaultPasswordHash,
      role: ROLES.STAFF,
      permissions: [
        PERMISSIONS.INVENTORY_READ,
        PERMISSIONS.INVENTORY_WRITE,
        PERMISSIONS.INVENTORY_MANAGE,
        PERMISSIONS.INVENTORY_VIEW_COST,
        PERMISSIONS.ORDERS_READ,
        PERMISSIONS.ORDERS_MANAGE,
        PERMISSIONS.SHIPMENTS_MANAGE,
        PERMISSIONS.REPORTS_READ,
      ],
      isActive: true,
    },
    { upsert: true, new: true }
  );

  // 2. Customers & Reseller
  logger.info('Seeding customers and resellers...');
  const customer1 = await Customer.findOneAndUpdate(
    { phone: '9876543210' },
    {
      name: 'Priya Sharma',
      email: 'priya.sharma@example.com',
      phone: '9876543210',
      passwordHash: defaultPasswordHash,
      isVerified: true,
      resellerStatus: RESELLER_STATUS.APPROVED,
      businessName: 'Priya Ethnic Boutiques',
      payoutDetails: { mode: 'UPI', upiId: 'priya@okhdfcbank' },
    },
    { upsert: true, new: true }
  );

  const customer2 = await Customer.findOneAndUpdate(
    { phone: '9123456789' },
    {
      name: 'Vikram Mehta',
      email: 'vikram.mehta@example.com',
      phone: '9123456789',
      passwordHash: defaultPasswordHash,
      isVerified: true,
      resellerStatus: RESELLER_STATUS.NONE,
    },
    { upsert: true, new: true }
  );

  // 3. Taxonomy
  logger.info('Seeding catalog taxonomy...');
  const audienceWomen = await Audience.findOneAndUpdate(
    { slug: 'women' },
    { name: 'Women', slug: 'women', sortOrder: 1, isActive: true },
    { upsert: true, new: true }
  );

  const audienceMen = await Audience.findOneAndUpdate(
    { slug: 'men' },
    { name: 'Men', slug: 'men', sortOrder: 2, isActive: true },
    { upsert: true, new: true }
  );

  const catAnarkali = await Category.findOneAndUpdate(
    { slug: 'anarkalis-and-suits' },
    {
      audience: audienceWomen._id,
      name: 'Anarkalis & Suits',
      slug: 'anarkalis-and-suits',
      sortOrder: 1,
      isActive: true,
    },
    { upsert: true, new: true }
  );

  const catSherwani = await Category.findOneAndUpdate(
    { slug: 'sherwanis-and-kurtas' },
    {
      audience: audienceMen._id,
      name: 'Sherwanis & Kurtas',
      slug: 'sherwanis-and-kurtas',
      sortOrder: 1,
      isActive: true,
    },
    { upsert: true, new: true }
  );

  const subcatEmbroidered = await Subcategory.findOneAndUpdate(
    { slug: 'festive-embroidered-anarkalis' },
    {
      category: catAnarkali._id,
      name: 'Festive Embroidered Anarkalis',
      slug: 'festive-embroidered-anarkalis',
      sortOrder: 1,
      isActive: true,
    },
    { upsert: true, new: true }
  );

  const _subcatHeritageSherwani = await Subcategory.findOneAndUpdate(
    { slug: 'royal-heritage-sherwanis' },
    {
      category: catSherwani._id,
      name: 'Royal Heritage Sherwanis',
      slug: 'royal-heritage-sherwanis',
      sortOrder: 1,
      isActive: true,
    },
    { upsert: true, new: true }
  );

  // 4. Products & Variants Matrix
  logger.info('Seeding luxury products and variants...');
  const product1 = await Product.findOneAndUpdate(
    { slug: 'royal-chanderi-silk-anarkali' },
    {
      name: 'Royal Chanderi Silk Anarkali',
      slug: 'royal-chanderi-silk-anarkali',
      skuPrefix: 'RCSA',
      audience: audienceWomen._id,
      category: catAnarkali._id,
      subcategory: subcatEmbroidered._id,
      description: 'Handcrafted pure Chanderi silk anarkali set with intricate zari and gota patti embellishments.',
      status: PRODUCT_STATUS.ACTIVE,
      hsnCode: '6204',
      gstRate: 12,
      resellingEnabled: true,
      maxMarginPercent: 30,
      colors: [
        {
          name: 'Emerald Green',
          hex: '#046A38',
          images: [
            { url: 'https://images.unsplash.com/photo-1610030469983-98e550d6193c?auto=format&fit=crop&w=1200', publicId: 'img_emerald_1' },
          ],
        },
        {
          name: 'Ruby Crimson',
          hex: '#9B111E',
          images: [
            { url: 'https://images.unsplash.com/photo-1583391733956-3750e0ff4e8b?auto=format&fit=crop&w=1200', publicId: 'img_crimson_1' },
          ],
        },
      ],
      totalStock: 30,
    },
    { upsert: true, new: true }
  );

  // Create variants for Product 1 (Sizes S, M, L)
  const sizes = ['S', 'M', 'L'];
  const createdVariants = [];

  for (const size of sizes) {
    const v = await Variant.findOneAndUpdate(
      { sku: `RCSA-EMERALD-${size}` },
      {
        product: product1._id,
        sku: `RCSA-EMERALD-${size}`,
        color: { name: 'Emerald Green', hex: '#046A38' },
        size,
        costPrice: 450000, // ₹4,500
        mrp: 1499900,      // ₹14,999
        sellingPrice: 999900, // ₹9,999
        stock: 10,
        isActive: true,
      },
      { upsert: true, new: true }
    );
    createdVariants.push(v);
  }

  // 5. FIFO Batch Allocation
  logger.info('Seeding inventory batches...');
  const batch1 = await Batch.findOneAndUpdate(
    { batchNo: 'YNR-2611-WMN-0001' },
    {
      batchNo: 'YNR-2611-WMN-0001',
      product: product1._id,
      supplier: { name: 'Jaipur Heritage Weavers', ref: 'PO-2026-JH-01' },
      receivedOn: new Date(),
      status: BATCH_STATUS.ACTIVE,
      costPerUnit: 450000,
      items: createdVariants.map((v) => ({
        variant: v._id,
        qtyReceived: 10,
        qtyAvailable: 10,
        qtyReserved: 0,
        qtySold: 0,
        qtyReturned: 0,
        qtyDamaged: 0,
        costPerUnit: 450000,
      })),
    },
    { upsert: true, new: true }
  );

  // 6. Reseller Share Link & Initial Commission
  logger.info('Seeding reseller shares and wallet transaction...');
  await ResellerShare.findOneAndUpdate(
    { token: 'PRIYA-ROYAL-SILK' },
    {
      reseller: customer1._id,
      product: product1._id,
      token: 'PRIYA-ROYAL-SILK',
      marginPerUnit: 150000, // ₹1,500 markup
      isActive: true,
      clicks: 42,
      ordersCount: 3,
    },
    { upsert: true, new: true }
  );

  await WalletTransaction.findOneAndUpdate(
    { note: 'Demo initial seed available commission' },
    {
      reseller: customer1._id,
      type: WALLET_TRANSACTION_TYPE.EARNING,
      amount: 450000, // ₹4,500
      status: WALLET_TRANSACTION_STATUS.AVAILABLE,
      availableOn: new Date(),
      note: 'Demo initial seed available commission',
    },
    { upsert: true, new: true }
  );

  // 7. Coupons
  logger.info('Seeding promotional coupons...');
  await Coupon.findOneAndUpdate(
    { code: 'FESTIVE10' },
    {
      code: 'FESTIVE10',
      description: 'Flat 10% off on luxury festive collections',
      type: COUPON_TYPE.PERCENT,
      value: 10,
      maxDiscount: 200000, // ₹2,000 max discount
      minCartValue: 500000, // ₹5,000 min cart
      isActive: true,
      startsAt: new Date(Date.now() - 7 * 86400000),
      expiresAt: new Date(Date.now() + 60 * 86400000),
    },
    { upsert: true, new: true }
  );

  // 8. CMS Banners, Pages & Sections
  logger.info('Seeding CMS content...');
  await Banner.findOneAndUpdate(
    { title: 'The Royal Diwali Collection' },
    {
      title: 'The Royal Diwali Collection',
      subtitle: 'Handcrafted Heritage Silk Anarkalis and Sherwanis',
      placement: 'HERO',
      link: '/category/anarkalis-and-suits',
      imageUrl: 'https://images.unsplash.com/photo-1583391733956-3750e0ff4e8b?auto=format&fit=crop&w=1920',
      priority: 10,
      isActive: true,
      startsAt: new Date(Date.now() - 7 * 86400000),
      endsAt: new Date(Date.now() + 60 * 86400000),
    },
    { upsert: true, new: true }
  );

  await CmsPage.findOneAndUpdate(
    { slug: 'about-us' },
    {
      title: 'About Younora Luxury Heritage',
      slug: 'about-us',
      content: '<h1>Younora</h1><p>Crafting timeless Indian ethnic couture with master artisans across Jaipur, Varanasi, and Chanderi.</p>',
      isPublished: true,
    },
    { upsert: true, new: true }
  );

  await HomeSection.findOneAndUpdate(
    { sortOrder: 1 },
    {
      type: 'HERO_CAROUSEL',
      title: 'Trending Festive Couture',
      subtitle: 'Curated by master stylists',
      sortOrder: 1,
      isActive: true,
    },
    { upsert: true, new: true }
  );

  // 9. Sample Order & Review
  logger.info('Seeding sample confirmed order and customer review...');
  const sampleOrder = await Order.findOneAndUpdate(
    { orderNo: 'YNR-2611-00001' },
    {
      orderNo: 'YNR-2611-00001',
      customer: customer2._id,
      status: ORDER_STATUS.DELIVERED,
      payment: {
        method: PAYMENT_METHOD.RAZORPAY,
        status: PAYMENT_STATUS.PAID,
        razorpayPaymentId: 'pay_demo_seeded_001',
      },
      pricing: {
        itemsTotal: 999900,
        discount: 0,
        shippingFee: 0,
        codFee: 0,
        taxableAmount: 892768,
        gstTotal: { cgst: 53566, sgst: 53566, igst: 0, total: 107132 },
        grandTotal: 999900,
      },
      shippingAddress: {
        name: 'Vikram Mehta',
        phone: '9123456789',
        line1: '42 Marine Drive',
        city: 'Mumbai',
        state: 'Maharashtra',
        stateCode: '27',
        pincode: '400020',
      },
      items: [
        {
          product: product1._id,
          variant: createdVariants[1]._id,
          name: 'Royal Chanderi Silk Anarkali - Emerald Green / M',
          sku: createdVariants[1].sku,
          color: { name: 'Emerald Green', hex: '#046A38' },
          size: 'M',
          batchNo: batch1.batchNo,
          batch: batch1._id,
          mrp: 1499900,
          baseSellingPrice: 999900,
          sellingPrice: 999900,
          qty: 1,
          discount: 0,
          taxableValue: 892768,
          gstAmount: 107132,
          lineTotal: 999900,
          itemStatus: ORDER_ITEM_STATUS.ACTIVE,
        },
      ],
    },
    { upsert: true, new: true }
  );

  await Invoice.findOneAndUpdate(
    { number: 'INV/2627/00001' },
    {
      order: sampleOrder._id,
      orderNo: sampleOrder.orderNo,
      type: INVOICE_TYPE.INTERNAL,
      number: 'INV/2627/00001',
      financialYear: '2026-2027',
      issuedTo: {
        name: 'Vikram Mehta',
        phone: '9123456789',
        line1: '42 Marine Drive',
        city: 'Mumbai',
        state: 'Maharashtra',
        stateCode: '27',
        pincode: '400020',
      },
      totals: {
        taxableAmount: 892768,
        cgst: 53566,
        sgst: 53566,
        igst: 0,
        totalGst: 107132,
        grandTotal: 999900,
      },
    },
    { upsert: true, new: true }
  );

  await Review.findOneAndUpdate(
    { comment: 'Stunning craftsmanship and pure silk feel. Perfectly true to size.' },
    {
      customer: customer2._id,
      product: product1._id,
      order: sampleOrder._id,
      rating: 5,
      fitFeedback: 'TRUE_TO_SIZE',
      comment: 'Stunning craftsmanship and pure silk feel. Perfectly true to size.',
      status: REVIEW_STATUS.VISIBLE,
      isVerifiedPurchase: true,
      upvotesCount: 8,
    },
    { upsert: true, new: true }
  );

  logger.info('Demo dataset seeding successfully completed.');
  return { success: true };
}

if (require.main === module) {
  mongoose
    .connect(env.MONGODB_URI)
    .then(async () => {
      await runDemoSeed();
      await mongoose.disconnect();
      process.exit(0);
    })
    .catch((err) => {
      console.error('Demo seed failed:', err);
      process.exit(1);
    });
}

module.exports = { runDemoSeed };
