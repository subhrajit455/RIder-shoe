const request = require('supertest');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');

const app = require('../../src/app');
const { env } = require('../../src/config/env');
const { startTestDb, stopTestDb, clearTestDb } = require('../helpers/testDb');
const Customer = require('../../src/modules/users/models/customer.model');
const Audience = require('../../src/modules/catalog/models/audience.model');
const Category = require('../../src/modules/catalog/models/category.model');
const Subcategory = require('../../src/modules/catalog/models/subcategory.model');
const Product = require('../../src/modules/catalog/models/product.model');
const Variant = require('../../src/modules/catalog/models/variant.model');
const Batch = require('../../src/modules/inventory/models/batch.model');
const Settings = require('../../src/modules/settings/models/settings.model');
const Order = require('../../src/modules/orders/models/order.model');
const Payment = require('../../src/modules/payments/models/payment.model');
const {
  TOKEN_AUDIENCE,
  PRODUCT_STATUS,
  BATCH_STATUS,
  RESELLER_STATUS,
  PAYMENT_METHOD,
  PAYMENT_STATUS,
} = require('@younora/shared-constants');

jest.setTimeout(60000);

describe('Phase R3: Meesho-Style Reseller Checkout & Order Integration', () => {
  let resellerCustomer;
  let resellerToken;
  let normalCustomer;
  let normalToken;
  let product;
  let variant;
  let _batch;

  beforeAll(async () => {
    await startTestDb();
  });

  afterAll(async () => {
    await stopTestDb();
  });

  beforeEach(async () => {
    await clearTestDb();

    // Configure settings for reselling and prepaid discount
    const settings = await Settings.getSettings();
    settings.reselling.enabled = true;
    settings.reselling.invoiceMode = 'FINAL_PRICE';
    settings.reselling.dailyOrderCap = 5;
    settings.reselling.holdDays = 10;
    settings.reselling.minPayout = 50000;
    settings.reselling.defaultMaxMarginPercent = 40;
    settings.reselling.priceMayExceedMrp = false;
    settings.reselling.couponsAllowedOnResellerOrders = false;

    settings.payments.onlineEnabled = true;
    settings.payments.codEnabled = true;
    settings.payments.codMinOrder = 1000; // allow small orders for testing
    settings.payments.codFee = 0;
    settings.payments.prepaidDiscount = {
      enabled: true,
      percent: 10, // 10% prepaid discount
      maxPaise: 50000,
    };
    settings.shipping.flatFee = 0;
    settings.shipping.freeShippingAbove = 0;
    await settings.save();

    // Seed Reseller Customer (APPROVED)
    const passwordHash = await bcrypt.hash('Reseller@123', 10);
    resellerCustomer = await Customer.create({
      name: 'Ananya Reseller',
      email: 'ananya.reseller@example.com',
      passwordHash,
      phone: '9876500001',
      resellerStatus: RESELLER_STATUS.APPROVED,
      resellerCode: 'RSL-SEED-0001',
      senderName: 'Ananya Fashion Hub',
    });

    resellerToken = jwt.sign(
      { sub: resellerCustomer._id.toString(), role: 'CUSTOMER' },
      env.JWT_ACCESS_SECRET,
      { expiresIn: '1h', audience: TOKEN_AUDIENCE.CUSTOMER }
    );

    // Seed Normal Customer (NONE)
    normalCustomer = await Customer.create({
      name: 'Regular Buyer',
      email: 'buyer@example.com',
      passwordHash,
      phone: '9876500002',
      resellerStatus: RESELLER_STATUS.NONE,
    });

    normalToken = jwt.sign(
      { sub: normalCustomer._id.toString(), role: 'CUSTOMER' },
      env.JWT_ACCESS_SECRET,
      { expiresIn: '1h', audience: TOKEN_AUDIENCE.CUSTOMER }
    );

    // Seed Catalog Product & Variant
    const audience = await Audience.create({ name: 'Women', slug: 'women' });
    const category = await Category.create({ name: 'Kurtis', slug: 'kurtis', audience: audience._id });
    const subcategory = await Subcategory.create({ name: 'Cotton', slug: 'cotton', category: category._id });

    product = await Product.create({
      name: 'Handcrafted Chikankari Kurti',
      slug: 'handcrafted-chikankari-kurti',
      description: 'Lucknowi pure cotton hand-embroidered kurti.',
      audience: audience._id,
      category: category._id,
      subcategory: subcategory._id,
      brand: 'Younora Atelier',
      status: PRODUCT_STATUS.ACTIVE,
      resellingEnabled: true,
      gstPercent: 12,
      colors: [{ name: 'Ivory White', hex: '#FFFFF0', images: [{ url: 'https://img.com/kurti.jpg', publicId: 'k1' }] }],
    });

    variant = await Variant.create({
      product: product._id,
      sku: 'YNR-KUR-IVORY-M',
      color: { name: 'Ivory White', hex: '#FFFFF0' },
      size: 'M',
      mrp: 60000, // ₹600.00
      sellingPrice: 40000, // ₹400.00 base selling price
      costPrice: 20000,
      stock: 20,
      reservedStock: 0,
      isActive: true,
    });

    _batch = await Batch.create({
      batchNo: 'YNR-2611-KUR-0001',
      product: product._id,
      receivedOn: new Date('2026-11-01'),
      status: BATCH_STATUS.ACTIVE,
      items: [
        {
          variant: variant._id,
          qtyReceived: 20,
          qtyAvailable: 20,
          qtyReserved: 0,
          qtySold: 0,
        },
      ],
    });
  });

  describe('1. Reseller Public Settings & Customer Activation', () => {
    it('GET /api/v1/reseller/settings returns public settings without auth', async () => {
      const res = await request(app).get('/api/v1/reseller/settings');
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.enabled).toBe(true);
      expect(res.body.data.invoiceMode).toBe('FINAL_PRICE');
      expect(res.body.data.holdDays).toBe(10);
      expect(res.body.data.minPayout).toBe(50000);
      expect(res.body.data.prepaidDiscount.enabled).toBe(true);
      expect(res.body.data.prepaidDiscount.percent).toBe(10);
    });

    it('POST /api/v1/reseller/activate activates normal customer with unique code', async () => {
      const res = await request(app)
        .post('/api/v1/reseller/activate')
        .set('Authorization', `Bearer ${normalToken}`)
        .send({ senderName: 'Priya Trends' });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.resellerStatus).toBe('APPROVED');
      expect(res.body.data.resellerCode).toMatch(/^RSL-\d{4}-\d{4}$/);
      expect(res.body.data.senderName).toBe('Priya Trends');

      const updated = await Customer.findById(normalCustomer._id);
      expect(updated.resellerStatus).toBe('APPROVED');
      expect(updated.resellerCode).toBe(res.body.data.resellerCode);
    });
  });

  describe('2. Checkout Preview with Reselling', () => {
    it('calculates preview with prepaid discount and derived margin for ONLINE payment', async () => {
      // base price = ₹400 (40,000 paise). 10% prepaid discount = ₹40 (4,000 paise).
      // Order total = ₹360 (36,000 paise).
      // Reseller finalPrice = ₹500 (50,000 paise).
      // Margin = 50,000 - 36,000 = 14,000 paise (₹140.00).
      const res = await request(app)
        .post('/api/v1/checkout/preview')
        .set('Authorization', `Bearer ${resellerToken}`)
        .send({
          items: [{ variantId: variant._id.toString(), qty: 1 }],
          paymentMethod: PAYMENT_METHOD.ONLINE,
          reseller: {
            enabled: true,
            finalPrice: 50000,
          },
          shippingAddress: {
            name: 'Sunita Verma',
            phone: '9811122233',
            line1: 'Flat 402, Lotus Apartments',
            city: 'New Delhi',
            state: 'Delhi',
            stateCode: '07',
            pincode: '110001',
          },
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      const { pricing } = res.body.data;
      expect(pricing.itemsTotal).toBe(40000);
      expect(pricing.prepaidDiscount).toBe(4000);
      expect(pricing.grandTotal).toBe(36000);
      expect(pricing.payableNow).toBe(50000);
      expect(pricing.codCollectAmount).toBe(0);
      expect(pricing.margin).toBe(14000);
      expect(pricing.finalPrice).toBe(50000);
    });

    it('calculates preview for COD payment: zero prepaid discount, codCollectAmount = finalPrice', async () => {
      // base price = ₹400 (40,000 paise). Order total = 40,000 paise.
      // Reseller finalPrice = ₹500 (50,000 paise).
      // Margin = 50,000 - 40,000 = 10,000 paise (₹100.00).
      // Reseller pays 0 now, courier collects ₹500 from Sunita.
      const res = await request(app)
        .post('/api/v1/checkout/preview')
        .set('Authorization', `Bearer ${resellerToken}`)
        .send({
          items: [{ variantId: variant._id.toString(), qty: 1 }],
          paymentMethod: PAYMENT_METHOD.COD,
          reseller: {
            enabled: true,
            finalPrice: 50000,
          },
          shippingAddress: {
            name: 'Sunita Verma',
            phone: '9811122233',
            line1: 'Flat 402, Lotus Apartments',
            city: 'New Delhi',
            state: 'Delhi',
            stateCode: '07',
            pincode: '110001',
          },
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      const { pricing } = res.body.data;
      expect(pricing.prepaidDiscount).toBe(0);
      expect(pricing.grandTotal).toBe(40000);
      expect(pricing.payableNow).toBe(0);
      expect(pricing.codCollectAmount).toBe(50000);
      expect(pricing.margin).toBe(10000);
      expect(pricing.finalPrice).toBe(50000);
    });
  });

  describe('3. Order Placement Integration (Online & COD)', () => {
    it('places Online Reseller Order: Razorpay amount is complete customer finalPrice (₹500), marginStatus is PENDING', async () => {
      const res = await request(app)
        .post('/api/v1/checkout/place')
        .set('Authorization', `Bearer ${resellerToken}`)
        .send({
          idempotencyKey: 'idem-online-reseller-test-1',
          items: [{ variantId: variant._id.toString(), qty: 1 }],
          paymentMethod: PAYMENT_METHOD.ONLINE,
          reseller: {
            enabled: true,
            finalPrice: 50000,
          },
          shippingAddress: {
            name: 'Sunita Verma',
            phone: '9811122233',
            line1: 'Flat 402, Lotus Apartments',
            city: 'New Delhi',
            state: 'Delhi',
            stateCode: '07',
            pincode: '110001',
          },
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      const { order, payment } = res.body.data;

      // Online payment intent must charge complete customer finalPrice (₹500 / 50,000 paise)
      expect(payment.provider).toBe('RAZORPAY');
      expect(payment.amount).toBe(50000);

      // Verify DB Order record
      const orderInDb = await Order.findById(order._id);
      expect(orderInDb.pricing.itemsTotal).toBe(40000);
      expect(orderInDb.pricing.prepaidDiscount).toBe(4000);
      expect(orderInDb.pricing.grandTotal).toBe(36000);
      expect(orderInDb.pricing.payableNow).toBe(50000);
      expect(orderInDb.pricing.finalPrice).toBe(50000);
      expect(orderInDb.pricing.codCollectAmount).toBe(0);

      // Reselling subdocument
      expect(orderInDb.reselling.isResellerOrder).toBe(true);
      expect(orderInDb.reselling.reseller.toString()).toBe(resellerCustomer._id.toString());
      expect(orderInDb.reselling.marginTotal).toBe(14000);
      expect(orderInDb.reselling.buyerAmount).toBe(50000);
      expect(orderInDb.reselling.marginStatus).toBe('PENDING');

      // Line item resalePrice snapshot
      expect(orderInDb.items[0].resalePrice).toBe(50000);

      // Payment table record check
      const paymentLog = await Payment.findOne({ order: orderInDb._id });
      expect(paymentLog.amount).toBe(50000);
    });

    it('places COD Reseller Order: Payment log stores codCollectAmount (₹500)', async () => {
      const res = await request(app)
        .post('/api/v1/checkout/place')
        .set('Authorization', `Bearer ${resellerToken}`)
        .send({
          idempotencyKey: 'idem-cod-reseller-test-1',
          items: [{ variantId: variant._id.toString(), qty: 1 }],
          paymentMethod: PAYMENT_METHOD.COD,
          reseller: {
            enabled: true,
            finalPrice: 50000,
          },
          shippingAddress: {
            name: 'Sunita Verma',
            phone: '9811122233',
            line1: 'Flat 402, Lotus Apartments',
            city: 'New Delhi',
            state: 'Delhi',
            stateCode: '07',
            pincode: '110001',
          },
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      const { order, payment } = res.body.data;

      expect(payment.provider).toBe('COD');
      expect(payment.amount).toBe(50000);

      // Verify DB Order record
      const orderInDb = await Order.findById(order._id);
      expect(orderInDb.pricing.grandTotal).toBe(40000);
      expect(orderInDb.pricing.codCollectAmount).toBe(50000);
      expect(orderInDb.pricing.payableNow).toBe(0);
      expect(orderInDb.reselling.isResellerOrder).toBe(true);
      expect(orderInDb.reselling.marginStatus).toBe('PENDING');
      expect(orderInDb.reselling.marginTotal).toBe(10000);
      expect(orderInDb.items[0].resalePrice).toBe(50000);

      // Payment record stores COD collect amount
      const paymentLog = await Payment.findOne({ order: orderInDb._id });
      expect(paymentLog.amount).toBe(50000);
    });
  });

  describe('4. Guardrails, Edge Cases & Idempotency', () => {
    it('rejects reselling order from unapproved customer', async () => {
      const res = await request(app)
        .post('/api/v1/checkout/place')
        .set('Authorization', `Bearer ${normalToken}`)
        .send({
          idempotencyKey: 'idem-unapproved-1',
          items: [{ variantId: variant._id.toString(), qty: 1 }],
          paymentMethod: PAYMENT_METHOD.ONLINE,
          reseller: { enabled: true, finalPrice: 50000 },
          shippingAddress: {
            name: 'Customer',
            phone: '9811122233',
            line1: 'Line 1',
            city: 'New Delhi',
            state: 'Delhi',
            pincode: '110001',
          },
        });

      expect(res.status).toBe(400);
      expect(res.body.message).toMatch(/Reseller account is not active or approved/i);
    });

    it('rejects guest checkout attempting reselling', async () => {
      const res = await request(app)
        .post('/api/v1/checkout/place')
        .send({
          idempotencyKey: 'idem-guest-1',
          items: [{ variantId: variant._id.toString(), qty: 1 }],
          guest: { name: 'Guest User', email: 'guest@example.com', phone: '9999999999' },
          paymentMethod: PAYMENT_METHOD.ONLINE,
          reseller: { enabled: true, finalPrice: 50000 },
          shippingAddress: {
            name: 'Customer',
            phone: '9811122233',
            line1: 'Line 1',
            city: 'New Delhi',
            state: 'Delhi',
            pincode: '110001',
          },
        });

      expect(res.status).toBe(400);
      expect(res.body.message).toMatch(/Must be a registered customer to place a reselling order/i);
    });

    it('rejects reselling order when final price is lower than order total', async () => {
      const res = await request(app)
        .post('/api/v1/checkout/place')
        .set('Authorization', `Bearer ${resellerToken}`)
        .send({
          idempotencyKey: 'idem-low-price-1',
          items: [{ variantId: variant._id.toString(), qty: 1 }],
          paymentMethod: PAYMENT_METHOD.COD,
          reseller: { enabled: true, finalPrice: 30000 }, // ₹300 is less than ₹400 base
          shippingAddress: {
            name: 'Sunita Verma',
            phone: '9811122233',
            line1: 'Line 1',
            city: 'New Delhi',
            state: 'Delhi',
            pincode: '110001',
          },
        });

      expect(res.status).toBe(400);
      expect(res.body.message).toMatch(/Final price must be greater than/i);
    });

    it('rejects reselling order when final price exceeds MRP', async () => {
      const res = await request(app)
        .post('/api/v1/checkout/place')
        .set('Authorization', `Bearer ${resellerToken}`)
        .send({
          idempotencyKey: 'idem-high-mrp-1',
          items: [{ variantId: variant._id.toString(), qty: 1 }],
          paymentMethod: PAYMENT_METHOD.ONLINE,
          reseller: { enabled: true, finalPrice: 70000 }, // MRP is ₹600 (60,000 paise)
          shippingAddress: {
            name: 'Sunita Verma',
            phone: '9811122233',
            line1: 'Line 1',
            city: 'New Delhi',
            state: 'Delhi',
            pincode: '110001',
          },
        });

      expect(res.status).toBe(400);
      expect(res.body.message).toMatch(/cannot exceed the cumulative MRP/i);
    });

    it('enforces daily reselling order cap', async () => {
      // Settings cap was set to 5 in beforeEach. Seed 5 orders for today.
      for (let i = 0; i < 5; i += 1) {
        await Order.create({
          orderNo: `YNR-2611-TEST-${i + 1}`,
          customer: resellerCustomer._id,
          items: [
            {
              product: product._id,
              variant: variant._id,
              name: product.name,
              sku: variant.sku,
              color: variant.color,
              size: variant.size,
              batchNo: 'YNR-2611-KUR-0001',
              mrp: 60000,
              baseSellingPrice: 40000,
              sellingPrice: 40000,
              qty: 1,
              taxableValue: 35714,
              gstAmount: 4286,
              lineTotal: 40000,
            },
          ],
          shippingAddress: {
            name: 'Sunita',
            phone: '9811122233',
            line1: 'Line 1',
            city: 'New Delhi',
            state: 'Delhi',
            pincode: '110001',
            country: 'IN',
          },
          billingAddress: {
            name: 'Sunita',
            phone: '9811122233',
            line1: 'Line 1',
            city: 'New Delhi',
            state: 'Delhi',
            pincode: '110001',
            country: 'IN',
          },
          pricing: {
            itemsTotal: 40000,
            taxableAmount: 35714,
            grandTotal: 40000,
          },
          payment: {
            method: PAYMENT_METHOD.ONLINE,
            status: PAYMENT_STATUS.PAID,
          },
          reselling: {
            isResellerOrder: true,
            reseller: resellerCustomer._id,
          },
        });
      }

      const res = await request(app)
        .post('/api/v1/checkout/place')
        .set('Authorization', `Bearer ${resellerToken}`)
        .send({
          idempotencyKey: 'idem-cap-test-attempt',
          items: [{ variantId: variant._id.toString(), qty: 1 }],
          paymentMethod: PAYMENT_METHOD.ONLINE,
          reseller: { enabled: true, finalPrice: 50000 },
          shippingAddress: {
            name: 'Sunita Verma',
            phone: '9811122233',
            line1: 'Line 1',
            city: 'New Delhi',
            state: 'Delhi',
            pincode: '110001',
          },
        });

      expect(res.status).toBe(429);
      expect(res.body.message).toMatch(/Daily reselling order limit \(5\) reached for today/i);
    });

    it('deduplicates double-submit with idempotencyKey', async () => {
      const idempotencyKey = 'idem-reseller-test-unique-key-1';

      const res1 = await request(app)
        .post('/api/v1/checkout/place')
        .set('Authorization', `Bearer ${resellerToken}`)
        .send({
          idempotencyKey,
          items: [{ variantId: variant._id.toString(), qty: 1 }],
          paymentMethod: PAYMENT_METHOD.ONLINE,
          reseller: { enabled: true, finalPrice: 50000 },
          shippingAddress: {
            name: 'Sunita Verma',
            phone: '9811122233',
            line1: 'Line 1',
            city: 'New Delhi',
            state: 'Delhi',
            pincode: '110001',
          },
        });

      expect(res1.status).toBe(201);
      expect(res1.body.data.isDuplicate).toBe(false);

      const res2 = await request(app)
        .post('/api/v1/checkout/place')
        .set('Authorization', `Bearer ${resellerToken}`)
        .send({
          idempotencyKey,
          items: [{ variantId: variant._id.toString(), qty: 1 }],
          paymentMethod: PAYMENT_METHOD.ONLINE,
          reseller: { enabled: true, finalPrice: 50000 },
          shippingAddress: {
            name: 'Sunita Verma',
            phone: '9811122233',
            line1: 'Line 1',
            city: 'New Delhi',
            state: 'Delhi',
            pincode: '110001',
          },
        });

      expect(res2.status).toBe(200);
      expect(res2.body.data.isDuplicate).toBe(true);
      expect(res2.body.data.order.orderNo).toBe(res1.body.data.order.orderNo);
    });

    it('keeps standard non-reseller order unchanged', async () => {
      const res = await request(app)
        .post('/api/v1/checkout/place')
        .set('Authorization', `Bearer ${normalToken}`)
        .send({
          idempotencyKey: 'idem-normal-buyer-1',
          items: [{ variantId: variant._id.toString(), qty: 1 }],
          paymentMethod: PAYMENT_METHOD.ONLINE,
          shippingAddress: {
            name: 'Standard Buyer',
            phone: '9876500002',
            line1: 'Line 1',
            city: 'New Delhi',
            state: 'Delhi',
            pincode: '110001',
          },
        });

      expect(res.status).toBe(201);
      const { order } = res.body.data;
      expect(order.reselling.isResellerOrder).toBe(false);
      expect(order.reselling.marginStatus).toBe('NONE');
      expect(order.pricing.finalPrice).toBeNull();
      expect(order.items[0].resalePrice).toBeNull();
    });
  });
});
