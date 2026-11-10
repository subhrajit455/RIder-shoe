const request = require('supertest');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');

const app = require('../../src/app');
const { env } = require('../../src/config/env');
const { startTestDb, stopTestDb, clearTestDb } = require('../helpers/testDb');
const Customer = require('../../src/modules/users/models/customer.model');
const ResellerShare = require('../../src/modules/pricing/models/resellerShare.model');
const WalletTransaction = require('../../src/modules/reselling/models/walletTransaction.model');
const Product = require('../../src/modules/catalog/models/product.model');
const Variant = require('../../src/modules/catalog/models/variant.model');
const Batch = require('../../src/modules/inventory/models/batch.model');
const Audience = require('../../src/modules/catalog/models/audience.model');
const Category = require('../../src/modules/catalog/models/category.model');
const Subcategory = require('../../src/modules/catalog/models/subcategory.model');
const Settings = require('../../src/modules/settings/models/settings.model');
const checkoutService = require('../../src/modules/checkout/checkout.service');
const orderService = require('../../src/modules/orders/order.service');
const safeEventBus = require('../../src/core/events/eventBus');
const jobRunner = require('../../src/core/jobs');
const {
  TOKEN_AUDIENCE,
  RESELLER_STATUS,
  PAYMENT_METHOD,
  ORDER_STATUS,
  WALLET_TRANSACTION_TYPE,
  WALLET_TRANSACTION_STATUS,
  EVENT_NAMES,
} = require('@younora/shared-constants');

jest.setTimeout(60000);

describe('Slice 3: Reseller Wallet Ledger, Dynamic Balance Engine & Hold-Release Job', () => {
  let resellerCustomer;
  let resellerToken;
  let buyerCustomer;
  let product;
  let variant;
  let shareDoc;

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

    // Reseller
    resellerCustomer = await Customer.create({
      name: 'Ritu Kumar',
      phone: '9876500010',
      email: 'ritu@reseller.in',
      passwordHash,
      resellerStatus: RESELLER_STATUS.APPROVED,
      resellerCode: 'RSL-2611-0010',
      resellerBusinessName: 'Ritu Boutique',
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
      name: 'Simran Kaur',
      phone: '9876500020',
      email: 'simran@buyer.com',
      passwordHash,
      resellerStatus: RESELLER_STATUS.NONE,
    });

    // Catalog setup
    const audience = await Audience.create({ name: 'Women', slug: 'women' });
    const category = await Category.create({ name: 'Lehengas', slug: 'lehengas', audience: audience._id });
    const subcategory = await Subcategory.create({ name: 'Bridal', slug: 'bridal', category: category._id });

    product = await Product.create({
      name: 'Zardozi Handcrafted Bridal Lehenga',
      slug: 'zardozi-handcrafted-bridal-lehenga',
      description: 'Opulent velvet lehenga featuring intricate antique zardozi work.',
      status: 'ACTIVE',
      audience: audience._id,
      category: category._id,
      subcategory: subcategory._id,
      resellingEnabled: true,
      colors: [
        {
          name: 'Crimson Velvet',
          hex: '#990000',
          images: [{ url: 'https://img.com/lehenga.jpg', publicId: 'lh1' }],
        },
      ],
    });

    // Base price = 15,000 INR (1,500,000 paise), MRP = 25,000 INR (2,500,000 paise)
    variant = await Variant.create({
      product: product._id,
      sku: 'YNR-LEH-CRM-M',
      color: { name: 'Crimson Velvet', hex: '#990000' },
      size: 'M',
      mrp: 2500000,
      basePrice: 1500000,
      sellingPrice: 1500000,
      costPrice: 800000,
      stock: 5,
      reservedStock: 0,
      weightGrams: 2500,
      lengthCm: 45,
      breadthCm: 35,
      heightCm: 15,
      isActive: true,
    });

    await Batch.create({
      batchNo: 'YNR-2611-LEH-001',
      product: product._id,
      receivedOn: new Date(),
      status: 'ACTIVE',
      items: [{ variant: variant._id, qtyReceived: 5, qtyAvailable: 5, qtyReserved: 0, qtySold: 0 }],
    });

    // Share link with 2,000 INR (200,000 paise) margin
    shareDoc = await ResellerShare.create({
      reseller: resellerCustomer._id,
      product: product._id,
      token: 'lehenga-ritu-01',
      marginPerUnit: 200000,
      isActive: true,
    });
  });

  it('creates PENDING wallet transaction on order delivery with dynamic hold calculation', async () => {
    // 1. Place order through share link
    const checkoutRes = await checkoutService.placeOrder({
      customer: buyerCustomer,
      body: {
        idempotencyKey: 'wallet-order-test-1',
        shareToken: shareDoc.token,
        items: [{ variantId: variant._id.toString(), qty: 1 }],
        shippingAddress: {
          name: 'Simran Kaur',
          phone: '9876500020',
          line1: 'House 42, Civil Lines',
          city: 'Chandigarh',
          state: 'Punjab',
          stateCode: '03',
          pincode: '160001',
        },
        paymentMethod: PAYMENT_METHOD.COD,
      },
    });

    const order = checkoutRes.order;
    expect(order.reselling.isResellerOrder).toBe(true);
    expect(order.reselling.marginTotal).toBe(200000);

    // Initial balances must be zero before delivery
    const resPre = await request(app)
      .get('/api/v1/reseller/wallet')
      .set('Authorization', `Bearer ${resellerToken}`);

    expect(resPre.status).toBe(200);
    expect(resPre.body.data.balances.pendingBalance).toBe(0);
    expect(resPre.body.data.balances.availableBalance).toBe(0);
    expect(resPre.body.data.balances.withdrawableBalance).toBe(0);

    // 2. Deliver the order through order lifecycle
    await orderService.transitionOrderStatus({
      orderNo: order.orderNo,
      targetStatus: ORDER_STATUS.CONFIRMED,
      actor: { role: 'SYSTEM' },
    });
    await orderService.transitionOrderStatus({
      orderNo: order.orderNo,
      targetStatus: ORDER_STATUS.PACKED,
      actor: { role: 'SYSTEM' },
    });
    await orderService.transitionOrderStatus({
      orderNo: order.orderNo,
      targetStatus: ORDER_STATUS.READY_TO_SHIP,
      actor: { role: 'SYSTEM' },
    });
    await orderService.transitionOrderStatus({
      orderNo: order.orderNo,
      targetStatus: ORDER_STATUS.SHIPPED,
      actor: { role: 'SYSTEM' },
    });
    await orderService.transitionOrderStatus({
      orderNo: order.orderNo,
      targetStatus: ORDER_STATUS.OUT_FOR_DELIVERY,
      actor: { role: 'SYSTEM' },
    });
    await orderService.transitionOrderStatus({
      orderNo: order.orderNo,
      targetStatus: ORDER_STATUS.DELIVERED,
      actor: { role: 'SYSTEM' },
    });

    // 3. Verify PENDING transaction created
    const tx = await WalletTransaction.findOne({ order: order._id });
    expect(tx).toBeTruthy();
    expect(tx.type).toBe(WALLET_TRANSACTION_TYPE.EARNING);
    expect(tx.amount).toBe(200000);
    expect(tx.status).toBe(WALLET_TRANSACTION_STATUS.PENDING);
    expect(new Date(tx.availableOn).getTime()).toBeGreaterThan(Date.now());

    // 4. Verify wallet balances API reflects pending earning
    const resPost = await request(app)
      .get('/api/v1/reseller/wallet')
      .set('Authorization', `Bearer ${resellerToken}`);

    expect(resPost.status).toBe(200);
    expect(resPost.body.data.balances.pendingBalance).toBe(200000);
    expect(resPost.body.data.balances.availableBalance).toBe(0);
    expect(resPost.body.data.balances.withdrawableBalance).toBe(0);
    expect(resPost.body.data.balances.lifetimeEarnings).toBe(200000);
    expect(resPost.body.data.transactions.length).toBe(1);
    expect(resPost.body.data.transactions[0].amount).toBe(200000);
    expect(resPost.body.data.transactions[0].status).toBe(WALLET_TRANSACTION_STATUS.PENDING);
  });

  it('RELEASE_RESELLING_HOLDS releases pending earnings to AVAILABLE when hold period elapses', async () => {
    // 1. Manually insert pending earning with availableOn in the past
    const pastDate = new Date(Date.now() - 1000 * 60 * 60); // 1 hour ago
    const pendingTx = await WalletTransaction.create({
      reseller: resellerCustomer._id,
      type: WALLET_TRANSACTION_TYPE.EARNING,
      amount: 400000,
      status: WALLET_TRANSACTION_STATUS.PENDING,
      availableOn: pastDate,
      note: 'Test hold release earning',
    });

    // Verify initial balance
    let res = await request(app)
      .get('/api/v1/reseller/wallet')
      .set('Authorization', `Bearer ${resellerToken}`);

    expect(res.body.data.balances.pendingBalance).toBe(400000);
    expect(res.body.data.balances.availableBalance).toBe(0);

    // Track event
    let eventPayload = null;
    safeEventBus.subscribe(EVENT_NAMES.RESELLER_EARNING_AVAILABLE, (data) => {
      eventPayload = data;
    });

    // 2. Execute background job
    const jobResult = await jobRunner.executeJob({
      type: 'RELEASE_RESELLING_HOLDS',
      payload: { cutoff: new Date() },
    });

    // Yield to event loop for asynchronous event bus emission
    await new Promise((resolve) => setTimeout(resolve, 50));

    expect(jobResult.status).toBe('DONE');
    expect(jobResult.result.releasedCount).toBe(1);
    expect(jobResult.result.totalReleasedAmount).toBe(400000);
    expect(eventPayload).toBeTruthy();
    expect(eventPayload.amount).toBe(400000);

    // 3. Verify transaction status transitioned to AVAILABLE
    const updatedTx = await WalletTransaction.findById(pendingTx._id);
    expect(updatedTx.status).toBe(WALLET_TRANSACTION_STATUS.AVAILABLE);

    // 4. Verify balances updated dynamically
    res = await request(app)
      .get('/api/v1/reseller/wallet')
      .set('Authorization', `Bearer ${resellerToken}`);

    expect(res.body.data.balances.pendingBalance).toBe(0);
    expect(res.body.data.balances.availableBalance).toBe(400000);
    expect(res.body.data.balances.withdrawableBalance).toBe(400000);
    expect(res.body.data.balances.lifetimeEarnings).toBe(400000);
  });

  it('RELEASE_RESELLING_HOLDS marks pending transaction REVERSED if order was cancelled', async () => {
    // Create an order
    const checkoutRes = await checkoutService.placeOrder({
      customer: buyerCustomer,
      body: {
        idempotencyKey: 'wallet-order-cancel-test',
        shareToken: shareDoc.token,
        items: [{ variantId: variant._id.toString(), qty: 1 }],
        shippingAddress: {
          name: 'Simran Kaur',
          phone: '9876500020',
          line1: 'House 42, Civil Lines',
          city: 'Chandigarh',
          state: 'Punjab',
          stateCode: '03',
          pincode: '160001',
        },
        paymentMethod: PAYMENT_METHOD.COD,
      },
    });

    const order = checkoutRes.order;

    // Simulate pending transaction with past availableOn
    const pastDate = new Date(Date.now() - 1000 * 60 * 60);
    const tx = await WalletTransaction.create({
      reseller: resellerCustomer._id,
      type: WALLET_TRANSACTION_TYPE.EARNING,
      amount: 200000,
      status: WALLET_TRANSACTION_STATUS.PENDING,
      order: order._id,
      availableOn: pastDate,
      note: 'Pending commission to be cancelled',
    });

    // Cancel order
    await orderService.transitionOrderStatus({
      orderNo: order.orderNo,
      targetStatus: ORDER_STATUS.CANCELLED,
      actor: { role: 'SYSTEM' },
      note: 'Customer cancellation before release',
    });

    // Run release job
    const jobResult = await jobRunner.executeJob({
      type: 'RELEASE_RESELLING_HOLDS',
      payload: { cutoff: new Date() },
    });

    expect(jobResult.status).toBe('DONE');
    expect(jobResult.result.reversedCount).toBe(1);

    const updatedTx = await WalletTransaction.findById(tx._id);
    expect(updatedTx.status).toBe(WALLET_TRANSACTION_STATUS.REVERSED);

    // Balances must remain 0
    const res = await request(app)
      .get('/api/v1/reseller/wallet')
      .set('Authorization', `Bearer ${resellerToken}`);

    expect(res.body.data.balances.pendingBalance).toBe(0);
    expect(res.body.data.balances.availableBalance).toBe(0);
  });
});
