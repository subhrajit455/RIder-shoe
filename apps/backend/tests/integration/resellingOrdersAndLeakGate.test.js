const request = require('supertest');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');

const app = require('../../src/app');
const { env } = require('../../src/config/env');
const { startTestDb, stopTestDb, clearTestDb } = require('../helpers/testDb');
const AdminUser = require('../../src/modules/users/models/adminUser.model');
const Customer = require('../../src/modules/users/models/customer.model');
const ResellerShare = require('../../src/modules/pricing/models/resellerShare.model');
const Product = require('../../src/modules/catalog/models/product.model');
const Variant = require('../../src/modules/catalog/models/variant.model');
const Batch = require('../../src/modules/inventory/models/batch.model');
const Audience = require('../../src/modules/catalog/models/audience.model');
const Category = require('../../src/modules/catalog/models/category.model');
const Subcategory = require('../../src/modules/catalog/models/subcategory.model');
const Settings = require('../../src/modules/settings/models/settings.model');
const checkoutService = require('../../src/modules/checkout/checkout.service');
const {
  TOKEN_AUDIENCE,
  ROLES,
  RESELLER_STATUS,
  PAYMENT_METHOD,
} = require('@younora/shared-constants');

jest.setTimeout(60000);

describe('Slice 5: Reselling Orders, Invoices CRM & Strict Privacy Leak Gate', () => {
  let superAdminToken;
  let resellerCustomer;
  let resellerToken;
  let buyerCustomer;
  let shareDoc;
  let order;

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

    // Admin
    const superAdmin = await AdminUser.create({
      name: 'Super Admin',
      email: 'admin@younora.com',
      passwordHash,
      role: ROLES.SUPER_ADMIN,
      permissions: [],
      isActive: true,
    });

    superAdminToken = jwt.sign(
      { sub: superAdmin._id.toString(), role: superAdmin.role },
      env.JWT_ACCESS_SECRET,
      { expiresIn: '1h', audience: TOKEN_AUDIENCE.ADMIN }
    );

    // Reseller
    resellerCustomer = await Customer.create({
      name: 'Mira Rajput',
      phone: '9876500070',
      email: 'mira@reseller.in',
      passwordHash,
      resellerStatus: RESELLER_STATUS.APPROVED,
      resellerCode: 'RSL-2611-0070',
      resellerBusinessName: 'Mira Luxury Sarees',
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

    // Buyer
    buyerCustomer = await Customer.create({
      name: 'Tanvi Shah',
      phone: '9876549999',
      email: 'tanvi.shah@buyer.com',
      passwordHash,
      resellerStatus: RESELLER_STATUS.NONE,
    });

    // Catalog setup
    const audience = await Audience.create({ name: 'Women', slug: 'women' });
    const category = await Category.create({ name: 'Sarees', slug: 'sarees', audience: audience._id });
    const subcategory = await Subcategory.create({ name: 'Chanderi', slug: 'chanderi', category: category._id });

    const product = await Product.create({
      name: 'Handloom Chanderi Tissue Saree',
      slug: 'handloom-chanderi-tissue-saree',
      description: 'Handwoven pure metallic tissue silk with zari border.',
      status: 'ACTIVE',
      audience: audience._id,
      category: category._id,
      subcategory: subcategory._id,
      resellingEnabled: true,
      colors: [
        {
          name: 'Champagne Gold',
          hex: '#F7E7CE',
          images: [{ url: 'https://img.com/chanderi.jpg', publicId: 'ch1' }],
        },
      ],
    });

    // Base price = 12,000 INR (1,200,000 paise), Cost = 6,000 INR (600,000 paise)
    const variant = await Variant.create({
      product: product._id,
      sku: 'YNR-CHA-GLD-FS',
      color: { name: 'Champagne Gold', hex: '#F7E7CE' },
      size: 'FS',
      mrp: 1800000,
      basePrice: 1200000,
      sellingPrice: 1200000,
      costPrice: 600000, // Sensitive supplier cost!
      stock: 5,
      reservedStock: 0,
      weightGrams: 750,
      lengthCm: 35,
      breadthCm: 25,
      heightCm: 5,
      isActive: true,
    });

    await Batch.create({
      batchNo: 'YNR-2611-BATCH-SECRET-99',
      product: product._id,
      receivedOn: new Date(),
      status: 'ACTIVE',
      items: [{ variant: variant._id, qtyReceived: 5, qtyAvailable: 5, qtyReserved: 0, qtySold: 0 }],
    });

    // Reseller share with 2,500 INR (250,000 paise) margin
    shareDoc = await ResellerShare.create({
      reseller: resellerCustomer._id,
      product: product._id,
      token: 'chanderi-mira-77',
      marginPerUnit: 250000,
      isActive: true,
    });

    // Place an order through share link
    const checkoutRes = await checkoutService.placeOrder({
      customer: buyerCustomer,
      body: {
        idempotencyKey: 'reselling-crm-order-1',
        shareToken: shareDoc.token,
        items: [{ variantId: variant._id.toString(), qty: 1 }],
        shippingAddress: {
          name: 'Tanvi Shah',
          phone: '9876549999',
          line1: 'B-702, Secret Buyer Apartment',
          city: 'Jaipur',
          state: 'Rajasthan',
          stateCode: '08',
          pincode: '302001',
        },
        paymentMethod: PAYMENT_METHOD.COD,
      },
    });

    order = checkoutRes.order;
  });

  describe('1. Reseller Orders View & Privacy Leak Gate (§9.7)', () => {
    it('returns reseller orders with masked buyer phone and strips sensitive internal data', async () => {
      const res = await request(app)
        .get('/api/v1/reseller/orders')
        .set('Authorization', `Bearer ${resellerToken}`);

      expect(res.status).toBe(200);
      expect(res.body.data.length).toBe(1);

      const returnedOrder = res.body.data[0];
      expect(returnedOrder.orderNo).toBe(order.orderNo);
      expect(returnedOrder.marginTotal).toBe(250000);

      // Masked buyer details
      expect(returnedOrder.buyer.name).toBe('Tanvi Shah');
      expect(returnedOrder.buyer.city).toBe('Jaipur');
      expect(returnedOrder.buyer.phone).toBe('******9999');

      // STRICT PRIVACY LEAK GATE MATRIX (§9.7)
      const payloadString = JSON.stringify(res.body);
      expect(payloadString).not.toContain('Secret Buyer Apartment'); // Line1 masked/hidden
      expect(payloadString).not.toContain('9876549999'); // Full phone hidden
      expect(payloadString).not.toContain('"costPrice"');
      expect(payloadString).not.toContain('600000'); // Sensitive cost price value
      expect(payloadString).not.toContain('"batchNo"');
      expect(payloadString).not.toContain('YNR-2611-BATCH-SECRET-99');
      expect(payloadString).not.toContain('supplier');
    });
  });

  describe('2. Admin Reselling Orders & Invoices CRM', () => {
    it('admin lists all reselling orders with reseller identity details', async () => {
      const res = await request(app)
        .get('/api/v1/admin/reselling/orders')
        .set('Authorization', `Bearer ${superAdminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.data.length).toBe(1);
      expect(res.body.data[0].orderNo).toBe(order.orderNo);
      expect(res.body.data[0].reselling.reseller.resellerCode).toBe('RSL-2611-0070');
      expect(res.body.data[0].reselling.reseller.resellerBusinessName).toBe('Mira Luxury Sarees');
    });

    it('admin lists reselling invoices generated for the order', async () => {
      const res = await request(app)
        .get('/api/v1/admin/reselling/invoices')
        .set('Authorization', `Bearer ${superAdminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.data.length).toBe(1);
      expect(res.body.data[0].type).toBe('RESELLING');
      expect(res.body.data[0].number).toMatch(/^RINV\//);
      expect(res.body.data[0].orderNo).toBe(order.orderNo);
    });
  });
});
