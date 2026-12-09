const request = require('supertest');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');

const app = require('../../src/app');
const { env } = require('../../src/config/env');
const { startTestDb, stopTestDb, clearTestDb } = require('../helpers/testDb');
const AdminUser = require('../../src/modules/users/models/adminUser.model');
const Customer = require('../../src/modules/users/models/customer.model');
const Audience = require('../../src/modules/catalog/models/audience.model');
const Category = require('../../src/modules/catalog/models/category.model');
const Batch = require('../../src/modules/inventory/models/batch.model');
const Subcategory = require('../../src/modules/catalog/models/subcategory.model');
const Job = require('../../src/core/jobs/job.model');
const Settings = require('../../src/modules/settings/models/settings.model');
const { seedAccessoriesStore } = require('../../src/scripts/accessories.seed');
const {
  ROLES,
  TOKEN_AUDIENCE,
  PRODUCT_STATUS,
  ATTRIBUTE_TYPE,
  buildInvoiceViewModel,
} = require('@younora/shared-constants');

describe('Rider Shoe and Fashion — Accessories Store Backend Adaptation', () => {
  let adminToken;
  let customerToken;
  let audience;
  let category;

  beforeAll(async () => {
    await startTestDb();
  });

  afterAll(async () => {
    delete process.env.ENABLE_THIRD_PARTY_SHIPPING;
    await stopTestDb();
  });

  beforeEach(async () => {
    await clearTestDb();
    process.env.ENABLE_THIRD_PARTY_SHIPPING = 'false';

    const passwordHash = await bcrypt.hash('TestPass@123', 10);

    const admin = await AdminUser.create({
      name: 'Rider Admin',
      email: 'admin@ridershoeandfashion.com',
      passwordHash,
      role: ROLES.SUPER_ADMIN,
      permissions: [],
      isActive: true,
    });
    adminToken = jwt.sign(
      { sub: admin._id.toString(), role: admin.role },
      env.JWT_ACCESS_SECRET,
      { expiresIn: '15m', audience: TOKEN_AUDIENCE.ADMIN }
    );

    const customer = await Customer.create({
      name: 'Arjun Mehta',
      email: 'arjun@example.com',
      phone: '9876543210',
      passwordHash,
      isActive: true,
    });
    customerToken = jwt.sign(
      { sub: customer._id.toString(), role: ROLES.CUSTOMER },
      env.JWT_ACCESS_SECRET,
      { expiresIn: '15m', audience: TOKEN_AUDIENCE.CUSTOMER }
    );

    audience = await Audience.create({ name: 'Unisex', slug: 'unisex' });
    category = await Category.create({
      name: 'Watches',
      slug: 'watches',
      audience: audience._id,
    });
  });

  it('accepts new accessory ATTRIBUTE_TYPE values via admin attributes API', async () => {
    const res = await request(app)
      .post('/api/v1/admin/attributes')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        type: ATTRIBUTE_TYPE.FRAME_SHAPE,
        name: 'Aviator',
        value: 'Aviator',
      });

    expect(res.status).toBe(201);
    expect(res.body.data.type).toBe('FRAME_SHAPE');
    expect(res.body.data.name).toBe('Aviator');
  });

  it('creates one-size accessory with default FREE SIZE, specifications, Rider branding, and auto-batch stock', async () => {
    const res = await request(app)
      .post('/api/v1/admin/products')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'Rider Minimal Analog Watch',
        description: 'Everyday stainless steel quartz watch.',
        audience: audience._id.toString(),
        category: category._id.toString(),
        specifications: [
          { key: 'Dial Size', value: '42mm' },
          { key: 'Water Resistance', value: '3 ATM' },
        ],
        colors: [
          {
            name: 'Silver',
            hex: '#C0C0C0',
            images: [
              {
                url: 'https://res.cloudinary.com/demo/image/upload/v1/watch.jpg',
                publicId: 'rider/watch-1',
              },
            ],
          },
        ],
        variants: [
          {
            color: { name: 'Silver', hex: '#C0C0C0' },
            // size intentionally omitted -> defaults to FREE SIZE
            mrp: 249900,
            sellingPrice: 179900,
            costPrice: 90000,
            stock: 10,
          },
        ],
        status: PRODUCT_STATUS.ACTIVE,
      });

    expect(res.status).toBe(201);
    expect(res.body.data.brand).toBe('Rider Shoe and Fashion');
    expect(res.body.data.resellingEnabled).toBe(false);
    expect(res.body.data.specifications).toEqual([
      { key: 'Dial Size', value: '42mm' },
      { key: 'Water Resistance', value: '3 ATM' },
    ]);
    expect(res.body.data.variants[0].size).toBe('FREE SIZE');

    // Auto-batch should have been created so checkout works without manual batch entry
    const batches = await Batch.find({ product: res.body.data._id });
    expect(batches).toHaveLength(1);
    expect(batches[0].items[0].qtyAvailable).toBe(10);

    // Updating the product preserves existing variant _id and saves updated specifications
    const originalVariantId = res.body.data.variants[0]._id;
    const updateRes = await request(app)
      .patch(`/api/v1/admin/products/${res.body.data._id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        specifications: [
          { key: 'Dial Size', value: '40mm' },
          { key: 'Water Resistance', value: '5 ATM' },
        ],
        variants: [
          {
            id: originalVariantId,
            color: { name: 'Silver', hex: '#C0C0C0' },
            mrp: 249900,
            sellingPrice: 169900,
            costPrice: 90000,
            stock: 10,
          },
        ],
      });

    expect(updateRes.status).toBe(200);
    expect(updateRes.body.data.variants[0]._id).toBe(originalVariantId);
    expect(updateRes.body.data.variants[0].sellingPrice).toBe(169900);
    expect(updateRes.body.data.specifications).toEqual([
      { key: 'Dial Size', value: '40mm' },
      { key: 'Water Resistance', value: '5 ATM' },
    ]);
  });

  it('places pure COD and Razorpay Online orders without enqueuing BigShip shipment jobs', async () => {
    const prodRes = await request(app)
      .post('/api/v1/admin/products')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'Rider Leather Wallet',
        description: 'Compact RFID wallet.',
        audience: audience._id.toString(),
        category: category._id.toString(),
        colors: [
          {
            name: 'Brown',
            hex: '#6B3E26',
            images: [
              {
                url: 'https://res.cloudinary.com/demo/image/upload/v1/wallet.jpg',
                publicId: 'rider/wallet-1',
              },
            ],
          },
        ],
        variants: [
          {
            color: { name: 'Brown', hex: '#6B3E26' },
            mrp: 150000,
            sellingPrice: 120000,
            costPrice: 50000,
            stock: 10,
          },
        ],
        status: PRODUCT_STATUS.ACTIVE,
      });

    const variantId = prodRes.body.data.variants[0]._id;
    const address = {
      name: 'Arjun Mehta',
      phone: '9876543210',
      line1: '12 MG Road',
      city: 'Kolkata',
      state: 'West Bengal',
      pincode: '700001',
    };

    // Default settings should have pure COD (codAdvanceRequired: false) & Rider branding
    const settings = await Settings.getSettings();
    expect(settings.store.name).toBe('Rider Shoe and Fashion');
    expect(settings.payments.codAdvanceRequired).toBe(false);

    // 1. Pure COD Order
    const codRes = await request(app)
      .post('/api/v1/checkout/place')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({
        idempotencyKey: 'rider-cod-order-1',
        items: [{ variantId, qty: 1 }],
        paymentMethod: 'COD',
        shippingAddress: address,
      });

    expect(codRes.status).toBe(201);
    expect(codRes.body.data.order.status).toBe('CONFIRMED');
    expect(codRes.body.data.payment.provider).toBe('COD');

    // Verify NO BigShip shipment job was enqueued
    const jobsAfterCod = await Job.find({ type: 'CREATE_FORWARD_SHIPMENT' });
    expect(jobsAfterCod).toHaveLength(0);

    // 2. Razorpay Online Order
    const onlineRes = await request(app)
      .post('/api/v1/checkout/place')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({
        idempotencyKey: 'rider-online-order-1',
        items: [{ variantId, qty: 1 }],
        paymentMethod: 'ONLINE',
        shippingAddress: address,
      });

    expect(onlineRes.status).toBe(201);
    expect(onlineRes.body.data.payment.provider).toBe('RAZORPAY');
    expect(onlineRes.body.data.payment.razorpayOrderId).toBeTruthy();

    const verifyRes = await request(app)
      .post('/api/v1/payments/razorpay/verify')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({
        orderNo: onlineRes.body.data.order.orderNo,
        razorpayOrderId: onlineRes.body.data.payment.razorpayOrderId,
        razorpayPaymentId: 'pay_mock_rider_123',
        razorpaySignature: 'sig_mock_rider_123',
      });

    expect(verifyRes.status).toBe(200);
    expect(verifyRes.body.data.status).toBe('CONFIRMED');

    // Still NO BigShip shipment job enqueued
    const jobsAfterRazorpay = await Job.find({ type: 'CREATE_FORWARD_SHIPMENT' });
    expect(jobsAfterRazorpay).toHaveLength(0);

    // Invoice view model defaults to Rider Shoe and Fashion
    const vm = buildInvoiceViewModel({ order: verifyRes.body.data });
    expect(vm.store.name).toBe('RIDER SHOE AND FASHION');

    // Manual admin shipping update works without BigShip
    const shipUpdateRes = await request(app)
      .patch(`/api/v1/admin/orders/${codRes.body.data.order.orderNo}/shipping`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        courier: 'Local Dispatch',
        awb: 'RSF-TRACK-001',
      });

    expect(shipUpdateRes.status).toBe(200);
    expect(shipUpdateRes.body.data.shipping.courier).toBe('Local Dispatch');
    expect(shipUpdateRes.body.data.shipping.awb).toBe('RSF-TRACK-001');
  });

  it('seeds all 9 Rider Shoe and Fashion categories idempotently', async () => {
    await clearTestDb();

    const legacyAudience = await Audience.create({
      name: 'Women',
      slug: 'women',
      isActive: true,
    });
    const legacyCategory = await Category.create({
      name: 'Sarees & Drapes',
      slug: 'women-sarees',
      audience: legacyAudience._id,
      isActive: true,
    });
    await Subcategory.create({
      name: 'Banarasi Silk',
      slug: 'banarasi-silk',
      category: legacyCategory._id,
      isActive: true,
    });

    await seedAccessoriesStore();
    await seedAccessoriesStore(); // idempotent re-run

    const categories = await Category.find({ isDeleted: { $ne: true } }).lean();
    expect(categories).toHaveLength(9);

    const legacyCategories = await Category.find({
      slug: 'women-sarees',
    }).lean();
    expect(legacyCategories).toHaveLength(1);
    expect(legacyCategories[0].isDeleted).toBe(true);
    expect(legacyCategories[0].isActive).toBe(false);

    const legacySubcategories = await Subcategory.find({
      slug: 'banarasi-silk',
    }).lean();
    expect(legacySubcategories[0].isDeleted).toBe(true);
    expect(legacySubcategories[0].isActive).toBe(false);

    const names = categories.map((c) => c.name);
    expect(names).toEqual(
      expect.arrayContaining([
        'Shoes',
        'Watches',
        'Bags',
        'Goggles & Sunglasses',
        'Crocs & Sliders',
        'Belts',
        "Men's Wallets",
        'Socks',
        'Perfumes',
      ])
    );
  });
});
