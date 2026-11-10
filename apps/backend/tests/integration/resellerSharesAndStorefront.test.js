const request = require('supertest');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');

const app = require('../../src/app');
const { env } = require('../../src/config/env');
const { startTestDb, stopTestDb, clearTestDb } = require('../helpers/testDb');
const Customer = require('../../src/modules/users/models/customer.model');
const ResellerShare = require('../../src/modules/pricing/models/resellerShare.model');
const Product = require('../../src/modules/catalog/models/product.model');
const Variant = require('../../src/modules/catalog/models/variant.model');
const Batch = require('../../src/modules/inventory/models/batch.model');
const Audience = require('../../src/modules/catalog/models/audience.model');
const Category = require('../../src/modules/catalog/models/category.model');
const Subcategory = require('../../src/modules/catalog/models/subcategory.model');
const Settings = require('../../src/modules/settings/models/settings.model');
const {
  TOKEN_AUDIENCE,
  RESELLER_STATUS,
  PAYMENT_METHOD,
} = require('@younora/shared-constants');

jest.setTimeout(60000);

describe('Slice 2: Share Links, Public Storefront & Strict Privacy Leak Gate', () => {
  let resellerCustomer;
  let resellerToken;
  let buyerCustomer;
  let buyerToken;
  let product;
  let variant;

  beforeAll(async () => {
    await startTestDb();
  });

  afterAll(async () => {
    await stopTestDb();
  });

  beforeEach(async () => {
    await clearTestDb();
    await Settings.getSettings();

    const passwordHash = await bcrypt.hash('Secret@123', 10);

    // Reseller customer
    resellerCustomer = await Customer.create({
      name: 'Pooja Hegde',
      phone: '9876500001',
      email: 'reseller@fashionista.in',
      passwordHash,
      resellerStatus: RESELLER_STATUS.APPROVED,
      resellerCode: 'RSL-2611-0001',
      resellerBusinessName: 'Pooja Designer Sarees',
    });

    resellerToken = jwt.sign(
      {
        sub: resellerCustomer._id.toString(),
        phone: resellerCustomer.phone,
        email: resellerCustomer.email,
        resellerStatus: resellerCustomer.resellerStatus,
        role: 'CUSTOMER',
      },
      env.JWT_ACCESS_SECRET,
      { expiresIn: '1h', audience: TOKEN_AUDIENCE.CUSTOMER }
    );

    // Regular buyer customer
    buyerCustomer = await Customer.create({
      name: 'Aarohi Patel',
      phone: '9876500002',
      email: 'buyer@example.com',
      passwordHash,
      resellerStatus: RESELLER_STATUS.NONE,
    });

    buyerToken = jwt.sign(
      {
        sub: buyerCustomer._id.toString(),
        phone: buyerCustomer.phone,
        email: buyerCustomer.email,
        role: 'CUSTOMER',
      },
      env.JWT_ACCESS_SECRET,
      { expiresIn: '1h', audience: TOKEN_AUDIENCE.CUSTOMER }
    );

    // Catalog setup
    const audience = await Audience.create({ name: 'Women', slug: 'women' });
    const category = await Category.create({
      name: 'Sarees',
      slug: 'sarees',
      audience: audience._id,
      maxResellerMarginPercent: 30, // 30% max margin for this category
    });
    const subcategory = await Subcategory.create({ name: 'Silk', slug: 'silk', category: category._id });

    product = await Product.create({
      name: 'Kanjeevaram Gold Zari Silk Saree',
      slug: 'kanjeevaram-gold-zari-silk-saree',
      description: 'Pure mulberry silk woven with authentic gold zari work.',
      status: 'ACTIVE',
      audience: audience._id,
      category: category._id,
      subcategory: subcategory._id,
      resellingEnabled: true,
      colors: [
        {
          name: 'Royal Gold',
          hex: '#FFD700',
          images: [{ url: 'https://img.com/kanjeevaram.jpg', publicId: 'k1' }],
        },
      ],
    });

    // Base selling price = 10,000 INR (1,000,000 paise), MRP = 14,000 INR (1,400,000 paise)
    variant = await Variant.create({
      product: product._id,
      sku: 'YNR-KAN-GLD-FS',
      color: { name: 'Royal Gold', hex: '#FFD700' },
      size: 'FS',
      mrp: 1400000,
      basePrice: 1000000,
      sellingPrice: 1000000,
      costPrice: 600000,
      stock: 10,
      reservedStock: 0,
      weightGrams: 900,
      lengthCm: 35,
      breadthCm: 25,
      heightCm: 5,
      isActive: true,
    });

    await Batch.create({
      batchNo: 'YNR-2611-BATCH-001',
      product: product._id,
      receivedOn: new Date(),
      status: 'ACTIVE',
      items: [{ variant: variant._id, qtyReceived: 10, qtyAvailable: 10, qtyReserved: 0, qtySold: 0 }],
    });
  });

  describe('1. Share Link Creation & Margin Limits', () => {
    it('rejects share link creation if reseller is not approved', async () => {
      await Customer.findByIdAndUpdate(resellerCustomer._id, { resellerStatus: RESELLER_STATUS.PENDING });

      const res = await request(app)
        .post('/api/v1/reseller/shares')
        .set('Authorization', `Bearer ${resellerToken}`)
        .send({
          productId: product._id.toString(),
          marginPerUnit: 150000, // 1,500 INR
        });

      expect(res.status).toBe(403);
      expect(res.body.message).toMatch(/approved reseller/i);
    });

    it('rejects share link if margin exceeds category limit (30% of base 10,000 = 3,000 INR)', async () => {
      const res = await request(app)
        .post('/api/v1/reseller/shares')
        .set('Authorization', `Bearer ${resellerToken}`)
        .send({
          productId: product._id.toString(),
          marginPerUnit: 350000, // 3,500 INR > 3,000 INR allowed
        });

      expect(res.status).toBe(400);
      expect(res.body.message).toMatch(/exceeds maximum allowed margin|exceeds the maximum allowed/i);
    });

    it('rejects share link if selling price + margin exceeds variant MRP', async () => {
      // Temporarily lower MRP to 11,000 INR (1,100,000 paise)
      await Variant.findByIdAndUpdate(variant._id, { mrp: 1100000 });

      const res = await request(app)
        .post('/api/v1/reseller/shares')
        .set('Authorization', `Bearer ${resellerToken}`)
        .send({
          productId: product._id.toString(),
          marginPerUnit: 200000, // 10,000 + 2,000 = 12,000 > MRP 11,000
        });

      expect(res.status).toBe(400);
      expect(res.body.message).toMatch(/cannot exceed maximum retail price|exceeds mrp/i);
    });

    it('creates share link successfully within margin and MRP bounds', async () => {
      const res = await request(app)
        .post('/api/v1/reseller/shares')
        .set('Authorization', `Bearer ${resellerToken}`)
        .send({
          productId: product._id.toString(),
          marginPerUnit: 200000, // 2,000 INR
        });

      expect(res.status).toBe(201);
      expect(res.body.data).toHaveProperty('token');
      expect(res.body.data.marginPerUnit).toBe(200000);
      expect(res.body.data.shareUrl).toContain(res.body.data.token);
      expect(res.body.data.isActive).toBe(true);

      const dbShare = await ResellerShare.findOne({ token: res.body.data.token });
      expect(dbShare).toBeTruthy();
      expect(dbShare.reseller.toString()).toBe(resellerCustomer._id.toString());
      expect(dbShare.marginPerUnit).toBe(200000);
    });
  });

  describe('2. Share Management (List & Toggle/Update)', () => {
    let shareToken;

    beforeEach(async () => {
      const shareRes = await request(app)
        .post('/api/v1/reseller/shares')
        .set('Authorization', `Bearer ${resellerToken}`)
        .send({
          productId: product._id.toString(),
          marginPerUnit: 150000,
        });
      shareToken = shareRes.body.data.token;
    });

    it('lists shares created by the reseller', async () => {
      const res = await request(app)
        .get('/api/v1/reseller/shares')
        .set('Authorization', `Bearer ${resellerToken}`);

      expect(res.status).toBe(200);
      expect(res.body.data.length).toBe(1);
      expect(res.body.data[0].token).toBe(shareToken);
      expect(res.body.data[0].marginPerUnit).toBe(150000);
    });

    it('updates share status and marginPerUnit', async () => {
      const shareDoc = await ResellerShare.findOne({ token: shareToken });

      const res = await request(app)
        .patch(`/api/v1/reseller/shares/${shareDoc._id}`)
        .set('Authorization', `Bearer ${resellerToken}`)
        .send({
          isActive: false,
          marginPerUnit: 180000,
        });

      expect(res.status).toBe(200);
      expect(res.body.data.isActive).toBe(false);
      expect(res.body.data.marginPerUnit).toBe(180000);

      const updated = await ResellerShare.findById(shareDoc._id);
      expect(updated.isActive).toBe(false);
      expect(updated.marginPerUnit).toBe(180000);
    });
  });

  describe('3. Public Storefront Share View & Strict Privacy Leak Gate', () => {
    let shareToken;

    beforeEach(async () => {
      const shareRes = await request(app)
        .post('/api/v1/reseller/shares')
        .set('Authorization', `Bearer ${resellerToken}`)
        .send({
          productId: product._id.toString(),
          marginPerUnit: 200000, // 2,000 INR margin
        });
      shareToken = shareRes.body.data.token;
    });

    it('increments click counter and returns unified retail price without leaking internal data', async () => {
      const res = await request(app).get(`/api/v1/store/share/${shareToken}`);

      expect(res.status).toBe(200);
      const data = res.body.data;
      expect(data).toHaveProperty('product');
      expect(data.product.resellerInfo.curatedBy).toBe('Pooja Designer Sarees');

      // Variant selling price must be unified (base 10,000 + margin 2,000 = 12,000 INR = 1,200,000 paise)
      const returnedVariant = data.product.variants[0];
      expect(returnedVariant.sellingPrice).toBe(1200000);
      expect(returnedVariant.mrp).toBe(1400000);

      // Verify clicks incremented
      const share = await ResellerShare.findOne({ token: shareToken });
      expect(share.clicks).toBe(1);

      // --- STRICT PRIVACY LEAK GATE MATRIX (§9.7) ---
      const payloadString = JSON.stringify(res.body);
      expect(payloadString).not.toContain('"basePrice"');
      expect(payloadString).not.toContain('"baseSellingPrice"');
      expect(payloadString).not.toContain('"marginPerUnit"');
      expect(payloadString).not.toContain('"costPrice"');
      expect(payloadString).not.toContain('600000'); // costPrice value
      expect(payloadString).not.toContain('"batchNo"');
      expect(payloadString).not.toContain('YNR-2611-BATCH-001');
      expect(payloadString).not.toContain('supplier');
    });

    it('returns 404 for deactivated share link', async () => {
      await ResellerShare.updateOne({ token: shareToken }, { isActive: false });

      const res = await request(app).get(`/api/v1/store/share/${shareToken}`);
      expect(res.status).toBe(404);
      expect(res.body.message).toMatch(/not found|no longer active|inactive/i);
    });
  });

  describe('4. Self-Purchase Prevention Matrix', () => {
    let shareToken;

    beforeEach(async () => {
      const shareRes = await request(app)
        .post('/api/v1/reseller/shares')
        .set('Authorization', `Bearer ${resellerToken}`)
        .send({
          productId: product._id.toString(),
          marginPerUnit: 150000,
        });
      shareToken = shareRes.body.data.token;
    });

    it('warns on preview if reseller previews checkout with their own share link', async () => {
      const res = await request(app)
        .post('/api/v1/checkout/preview')
        .set('Authorization', `Bearer ${resellerToken}`)
        .send({
          items: [{ variantId: variant._id.toString(), qty: 1 }],
          shareToken,
          shippingAddress: {
            name: 'Pooja Hegde',
            phone: '9876500001',
            line1: 'Flat 101, Bandra',
            city: 'Mumbai',
            state: 'Maharashtra',
            stateCode: '27',
            pincode: '400050',
          },
        });

      expect(res.status).toBe(200);
      expect(res.body.data.warnings).toEqual(
        expect.arrayContaining([expect.stringMatching(/cannot purchase through their own share links/i)])
      );
      // Commission must be zeroed out
      expect(res.body.data.pricing.reselling.marginTotal).toBe(0);
    });

    it('blocks checkout placeOrder when authenticated reseller uses their own share link', async () => {
      const res = await request(app)
        .post('/api/v1/checkout/place')
        .set('Authorization', `Bearer ${resellerToken}`)
        .send({
          idempotencyKey: 'self-purchase-test-1',
          shareToken,
          items: [{ variantId: variant._id.toString(), qty: 1 }],
          shippingAddress: {
            name: 'Pooja Hegde',
            phone: '9876500001',
            line1: 'Flat 101, Bandra',
            pincode: '400050',
            city: 'Mumbai',
            state: 'Maharashtra',
            stateCode: '27',
          },
          paymentMethod: PAYMENT_METHOD.COD,
        });

      expect(res.status).toBe(400);
      expect(res.body.message).toMatch(/cannot purchase through their own share links/i);
    });

    it('blocks checkout placeOrder when guest uses reseller phone or email', async () => {
      const res = await request(app)
        .post('/api/v1/checkout/place')
        .send({
          idempotencyKey: 'self-purchase-test-2',
          shareToken,
          guest: {
            name: 'Guest Proxy',
            email: 'reseller@fashionista.in', // Reseller's email!
            phone: '9123456789',
          },
          items: [{ variantId: variant._id.toString(), qty: 1 }],
          shippingAddress: {
            name: 'Guest Proxy',
            phone: '9123456789',
            line1: 'Flat 101, Bandra',
            pincode: '400050',
            city: 'Mumbai',
            state: 'Maharashtra',
            stateCode: '27',
          },
          paymentMethod: PAYMENT_METHOD.COD,
        });

      expect(res.status).toBe(400);
      expect(res.body.message).toMatch(/cannot purchase through their own share links/i);
    });

    it('allows legitimate buyer to place order with shareToken and records reseller margin', async () => {
      const res = await request(app)
        .post('/api/v1/checkout/place')
        .set('Authorization', `Bearer ${buyerToken}`)
        .send({
          idempotencyKey: 'valid-reseller-order-1',
          shareToken,
          items: [{ variantId: variant._id.toString(), qty: 1 }],
          shippingAddress: {
            name: 'Aarohi Patel',
            phone: '9876500002',
            line1: 'B-204, Riverview Apt',
            pincode: '380001',
            city: 'Ahmedabad',
            state: 'Gujarat',
            stateCode: '24',
          },
          paymentMethod: PAYMENT_METHOD.COD,
        });

      expect(res.status).toBe(201);
      const order = res.body.data.order;
      expect(order).toHaveProperty('orderNo');
      expect(order.reselling).toBeTruthy();
      expect(order.reselling.isResellerOrder).toBe(true);
      expect(order.reselling.reseller.toString()).toBe(resellerCustomer._id.toString());
      expect(order.reselling.marginTotal).toBe(150000);
    });
  });
});
