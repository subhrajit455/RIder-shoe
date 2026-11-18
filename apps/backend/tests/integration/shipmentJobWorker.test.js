const { startTestDb, stopTestDb, clearTestDb } = require('../helpers/testDb');
const jobRunner = require('../../src/core/jobs');
const Job = require('../../src/core/jobs/job.model');
const Order = require('../../src/modules/orders/models/order.model');
const Shipment = require('../../src/modules/shipping/models/shipment.model');
const Customer = require('../../src/modules/users/models/customer.model');
const Audience = require('../../src/modules/catalog/models/audience.model');
const Category = require('../../src/modules/catalog/models/category.model');
const Subcategory = require('../../src/modules/catalog/models/subcategory.model');
const Product = require('../../src/modules/catalog/models/product.model');
const Variant = require('../../src/modules/catalog/models/variant.model');
const Batch = require('../../src/modules/inventory/models/batch.model');
const Settings = require('../../src/modules/settings/models/settings.model');
const checkoutService = require('../../src/modules/checkout/checkout.service');
const shippingService = require('../../src/modules/shipping/shipping.service');
const safeEventBus = require('../../src/core/events/eventBus');
const {
  ORDER_STATUS,
  SHIPMENT_STATUS,
  PAYMENT_METHOD,
  EVENT_NAMES,
  JOB_STATUS,
} = require('@younora/shared-constants');

describe('Slice 3: Asynchronous Shipment Worker, Creation & Idempotency', () => {
  let customer;
  let variant;
  let testOrder;

  beforeAll(async () => {
    await startTestDb();
  });

  afterAll(async () => {
    await stopTestDb();
  });

  beforeEach(async () => {
    await clearTestDb();
    await Settings.getSettings();

    customer = await Customer.create({
      name: 'Ananya Sharma',
      email: 'ananya@example.com',
      passwordHash: 'hash',
      phone: '9876543210',
      isVerified: true,
    });

    const audience = await Audience.create({ name: 'Women', slug: 'women' });
    const category = await Category.create({ name: 'Sarees', slug: 'sarees', audience: audience._id });
    const subcategory = await Subcategory.create({ name: 'Silk', slug: 'silk', category: category._id });

    const product = await Product.create({
      name: 'Banarasi Katan Silk Saree',
      slug: 'banarasi-katan-silk-saree',
      description: 'Handcrafted pure katan silk saree.',
      status: 'ACTIVE',
      audience: audience._id,
      category: category._id,
      subcategory: subcategory._id,
      colors: [{ name: 'Crimson Red', hex: '#DC143C', images: [{ url: 'https://img.com/saree.jpg', publicId: 's1' }] }],
    });

    variant = await Variant.create({
      product: product._id,
      sku: 'YNR-SAR-RED-FS',
      color: { name: 'Crimson Red', hex: '#DC143C' },
      size: 'FS',
      mrp: 3500000,
      basePrice: 2400000,
      sellingPrice: 2400000, // 24,000 INR
      costPrice: 1200000,
      stock: 5,
      reservedStock: 0,
      weightGrams: 850,
      lengthCm: 35,
      breadthCm: 28,
      heightCm: 6,
      isActive: true,
    });

    await Batch.create({
      batchNo: 'YNR-2611-SAR-0001',
      product: product._id,
      receivedOn: new Date(),
      status: 'ACTIVE',
      items: [{ variant: variant._id, qtyReceived: 5, qtyAvailable: 5, qtyReserved: 0, qtySold: 0 }],
    });

    // Place a COD order
    const checkoutRes = await checkoutService.placeOrder({
      customer,
      body: {
        idempotencyKey: 'idemp-shipment-test-1',
        items: [{ variantId: variant._id.toString(), qty: 1 }],
        shippingAddress: {
          name: 'Ananya Sharma',
          phone: '9876543210',
          line1: 'Flat 402, Lotus Towers',
          city: 'Bangalore',
          state: 'Karnataka',
          stateCode: '29',
          pincode: '560001',
          country: 'IN',
        },
        paymentMethod: PAYMENT_METHOD.COD,
      },
    });

    testOrder = checkoutRes.order;
  });

  it('enqueues CREATE_FORWARD_SHIPMENT job on COD order placement and processes it to READY_TO_SHIP', async () => {
    // Verify job was automatically enqueued
    const job = await Job.findOne({ type: 'CREATE_FORWARD_SHIPMENT', idempotencyKey: `shipment-${testOrder.orderNo}` });
    expect(job).toBeTruthy();
    expect(job.status).toBe(JOB_STATUS.PENDING);

    // Mock provider response
    shippingService.provider.createShipment = jest.fn().mockResolvedValueOnce({
      bigshipOrderId: 'BS-YNR-2611-00001',
      awb: 'AWB9876543210IN',
      courier: 'Delhivery Surface',
      labelUrl: 'https://api.bigship.in/labels/AWB9876543210IN.pdf',
      manifestUrl: 'https://api.bigship.in/manifests/AWB9876543210IN.pdf',
      trackingUrl: 'https://bigship.in/track?awb=AWB9876543210IN',
      charges: { freightCharge: 12000, codCharges: 4000, totalCharges: 16000 },
    });

    // Execute job
    await jobRunner.processNextJob();

    // Verify job status
    const updatedJob = await Job.findById(job._id);
    expect(updatedJob.status).toBe(JOB_STATUS.DONE);
    expect(updatedJob.attempts).toBe(1);

    // Verify Shipment record
    const shipment = await Shipment.findOne({ order: testOrder._id });
    expect(shipment).toBeTruthy();
    expect(shipment.awb).toBe('AWB9876543210IN');
    expect(shipment.courier).toBe('Delhivery Surface');
    expect(shipment.status).toBe(SHIPMENT_STATUS.CREATED);
    expect(shipment.weight).toBe(850); // derived from variant
    expect(shipment.charges.totalCharges).toBe(16000);

    // Verify Order was updated to READY_TO_SHIP
    const updatedOrder = await Order.findById(testOrder._id);
    expect(updatedOrder.shipment.toString()).toBe(shipment._id.toString());
    expect(updatedOrder.status).toBe(ORDER_STATUS.READY_TO_SHIP);
    const lastHistory = updatedOrder.statusHistory[updatedOrder.statusHistory.length - 1];
    expect(lastHistory.status).toBe(ORDER_STATUS.READY_TO_SHIP);
    expect(lastHistory.note).toContain('AWB: AWB9876543210IN');
  });

  it('guarantees idempotency: skips duplicate shipment creation if AWB already assigned', async () => {
    // Clear initial enqueued job to test manual job isolation
    await Job.deleteMany({});

    // Create an existing shipment with AWB
    const existing = await Shipment.create({
      order: testOrder._id,
      orderNo: testOrder.orderNo,
      awb: 'AWB_EXISTING_111',
      courier: 'Bluedart Express',
      status: SHIPMENT_STATUS.CREATED,
    });

    shippingService.provider.createShipment = jest.fn();

    // Enqueue manual job
    const job = await jobRunner.enqueue({
      type: 'CREATE_FORWARD_SHIPMENT',
      payload: { orderNo: testOrder.orderNo },
      idempotencyKey: 'manual-duplicate-check',
    });

    await jobRunner.processNextJob();

    const updatedJob = await Job.findById(job._id);
    expect(updatedJob.status).toBe(JOB_STATUS.DONE);

    // Bigship API must NOT have been called
    expect(shippingService.provider.createShipment).not.toHaveBeenCalled();

    // Verify order points to existing shipment
    const updatedOrder = await Order.findById(testOrder._id);
    expect(updatedOrder.shipment.toString()).toBe(existing._id.toString());
  });

  it('retries with exponential backoff on transient provider failure', async () => {
    const job = await Job.findOne({ type: 'CREATE_FORWARD_SHIPMENT', idempotencyKey: `shipment-${testOrder.orderNo}` });

    shippingService.provider.createShipment = jest.fn().mockRejectedValueOnce(new Error('Gateway 504 Timeout'));

    await jobRunner.processNextJob();

    const updatedJob = await Job.findById(job._id);
    expect(updatedJob.status).toBe(JOB_STATUS.PENDING);
    expect(updatedJob.attempts).toBe(1);
    expect(updatedJob.lastError).toBe('Gateway 504 Timeout');
    // Next run scheduled in future
    expect(new Date(updatedJob.runAt).getTime()).toBeGreaterThan(Date.now());
  });

  it('emits shipment.failed event and marks job and shipment FAILED when maxAttempts reached', async () => {
    let failedEventEmitted = false;
    safeEventBus.subscribe(EVENT_NAMES.SHIPMENT_FAILED, (data) => {
      if (data.orderNo === testOrder.orderNo) {
        failedEventEmitted = true;
      }
    });

    // Create job with maxAttempts = 1
    const job = await Job.create({
      type: 'CREATE_FORWARD_SHIPMENT',
      payload: { orderNo: testOrder.orderNo },
      attempts: 0,
      maxAttempts: 1,
      runAt: new Date(Date.now() - 1000),
      status: JOB_STATUS.PENDING,
    });

    shippingService.provider.createShipment = jest.fn().mockRejectedValue(new Error('Persistent API Failure'));

    await jobRunner.executeJob(job);

    expect(job.status).toBe(JOB_STATUS.FAILED);
    expect(job.attempts).toBe(1);
    expect(failedEventEmitted).toBe(true);

    const shipment = await Shipment.findOne({ order: testOrder._id });
    expect(shipment.status).toBe(SHIPMENT_STATUS.FAILED);
  });
});
