/* eslint-disable no-console */
/**
 * Development-only Idempotent Reseller Workflow Seed & Cleanup Script
 *
 * Usage:
 *   npm run seed:reseller --workspace=@younora/backend
 *   npm run seed:reseller:clean --workspace=@younora/backend
 *
 * Safety:
 * - Strictly refuses to run outside NODE_ENV=development or NODE_ENV=test.
 * - Uses deterministic identifiers (@seed-reseller.younora.test, seed-rsl-*, SEED-RSL-*)
 *   so existing real data is never modified and cleanup only removes seeded records.
 * - Stubs external integrations (Razorpay, notifications) in-memory.
 */

const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const { env } = require('../config/env');
const {
  ROLES,
  ALL_PERMISSIONS,
  PRODUCT_STATUS,
  BATCH_STATUS,
  ORDER_STATUS,
  PAYMENT_METHOD,
  PAYMENT_STATUS,
  RESELLER_STATUS,
  WALLET_TRANSACTION_STATUS,
} = require('@younora/shared-constants');

// Models
const AdminUser = require('../modules/users/models/adminUser.model');
const Customer = require('../modules/users/models/customer.model');
const Audience = require('../modules/catalog/models/audience.model');
const Category = require('../modules/catalog/models/category.model');
const Product = require('../modules/catalog/models/product.model');
const Variant = require('../modules/catalog/models/variant.model');
const Batch = require('../modules/inventory/models/batch.model');
const StockMovement = require('../modules/inventory/models/stockMovement.model');
const ResellerShare = require('../modules/pricing/models/resellerShare.model');
const Order = require('../modules/orders/models/order.model');
const Payment = require('../modules/payments/models/payment.model');
const WalletTransaction = require('../modules/reselling/models/walletTransaction.model');
const PayoutRequest = require('../modules/reselling/models/payoutRequest.model');
const Settings = require('../modules/settings/models/settings.model');

// Services & Jobs
const checkoutService = require('../modules/checkout/checkout.service');
const resellerService = require('../modules/reselling/reseller.service');
const { releaseResellingHoldsHandler } = require('../modules/reselling/jobs/releaseHolds.job');
const razorpayService = require('../modules/payments/razorpay.service');
const eventBus = require('../core/events/eventBus');

const SEED_EMAILS = [
  'ananya.seed@seed-reseller.younora.test',
  'kabir.seed@seed-reseller.younora.test',
  'buyer1.seed@seed-reseller.younora.test',
  'buyer2.seed@seed-reseller.younora.test',
];
const SEED_ADMIN_EMAIL = 'seed.admin@seed-reseller.younora.test';
const SEED_PRODUCT_SLUGS = ['seed-rsl-silk-saree', 'seed-rsl-bridal-lehenga'];
const SEED_SKUS = ['SEED-RSL-SAREE-M', 'SEED-RSL-LEHENGA-M'];
const SEED_BATCH_NOS = ['SEED-RSL-B001', 'SEED-RSL-B002'];
const SEED_IDEMPOTENCY_KEYS = [
  'seed-rsl-order-1-prepaid',
  'seed-rsl-order-2-cod-full',
  'seed-rsl-order-3-cod-advance',
  'seed-rsl-order-4-delivered-hold',
  'seed-rsl-order-5-delivered-matured',
  'seed-rsl-order-6-rto-reversed',
  'seed-rsl-order-7-partial-return',
  'seed-rsl-order-8-reseller2-matured',
];

function assertSafeEnvironment() {
  const nodeEnv = process.env.NODE_ENV || env.NODE_ENV || 'development';
  if (nodeEnv !== 'development' && nodeEnv !== 'test') {
    throw new Error(
      `Refusing to run reseller seed in NODE_ENV='${nodeEnv}'. Only 'development' or 'test' is allowed.`
    );
  }
}

function stubExternalIntegrations() {
  let rzpCounter = 1;
  razorpayService.createOrder = async ({ orderNo, amount }) => ({
    id: `order_seed_rzp_${rzpCounter++}_${orderNo}`,
    amount,
    currency: 'INR',
    status: 'created',
  });
  razorpayService.verifyPaymentSignature = () => true;

  // Prevent async email/SMS notification listeners from firing on dummy accounts
  eventBus.publish = () => {};
}

async function cleanupSeedData() {
  assertSafeEnvironment();

  const seededCustomers = await Customer.find({ email: { $in: SEED_EMAILS } }).select('_id').lean();
  const customerIds = seededCustomers.map((c) => c._id);

  const seededOrders = await Order.find({
    $or: [
      { idempotencyKey: { $in: SEED_IDEMPOTENCY_KEYS } },
      ...(customerIds.length > 0 ? [{ customer: { $in: customerIds } }] : []),
      ...(customerIds.length > 0 ? [{ 'reselling.reseller': { $in: customerIds } }] : []),
    ],
  })
    .select('_id')
    .lean();
  const orderIds = seededOrders.map((o) => o._id);

  const seededProducts = await Product.find({ slug: { $in: SEED_PRODUCT_SLUGS } }).select('_id').lean();
  const productIds = seededProducts.map((p) => p._id);

  const seededVariants = await Variant.find({ sku: { $in: SEED_SKUS } }).select('_id').lean();
  const variantIds = seededVariants.map((v) => v._id);

  const seededBatches = await Batch.find({ batchNo: { $in: SEED_BATCH_NOS } }).select('_id').lean();
  const batchIds = seededBatches.map((b) => b._id);

  const txFilter = {
    $or: [
      ...(customerIds.length > 0 ? [{ reseller: { $in: customerIds } }] : []),
      ...(orderIds.length > 0 ? [{ order: { $in: orderIds } }] : []),
    ],
  };

  if (customerIds.length > 0 || orderIds.length > 0) {
    await WalletTransaction.deleteMany(txFilter);
    await PayoutRequest.deleteMany(
      customerIds.length > 0 ? { reseller: { $in: customerIds } } : { _id: null }
    );
  }

  if (orderIds.length > 0) {
    await Payment.deleteMany({ order: { $in: orderIds } });
    await Order.deleteMany({ _id: { $in: orderIds } });
  }

  if (customerIds.length > 0 || productIds.length > 0) {
    await ResellerShare.deleteMany({
      $or: [
        ...(customerIds.length > 0 ? [{ reseller: { $in: customerIds } }] : []),
        ...(productIds.length > 0 ? [{ product: { $in: productIds } }] : []),
      ],
    });
  }

  if (variantIds.length > 0 || batchIds.length > 0) {
    await StockMovement.deleteMany({
      $or: [
        ...(variantIds.length > 0 ? [{ variant: { $in: variantIds } }] : []),
        ...(batchIds.length > 0 ? [{ batch: { $in: batchIds } }] : []),
      ],
    });
  }

  await Batch.deleteMany({ batchNo: { $in: SEED_BATCH_NOS } });
  await Variant.deleteMany({ sku: { $in: SEED_SKUS } });
  await Product.deleteMany({ slug: { $in: SEED_PRODUCT_SLUGS } });
  await Customer.deleteMany({ email: { $in: SEED_EMAILS } });
  await AdminUser.deleteMany({ email: SEED_ADMIN_EMAIL });

  return {
    removedCustomers: customerIds.length,
    removedOrders: orderIds.length,
    removedProducts: productIds.length,
  };
}

async function markOnlineOrderPaid(orderDoc) {
  orderDoc.payment.status = PAYMENT_STATUS.PAID;
  orderDoc.payment.paidAt = new Date();
  orderDoc.paidAmount = orderDoc.pricing.payableNow || orderDoc.pricing.grandTotal;
  orderDoc.dueAmount = 0;
  orderDoc.status = ORDER_STATUS.CONFIRMED;
  await orderDoc.save();

  await Payment.updateMany(
    { order: orderDoc._id },
    { $set: { status: 'CAPTURED', razorpayPaymentId: `pay_seed_${orderDoc.orderNo}` } }
  );
}

async function runResellerWorkflowSeed() {
  assertSafeEnvironment();
  stubExternalIntegrations();

  // Clean prior seed records first for strict idempotency
  await cleanupSeedData();

  // Ensure reselling is enabled in Settings; temporarily enable COD if disabled during seed and restore afterwards
  const settings = await Settings.getSettings();
  const originalCodEnabled = settings.payments?.codEnabled;
  const originalCodAdvanceRequired = settings.payments?.codAdvanceRequired;
  const shouldRestoreCod = originalCodEnabled === false || originalCodAdvanceRequired === false;

  if (!settings.features?.reseller || !settings.reselling?.enabled || shouldRestoreCod) {
    await Settings.updateOne(
      { _id: settings._id },
      {
        $set: {
          'features.reseller': true,
          'reselling.enabled': true,
          'payments.codEnabled': true,
          'payments.codAdvanceRequired': true,
        },
      }
    );
  }

  try {

  const passwordHash = await bcrypt.hash('SeedPass@123', 10);

  // 1. Seed Admin Actor for payout settlement / margin reversal
  const seedAdmin = await AdminUser.create({
    name: 'Seed Settlement Admin',
    email: SEED_ADMIN_EMAIL,
    passwordHash,
    role: ROLES.SUPER_ADMIN,
    permissions: ALL_PERMISSIONS,
    isActive: true,
  });

  // 2. Seed 2 Approved Resellers (No KYC required) + 2 Buyers
  const [reseller1, reseller2, buyer1, buyer2] = await Promise.all([
    Customer.create({
      name: 'Ananya Verma',
      email: 'ananya.seed@seed-reseller.younora.test',
      phone: '9800000101',
      passwordHash,
      emailVerified: true,
      phoneVerified: true,
      resellerStatus: RESELLER_STATUS.NONE,
    }),
    Customer.create({
      name: 'Kabir Malhotra',
      email: 'kabir.seed@seed-reseller.younora.test',
      phone: '9800000102',
      passwordHash,
      emailVerified: true,
      phoneVerified: true,
      resellerStatus: RESELLER_STATUS.NONE,
    }),
    Customer.create({
      name: 'Meera Nair',
      email: 'buyer1.seed@seed-reseller.younora.test',
      phone: '9800000201',
      passwordHash,
      emailVerified: true,
      phoneVerified: true,
    }),
    Customer.create({
      name: 'Rohan Kapoor',
      email: 'buyer2.seed@seed-reseller.younora.test',
      phone: '9800000202',
      passwordHash,
      emailVerified: true,
      phoneVerified: true,
    }),
  ]);

  // Activate resellers & configure Bank / UPI payout details via service
  await resellerService.activateReseller(reseller1._id, { senderName: 'Ananya Silk Atelier' });
  await resellerService.updateResellerProfile(reseller1._id, {
    businessName: 'Ananya Silk Atelier',
    senderName: 'Ananya Silk Atelier',
    payoutDetails: {
      accountHolderName: 'Ananya Verma',
      accountNumber: '123456789012',
      ifsc: 'HDFC0001234',
      bankName: 'HDFC Bank',
      upiId: 'ananya.seed@okhdfcbank',
    },
  });

  await resellerService.activateReseller(reseller2._id, { senderName: 'Kabir Couture House' });
  await resellerService.updateResellerProfile(reseller2._id, {
    businessName: 'Kabir Couture House',
    senderName: 'Kabir Couture House',
    payoutDetails: {
      upiId: 'kabir.seed@okicici',
    },
  });

  const [freshReseller1, freshReseller2] = await Promise.all([
    Customer.findById(reseller1._id),
    Customer.findById(reseller2._id),
  ]);

  // 3. Seed Taxonomy, 2 Products, Variants & FIFO Batches
  const audience = await Audience.findOneAndUpdate(
    { slug: 'women' },
    { name: 'Women', slug: 'women', sortOrder: 1, isActive: true },
    { upsert: true, new: true }
  );

  const category = await Category.findOneAndUpdate(
    { slug: 'seed-reseller-couture' },
    {
      audience: audience._id,
      name: 'Seed Reseller Couture',
      slug: 'seed-reseller-couture',
      sortOrder: 99,
      isActive: true,
    },
    { upsert: true, new: true }
  );

  const prod1 = await Product.create({
    name: 'Seed Banarasi Silk Saree',
    slug: 'seed-rsl-silk-saree',
    skuPrefix: 'SRSS',
    audience: audience._id,
    category: category._id,
    description: 'Development seed saree for reselling workflow testing.',
    status: PRODUCT_STATUS.ACTIVE,
    hsnCode: '5007',
    gstPercent: 12,
    resellingEnabled: true,
    colors: [
      {
        name: 'Crimson Gold',
        hex: '#9B111E',
        images: [
          {
            url: 'https://images.unsplash.com/photo-1610030469983-98e550d6193c?auto=format&fit=crop&w=1200',
            publicId: 'seed_rsl_crimson_1',
          },
        ],
      },
    ],
  });

  const prod2 = await Product.create({
    name: 'Seed Royal Zari Lehenga',
    slug: 'seed-rsl-bridal-lehenga',
    skuPrefix: 'SRZL',
    audience: audience._id,
    category: category._id,
    description: 'Development seed lehenga for reselling workflow testing.',
    status: PRODUCT_STATUS.ACTIVE,
    hsnCode: '6204',
    gstPercent: 12,
    resellingEnabled: true,
    colors: [
      {
        name: 'Emerald Zari',
        hex: '#046A38',
        images: [
          {
            url: 'https://images.unsplash.com/photo-1583391733956-3750e0ff4e8b?auto=format&fit=crop&w=1200',
            publicId: 'seed_rsl_emerald_1',
          },
        ],
      },
    ],
  });

  const variant1 = await Variant.create({
    product: prod1._id,
    sku: 'SEED-RSL-SAREE-M',
    color: { name: 'Crimson Gold', hex: '#9B111E' },
    size: 'M',
    costPrice: 180000,
    mrp: 499900, // ₹4,999
    sellingPrice: 299900, // ₹2,999 wholesale
    stock: 50,
    isActive: true,
  });

  const variant2 = await Variant.create({
    product: prod2._id,
    sku: 'SEED-RSL-LEHENGA-M',
    color: { name: 'Emerald Zari', hex: '#046A38' },
    size: 'M',
    costPrice: 350000,
    mrp: 899900, // ₹8,999
    sellingPrice: 599900, // ₹5,999 wholesale
    stock: 50,
    isActive: true,
  });

  await Promise.all([
    Batch.create({
      batchNo: 'SEED-RSL-B001',
      product: prod1._id,
      supplierName: 'Seed Master Weavers',
      items: [
        {
          variant: variant1._id,
          qtyReceived: 50,
          qtyAvailable: 50,
          costPerUnit: 180000,
        },
      ],
      status: BATCH_STATUS.ACTIVE,
      receivedAt: new Date(),
    }),
    Batch.create({
      batchNo: 'SEED-RSL-B002',
      product: prod2._id,
      supplierName: 'Seed Master Weavers',
      items: [
        {
          variant: variant2._id,
          qtyReceived: 50,
          qtyAvailable: 50,
          costPerUnit: 350000,
        },
      ],
      status: BATCH_STATUS.ACTIVE,
      receivedAt: new Date(),
    }),
  ]);

  // 4. Create Reseller Share Links
  await resellerService.createShareLink(freshReseller1._id, {
    productId: prod1._id,
    marginPerUnit: 100000, // ₹1,000
  });
  await resellerService.createShareLink(freshReseller2._id, {
    productId: prod2._id,
    marginPerUnit: 150000, // ₹1,500
  });

  const baseAddress = {
    name: buyer1.name,
    phone: buyer1.phone,
    line1: '18 Park Street',
    city: 'Kolkata',
    state: 'West Bengal',
    stateCode: '19',
    pincode: '700016',
  };

  // Helper to place a reseller order via real checkoutService
  const placeSeedOrder = async (resellerCust, { idempotencyKey, variant, qty = 1, finalPrice, paymentMethod, codAdvancePercent, address }) => {
    const res = await checkoutService.placeOrder({
      customer: resellerCust,
      body: {
        idempotencyKey,
        items: [{ variantId: variant._id.toString(), qty }],
        shippingAddress: address || baseAddress,
        paymentMethod,
        ...(codAdvancePercent !== undefined ? { codAdvancePercent } : {}),
        reseller: { enabled: true, finalPrice },
      },
    });
    return Order.findById(res.order._id);
  };

  // Scenario 1: Prepaid Online Reseller Order (In-Transit / EXPECTED: +₹1,000)
  const order1 = await placeSeedOrder(freshReseller1, {
    idempotencyKey: 'seed-rsl-order-1-prepaid',
    variant: variant1,
    finalPrice: 399900, // ₹2,999 wholesale + ₹1,000 margin
    paymentMethod: PAYMENT_METHOD.ONLINE,
  });
  await markOnlineOrderPaid(order1);

  // Scenario 2: Full COD Reseller Order (In-Transit / EXPECTED: +₹1,000)
  await Settings.updateOne({ _id: settings._id }, { $set: { 'payments.codAdvanceRequired': false } });
  await placeSeedOrder(freshReseller1, {
    idempotencyKey: 'seed-rsl-order-2-cod-full',
    variant: variant1,
    finalPrice: 399900,
    paymentMethod: PAYMENT_METHOD.COD,
    address: { ...baseAddress, name: buyer2.name, phone: buyer2.phone },
  });

  // Scenario 3: Partial Online Advance + Remaining COD Reseller Order (In-Transit / EXPECTED: +₹1,500)
  await Settings.updateOne({ _id: settings._id }, { $set: { 'payments.codAdvanceRequired': true } });
  const order3 = await placeSeedOrder(freshReseller1, {
    idempotencyKey: 'seed-rsl-order-3-cod-advance',
    variant: variant2,
    finalPrice: 749900, // ₹5,999 wholesale + ₹1,500 margin
    paymentMethod: PAYMENT_METHOD.COD,
    codAdvancePercent: 20,
  });
  order3.payment.status = PAYMENT_STATUS.PARTIALLY_PAID;
  order3.paidAmount = order3.pricing.payableNow;
  order3.dueAmount = order3.pricing.codCollectAmount;
  order3.status = ORDER_STATUS.CONFIRMED;
  await order3.save();

  // Scenario 4: Delivered Order in Return-Period Hold (PENDING: +₹1,000)
  const order4 = await placeSeedOrder(freshReseller1, {
    idempotencyKey: 'seed-rsl-order-4-delivered-hold',
    variant: variant1,
    finalPrice: 399900,
    paymentMethod: PAYMENT_METHOD.ONLINE,
  });
  await markOnlineOrderPaid(order4);
  order4.status = ORDER_STATUS.DELIVERED;
  order4.deliveredAt = new Date();
  await order4.save();
  await resellerService.recordOrderDeliveryEarnings(order4._id);

  // Scenario 5: Delivered Order with Expired Return Period (AVAILABLE: +₹2,500)
  const order5 = await placeSeedOrder(freshReseller1, {
    idempotencyKey: 'seed-rsl-order-5-delivered-matured',
    variant: variant2,
    finalPrice: 849900, // ₹5,999 wholesale + ₹2,500? Wait: 40% of 5999 = 2399.6 -> use 200000 (₹2,000) margin
    paymentMethod: PAYMENT_METHOD.ONLINE,
  }).catch(() => null);
  // Use ₹2,000 margin (799900) to stay within 40% cap (₹2,399)
  const maturedOrder = order5 || await placeSeedOrder(freshReseller1, {
    idempotencyKey: 'seed-rsl-order-5-delivered-matured',
    variant: variant2,
    finalPrice: 799900,
    paymentMethod: PAYMENT_METHOD.ONLINE,
  });
  await markOnlineOrderPaid(maturedOrder);
  maturedOrder.status = ORDER_STATUS.DELIVERED;
  maturedOrder.deliveredAt = new Date(Date.now() - 15 * 86400000);
  await maturedOrder.save();
  await resellerService.recordOrderDeliveryEarnings(maturedOrder._id);
  // Mature only order5's transaction via test-only availableOn date
  await WalletTransaction.updateOne(
    { order: maturedOrder._id },
    { $set: { availableOn: new Date(Date.now() - 86400000) } }
  );
  await releaseResellingHoldsHandler({ cutoff: new Date() });

  // Scenario 6: RTO / Cancelled Order with Reversed Margin (REVERSED: ₹1,000)
  await Settings.updateOne({ _id: settings._id }, { $set: { 'payments.codAdvanceRequired': false } });
  const order6 = await placeSeedOrder(freshReseller1, {
    idempotencyKey: 'seed-rsl-order-6-rto-reversed',
    variant: variant1,
    finalPrice: 399900,
    paymentMethod: PAYMENT_METHOD.COD,
  });
  order6.status = ORDER_STATUS.DELIVERED;
  await order6.save();
  await resellerService.recordOrderDeliveryEarnings(order6._id);
  order6.status = ORDER_STATUS.RTO;
  order6.reselling.marginStatus = 'CANCELLED';
  await order6.save();
  await WalletTransaction.updateMany(
    { order: order6._id, status: WALLET_TRANSACTION_STATUS.PENDING },
    { $set: { status: WALLET_TRANSACTION_STATUS.REVERSED, note: 'Reversed due to seed RTO' } }
  );

  // Scenario 7: Partial Return with Prorated Margin (qty 2 -> 1 returned -> +₹1,000 net available)
  const order7 = await placeSeedOrder(freshReseller1, {
    idempotencyKey: 'seed-rsl-order-7-partial-return',
    variant: variant1,
    qty: 2,
    finalPrice: 799800, // 2 x ₹2,999 = ₹5,998 wholesale + ₹2,000 margin
    paymentMethod: PAYMENT_METHOD.ONLINE,
  });
  await markOnlineOrderPaid(order7);
  order7.status = ORDER_STATUS.DELIVERED;
  order7.deliveredAt = new Date(Date.now() - 15 * 86400000);
  await order7.save();
  await resellerService.recordOrderDeliveryEarnings(order7._id);
  await WalletTransaction.updateOne(
    { order: order7._id },
    { $set: { availableOn: new Date(Date.now() - 86400000) } }
  );
  await releaseResellingHoldsHandler({ cutoff: new Date() });
  await resellerService.reverseMargin(
    order7,
    [{ variantId: variant1._id, qty: 1 }],
    'SEED-RET-001',
    seedAdmin
  );

  // Scenario 8: Reseller 1 Payout Request Awaiting Admin Settlement (₹1,000 reserved)
  const pendingPayout = await resellerService.requestPayout(freshReseller1._id, {
    amount: 100000,
    payoutMethod: 'BANK',
    notes: 'Seed payout awaiting CRM settlement',
  });

  // Scenario 9: Reseller 2 Matured Earning (₹1,500) + Paid Payout (₹1,000)
  const order8 = await placeSeedOrder(freshReseller2, {
    idempotencyKey: 'seed-rsl-order-8-reseller2-matured',
    variant: variant2,
    finalPrice: 749900, // ₹5,999 wholesale + ₹1,500 margin
    paymentMethod: PAYMENT_METHOD.ONLINE,
  });
  await markOnlineOrderPaid(order8);
  order8.status = ORDER_STATUS.DELIVERED;
  order8.deliveredAt = new Date(Date.now() - 15 * 86400000);
  await order8.save();
  await resellerService.recordOrderDeliveryEarnings(order8._id);
  await WalletTransaction.updateOne(
    { order: order8._id },
    { $set: { availableOn: new Date(Date.now() - 86400000) } }
  );
  await releaseResellingHoldsHandler({ cutoff: new Date() });

  const paidPayoutReq = await resellerService.requestPayout(freshReseller2._id, {
    amount: 100000,
    payoutMethod: 'UPI',
    notes: 'Seed payout to be settled',
  });
  await resellerService.markPayoutPaid(seedAdmin._id, paidPayoutReq._id, {
    utr: 'SEED-UTR-20261127-01',
    paymentMode: 'UPI',
    adminNote: 'Settled via seed verification script',
  });

  // Fetch final authoritative balances via services
  const [r1Wallet, r2Wallet, r1Orders, crmHub, r1Detail] = await Promise.all([
    resellerService.getWalletBalances(freshReseller1._id),
    resellerService.getWalletBalances(freshReseller2._id),
    resellerService.getResellerOrders(freshReseller1._id, { limit: 20 }),
    resellerService.listResellers({ search: 'seed-reseller.younora.test' }),
    resellerService.getResellerDetails(freshReseller1._id, true),
  ]);

    return {
      resellers: {
        reseller1: { email: freshReseller1.email, code: freshReseller1.resellerCode, wallet: r1Wallet, orderCount: r1Orders.orders.length, ledgerCount: r1Detail.ledger.length },
        reseller2: { email: freshReseller2.email, code: freshReseller2.resellerCode, wallet: r2Wallet },
      },
      pendingPayoutNo: pendingPayout.payoutNo,
      paidPayoutNo: paidPayoutReq.payoutNo,
      crmHubStats: crmHub.meta.stats,
    };
  } finally {
    if (shouldRestoreCod) {
      await Settings.updateOne(
        { _id: settings._id },
        {
          $set: {
            'payments.codEnabled': originalCodEnabled,
            'payments.codAdvanceRequired': originalCodAdvanceRequired,
          },
        }
      );
    }
  }
}

if (require.main === module) {
  const isCleanup = process.argv.includes('--cleanup');
  mongoose
    .connect(env.MONGODB_URI)
    .then(async () => {
      if (isCleanup) {
        const result = await cleanupSeedData();
        console.log('Reseller seed cleanup completed:', JSON.stringify(result, null, 2));
      } else {
        const summary = await runResellerWorkflowSeed();
        console.log('Reseller workflow seed completed:\n', JSON.stringify(summary, null, 2));
      }
      await mongoose.disconnect();
      process.exit(0);
    })
    .catch(async (err) => {
      console.error('Reseller workflow seed failed:', err);
      await mongoose.disconnect().catch(() => {});
      process.exit(1);
    });
}

module.exports = {
  runResellerWorkflowSeed,
  cleanupSeedData,
};
