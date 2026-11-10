const request = require('supertest');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const mongoose = require('mongoose');

const app = require('../../src/app');
const { env } = require('../../src/config/env');
const { startTestDb, stopTestDb, clearTestDb } = require('../helpers/testDb');
const AdminUser = require('../../src/modules/users/models/adminUser.model');
const Customer = require('../../src/modules/users/models/customer.model');
const Order = require('../../src/modules/orders/models/order.model');
const Payment = require('../../src/modules/payments/models/payment.model');
const Shipment = require('../../src/modules/shipping/models/shipment.model');
const shippingService = require('../../src/modules/shipping/shipping.service');
const Settings = require('../../src/modules/settings/models/settings.model');
const safeEventBus = require('../../src/core/events/eventBus');
const {
  ROLES,
  TOKEN_AUDIENCE,
  ORDER_STATUS,
  SHIPMENT_STATUS,
  SHIPMENT_PROVIDER,
  PAYMENT_METHOD,
  PAYMENT_STATUS,
  EVENT_NAMES,
} = require('@younora/shared-constants');

describe('Slice 5: Tracking (Webhook, Sync), Status Machine & COD Reconciliation', () => {
  let superAdminToken;
  let customerAToken;
  let customerBToken;
  let customerA;
  let customerB;
  let codOrder;
  let codShipment;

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

    customerA = await Customer.create({
      name: 'Pooja Hegde',
      email: 'pooja@example.com',
      passwordHash,
      phone: '9876543201',
      isVerified: true,
    });
    customerAToken = jwt.sign(
      { sub: customerA._id.toString(), role: 'CUSTOMER' },
      env.JWT_ACCESS_SECRET,
      { expiresIn: '1h', audience: TOKEN_AUDIENCE.CUSTOMER }
    );

    customerB = await Customer.create({
      name: 'Rohan Mehra',
      email: 'rohan@example.com',
      passwordHash,
      phone: '9876543202',
      isVerified: true,
    });
    customerBToken = jwt.sign(
      { sub: customerB._id.toString(), role: 'CUSTOMER' },
      env.JWT_ACCESS_SECRET,
      { expiresIn: '1h', audience: TOKEN_AUDIENCE.CUSTOMER }
    );

    // Create COD order in READY_TO_SHIP status
    codOrder = await Order.create({
      orderNo: 'YNR-2611-00099',
      customer: customerA._id,
      items: [
        {
          product: new mongoose.Types.ObjectId(),
          variant: new mongoose.Types.ObjectId(),
          name: 'Handwoven Banarasi Dupatta',
          sku: 'YNR-DUP-01',
          size: 'FS',
          color: { name: 'Emerald Green', hex: '#50C878' },
          batchNo: 'YNR-2611-DUP-001',
          mrp: 1500000,
          sellingPrice: 1200000, // 12,000 INR = 1200000 paise
          baseSellingPrice: 1200000,
          qty: 1,
          taxableValue: 1071429,
          gstAmount: 128571,
          lineTotal: 1200000,
        },
      ],
      shippingAddress: {
        name: 'Pooja Hegde',
        phone: '9876543201',
        line1: 'B-204, Sea Green Apartments',
        city: 'Mumbai',
        state: 'Maharashtra',
        pincode: '400050',
        country: 'IN',
      },
      billingAddress: {
        name: 'Pooja Hegde',
        phone: '9876543201',
        line1: 'B-204, Sea Green Apartments',
        city: 'Mumbai',
        state: 'Maharashtra',
        pincode: '400050',
        country: 'IN',
      },
      pricing: {
        itemsTotal: 1200000,
        taxableAmount: 1071429,
        grandTotal: 1200000,
      },
      payment: {
        method: PAYMENT_METHOD.COD,
        status: PAYMENT_STATUS.COD_PENDING,
      },
      status: ORDER_STATUS.READY_TO_SHIP,
    });

    await Payment.create({
      order: codOrder._id,
      orderNo: codOrder.orderNo,
      method: PAYMENT_METHOD.COD,
      provider: 'COD',
      amount: codOrder.pricing.grandTotal,
      currency: 'INR',
      status: 'CREATED',
    });

    codShipment = await Shipment.create({
      order: codOrder._id,
      orderNo: codOrder.orderNo,
      provider: SHIPMENT_PROVIDER.BIGSHIP,
      bigshipOrderId: 'BS-ORD-99',
      awb: 'AWB999888777IN',
      courier: 'Bluedart Express',
      status: SHIPMENT_STATUS.CREATED,
    });

    codOrder.shipment = codShipment._id;
    await codOrder.save();
  });

  describe('POST /api/v1/webhooks/bigship', () => {
    it('rejects webhook with invalid or missing secret with 401 Unauthorized', async () => {
      const res = await request(app)
        .post('/api/v1/webhooks/bigship')
        .set('x-bigship-secret', 'wrong_secret')
        .send({
          data: { awb_number: 'AWB999888777IN', current_status: 'IN_TRANSIT' },
        });

      expect(res.status).toBe(401);
      expect(res.body.message).toContain('Invalid Bigship webhook');
    });

    it('transitions order to SHIPPED and emits order.shipped when status is IN_TRANSIT', async () => {
      let eventEmitted = false;
      safeEventBus.subscribe(EVENT_NAMES.ORDER_SHIPPED, (data) => {
        if (data.orderNo === codOrder.orderNo) eventEmitted = true;
      });

      const res = await request(app)
        .post('/api/v1/webhooks/bigship')
        .set('x-bigship-secret', env.BIGSHIP_WEBHOOK_SECRET)
        .send({
          event: 'shipment.status_updated',
          data: {
            awb_number: 'AWB999888777IN',
            current_status: 'IN_TRANSIT',
            status_description: 'Package departed Delhi sorting hub',
            location: 'Delhi',
            timestamp: new Date().toISOString(),
          },
        });

      expect(res.status).toBe(200);
      expect(res.body.data.status).toBe(SHIPMENT_STATUS.IN_TRANSIT);

      const orderInDb = await Order.findById(codOrder._id);
      expect(orderInDb.status).toBe(ORDER_STATUS.SHIPPED);
      expect(eventEmitted).toBe(true);
    });

    it('transitions order to OUT_FOR_DELIVERY when status is OUT_FOR_DELIVERY', async () => {
      // First put order into SHIPPED
      codOrder.status = ORDER_STATUS.SHIPPED;
      await codOrder.save();
      codShipment.status = SHIPMENT_STATUS.IN_TRANSIT;
      await codShipment.save();

      let ofdEventEmitted = false;
      safeEventBus.subscribe(EVENT_NAMES.ORDER_OUT_FOR_DELIVERY, (data) => {
        if (data.orderNo === codOrder.orderNo) ofdEventEmitted = true;
      });

      const res = await request(app)
        .post('/api/v1/webhooks/bigship')
        .set('x-bigship-secret', env.BIGSHIP_WEBHOOK_SECRET)
        .send({
          data: {
            awb_number: 'AWB999888777IN',
            current_status: 'OFD',
            status_description: 'Out for delivery with rider',
            location: 'Mumbai Hub',
          },
        });

      expect(res.status).toBe(200);
      expect(res.body.data.status).toBe(SHIPMENT_STATUS.OUT_FOR_DELIVERY);

      const orderInDb = await Order.findById(codOrder._id);
      expect(orderInDb.status).toBe(ORDER_STATUS.OUT_FOR_DELIVERY);
      expect(ofdEventEmitted).toBe(true);
    });

    it('RECONCILES COD: transitions order to DELIVERED and marks COD_COLLECTED on delivery', async () => {
      codOrder.status = ORDER_STATUS.OUT_FOR_DELIVERY;
      await codOrder.save();

      let deliveredEventEmitted = false;
      safeEventBus.subscribe(EVENT_NAMES.ORDER_DELIVERED, (data) => {
        if (data.orderNo === codOrder.orderNo) deliveredEventEmitted = true;
      });

      const deliveryTime = new Date('2026-11-10T14:30:00Z');

      const res = await request(app)
        .post('/api/v1/webhooks/bigship')
        .set('x-bigship-secret', env.BIGSHIP_WEBHOOK_SECRET)
        .send({
          data: {
            awb_number: 'AWB999888777IN',
            current_status: 'DELIVERED',
            status_description: 'Delivered to Pooja Hegde',
            location: 'Mumbai',
            timestamp: deliveryTime.toISOString(),
          },
        });

      expect(res.status).toBe(200);
      expect(res.body.data.status).toBe(SHIPMENT_STATUS.DELIVERED);

      // Verify Order status DELIVERED
      const orderInDb = await Order.findById(codOrder._id);
      expect(orderInDb.status).toBe(ORDER_STATUS.DELIVERED);
      expect(deliveredEventEmitted).toBe(true);

      // CRITICAL: COD RECONCILIATION
      expect(orderInDb.payment.status).toBe(PAYMENT_STATUS.COD_COLLECTED);
      expect(orderInDb.payment.paidAt).toBeTruthy();

      // Verify Payment record updated to CAPTURED
      const paymentInDb = await Payment.findOne({ order: codOrder._id });
      expect(paymentInDb.status).toBe('CAPTURED');
      expect(paymentInDb.paidAt).toBeTruthy();
    });

    it('transitions order to RTO when shipment status is RTO_INITIATED', async () => {
      codOrder.status = ORDER_STATUS.SHIPPED;
      await codOrder.save();

      const res = await request(app)
        .post('/api/v1/webhooks/bigship')
        .set('x-bigship-secret', env.BIGSHIP_WEBHOOK_SECRET)
        .send({
          data: {
            awb_number: 'AWB999888777IN',
            current_status: 'RTO_INITIATED',
            status_description: 'Customer rejected COD parcel',
            location: 'Mumbai Hub',
          },
        });

      expect(res.status).toBe(200);
      expect(res.body.data.status).toBe(SHIPMENT_STATUS.RTO_INITIATED);

      const orderInDb = await Order.findById(codOrder._id);
      expect(orderInDb.status).toBe(ORDER_STATUS.RTO);
    });

    it('handles webhook with unknown AWB safely without crashing', async () => {
      const res = await request(app)
        .post('/api/v1/webhooks/bigship')
        .set('x-bigship-secret', env.BIGSHIP_WEBHOOK_SECRET)
        .send({
          data: {
            awb_number: 'AWB_UNKNOWN_99999',
            current_status: 'IN_TRANSIT',
          },
        });

      expect(res.status).toBe(200);
      expect(res.body.data.ignored).toBe(true);
      expect(res.body.data.reason).toBe('Shipment not found');
    });
  });

  describe('POST /api/v1/admin/shipments/:id/force-sync', () => {
    it('forces live status sync via provider and updates order', async () => {
      shippingService.provider.track = jest.fn().mockResolvedValueOnce({
        status: SHIPMENT_STATUS.IN_TRANSIT,
        rawStatus: 'IN_TRANSIT',
        trackingEvents: [
          {
            status: SHIPMENT_STATUS.IN_TRANSIT,
            activity: 'Sorted at regional hub',
            location: 'Bhiwandi Hub',
            timestamp: new Date(),
          },
        ],
      });

      const res = await request(app)
        .post(`/api/v1/admin/shipments/${codShipment._id}/force-sync`)
        .set('Authorization', `Bearer ${superAdminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.data.status).toBe(SHIPMENT_STATUS.IN_TRANSIT);
      expect(res.body.data.trackingEvents).toHaveLength(1);

      const orderInDb = await Order.findById(codOrder._id);
      expect(orderInDb.status).toBe(ORDER_STATUS.SHIPPED);
    });
  });

  describe('GET /api/v1/orders/:orderNo/track', () => {
    it('allows customer to view tracking details of their own order', async () => {
      const res = await request(app)
        .get(`/api/v1/orders/${codOrder.orderNo}/track`)
        .set('Authorization', `Bearer ${customerAToken}`);

      expect(res.status).toBe(200);
      expect(res.body.data.orderNo).toBe(codOrder.orderNo);
      expect(res.body.data.awb).toBe('AWB999888777IN');
      expect(res.body.data.courier).toBe('Bluedart Express');
    });

    it('blocks other customer from viewing tracking details with 403 Forbidden', async () => {
      const res = await request(app)
        .get(`/api/v1/orders/${codOrder.orderNo}/track`)
        .set('Authorization', `Bearer ${customerBToken}`);

      expect(res.status).toBe(403);
    });
  });
});

