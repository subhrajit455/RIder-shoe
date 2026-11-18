const request = require('supertest');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const mongoose = require('mongoose');

const app = require('../../src/app');
const { env } = require('../../src/config/env');
const { startTestDb, stopTestDb, clearTestDb } = require('../helpers/testDb');
const AdminUser = require('../../src/modules/users/models/adminUser.model');
const Order = require('../../src/modules/orders/models/order.model');
const Shipment = require('../../src/modules/shipping/models/shipment.model');
const shippingService = require('../../src/modules/shipping/shipping.service');
const Settings = require('../../src/modules/settings/models/settings.model');
const {
  ROLES,
  PERMISSIONS,
  TOKEN_AUDIENCE,
  ORDER_STATUS,
  SHIPMENT_STATUS,
  SHIPMENT_PROVIDER,
  PAYMENT_METHOD,
} = require('@younora/shared-constants');

describe('Slice 4: Shipping Operations (Label, Manifest, Pickup Scheduling & Cancellation)', () => {
  let superAdminToken;
  let unauthorizedStaffToken;
  let testOrder;
  let testShipment;

  beforeAll(async () => {
    await startTestDb();
  });

  afterAll(async () => {
    await stopTestDb();
  });

  beforeEach(async () => {
    await clearTestDb();
    await Settings.getSettings();

    const passwordHash = await bcrypt.hash('Admin@123', 10);

    // Super Admin (has all permissions including shipping.manage)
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

    // Unauthorized staff without shipping.manage permission
    const staff = await AdminUser.create({
      name: 'Catalog Staff',
      email: 'catalog.staff@younora.com',
      passwordHash,
      role: ROLES.STAFF,
      permissions: [PERMISSIONS.PRODUCTS_READ],
      isActive: true,
    });
    unauthorizedStaffToken = jwt.sign(
      { sub: staff._id.toString(), role: staff.role },
      env.JWT_ACCESS_SECRET,
      { expiresIn: '1h', audience: TOKEN_AUDIENCE.ADMIN }
    );

    // Create test Order
    testOrder = await Order.create({
      orderNo: 'YNR-2611-00042',
      customer: new mongoose.Types.ObjectId(),
      items: [
        {
          product: new mongoose.Types.ObjectId(),
          variant: new mongoose.Types.ObjectId(),
          name: 'Designer Sherwani',
          sku: 'YNR-SHER-01',
          size: '40',
          color: { name: 'Royal Ivory', hex: '#FFFFF0' },
          batchNo: 'YNR-2611-MEN-001',
          mrp: 6000000,
          sellingPrice: 4500000,
          baseSellingPrice: 4500000,
          qty: 1,
          taxableValue: 4017857,
          gstAmount: 482143,
          lineTotal: 4500000,
        },
      ],
      shippingAddress: {
        name: 'Rahul Khanna',
        phone: '9876543210',
        line1: '12 Marine Drive',
        city: 'Mumbai',
        state: 'Maharashtra',
        pincode: '400020',
        country: 'IN',
      },
      billingAddress: {
        name: 'Rahul Khanna',
        phone: '9876543210',
        line1: '12 Marine Drive',
        city: 'Mumbai',
        state: 'Maharashtra',
        pincode: '400020',
        country: 'IN',
      },
      pricing: {
        itemsTotal: 4500000,
        taxableAmount: 4017857,
        grandTotal: 4500000,
      },
      payment: {
        method: PAYMENT_METHOD.ONLINE,
        status: 'PAID',
      },
      status: ORDER_STATUS.READY_TO_SHIP,
    });

    // Create test Shipment
    testShipment = await Shipment.create({
      order: testOrder._id,
      orderNo: testOrder.orderNo,
      provider: SHIPMENT_PROVIDER.BIGSHIP,
      bigshipOrderId: 'BS-ORD-42',
      awb: 'AWB42424242IN',
      courier: 'Bluedart Express',
      labelUrl: 'https://api.bigship.in/labels/AWB42424242IN.pdf',
      manifestUrl: 'https://api.bigship.in/manifests/AWB42424242IN.pdf',
      status: SHIPMENT_STATUS.CREATED,
    });

    testOrder.shipment = testShipment._id;
    await testOrder.save();
  });

  describe('GET /api/v1/admin/shipments', () => {
    it('returns paginated shipments list with meta', async () => {
      const res = await request(app)
        .get('/api/v1/admin/shipments')
        .set('Authorization', `Bearer ${superAdminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data).toHaveLength(1);
      expect(res.body.data[0].orderNo).toBe('YNR-2611-00042');
      expect(res.body.meta.total).toBe(1);
    });

    it('rejects staff without shipping.manage permission with 403 Forbidden', async () => {
      const res = await request(app)
        .get('/api/v1/admin/shipments')
        .set('Authorization', `Bearer ${unauthorizedStaffToken}`);

      expect(res.status).toBe(403);
    });
  });

  describe('GET /api/v1/admin/shipments/:id', () => {
    it('returns single shipment with populated order information', async () => {
      const res = await request(app)
        .get(`/api/v1/admin/shipments/${testShipment._id}`)
        .set('Authorization', `Bearer ${superAdminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.data.orderNo).toBe('YNR-2611-00042');
      expect(res.body.data.order).toBeTruthy();
      expect(res.body.data.order.orderNo).toBe('YNR-2611-00042');
    });

    it('returns 404 if shipment not found', async () => {
      const nonExistentId = new mongoose.Types.ObjectId();
      const res = await request(app)
        .get(`/api/v1/admin/shipments/${nonExistentId}`)
        .set('Authorization', `Bearer ${superAdminToken}`);

      expect(res.status).toBe(404);
    });
  });

  describe('GET /api/v1/admin/shipments/:id/label', () => {
    it('retrieves label URL for shipment', async () => {
      const res = await request(app)
        .get(`/api/v1/admin/shipments/${testShipment._id}/label`)
        .set('Authorization', `Bearer ${superAdminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.data.labelUrl).toContain('AWB42424242IN.pdf');
    });
  });

  describe('GET /api/v1/admin/shipments/:id/manifest', () => {
    it('retrieves manifest URL for shipment', async () => {
      const res = await request(app)
        .get(`/api/v1/admin/shipments/${testShipment._id}/manifest`)
        .set('Authorization', `Bearer ${superAdminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.data.manifestUrl).toContain('AWB42424242IN.pdf');
    });
  });

  describe('POST /api/v1/admin/shipments/:id/pickup', () => {
    it('schedules courier pickup and updates status to PICKUP_SCHEDULED', async () => {
      shippingService.provider.schedulePickup = jest.fn().mockResolvedValueOnce({
        success: true,
        pickupScheduledAt: new Date(),
        message: 'Pickup scheduled for tomorrow',
      });

      const res = await request(app)
        .post(`/api/v1/admin/shipments/${testShipment._id}/pickup`)
        .set('Authorization', `Bearer ${superAdminToken}`)
        .send({ pickupDate: '2026-11-12', pickupTime: '15:00' });

      expect(res.status).toBe(200);
      expect(res.body.data.status).toBe(SHIPMENT_STATUS.PICKUP_SCHEDULED);
      expect(res.body.data.pickupScheduledAt).toBeTruthy();

      const inDb = await Shipment.findById(testShipment._id);
      expect(inDb.status).toBe(SHIPMENT_STATUS.PICKUP_SCHEDULED);
    });

    it('rejects pickup scheduling when shipment is already in transit', async () => {
      testShipment.status = SHIPMENT_STATUS.IN_TRANSIT;
      await testShipment.save();

      const res = await request(app)
        .post(`/api/v1/admin/shipments/${testShipment._id}/pickup`)
        .set('Authorization', `Bearer ${superAdminToken}`)
        .send({});

      expect(res.status).toBe(400);
      expect(res.body.message).toContain('Cannot schedule pickup');
    });
  });

  describe('POST /api/v1/admin/shipments/:id/cancel', () => {
    it('cancels shipment before dispatch and reverts order status to PACKED', async () => {
      shippingService.provider.cancel = jest.fn().mockResolvedValueOnce({
        success: true,
        cancelledAt: new Date(),
      });

      const res = await request(app)
        .post(`/api/v1/admin/shipments/${testShipment._id}/cancel`)
        .set('Authorization', `Bearer ${superAdminToken}`)
        .send({ reason: 'Customer changed delivery address' });

      expect(res.status).toBe(200);
      expect(res.body.data.status).toBe(SHIPMENT_STATUS.CANCELLED);

      // Verify Order returned to PACKED
      const updatedOrder = await Order.findById(testOrder._id);
      expect(updatedOrder.status).toBe(ORDER_STATUS.PACKED);
    });

    it('rejects cancellation after package has been picked up or dispatched', async () => {
      testShipment.status = SHIPMENT_STATUS.IN_TRANSIT;
      await testShipment.save();

      const res = await request(app)
        .post(`/api/v1/admin/shipments/${testShipment._id}/cancel`)
        .set('Authorization', `Bearer ${superAdminToken}`)
        .send({ reason: 'Try cancel dispatched parcel' });

      expect(res.status).toBe(400);
      expect(res.body.message).toContain('Cannot cancel shipment after dispatch');
    });
  });

  describe('POST /api/v1/admin/orders/:orderNo/shipment/manual-awb', () => {
    it('assigns manual courier, AWB, and tracking URL to order', async () => {
      const res = await request(app)
        .post(`/api/v1/admin/orders/${testOrder.orderNo}/shipment/manual-awb`)
        .set('Authorization', `Bearer ${superAdminToken}`)
        .send({
          courier: 'DTDC Courier',
          awb: 'DTDC12345678',
          trackingUrl: 'https://dtdc.in/track?awb=DTDC12345678',
        });

      expect(res.status).toBe(200);
      expect(res.body.data.shipment.provider).toBe(SHIPMENT_PROVIDER.MANUAL);
      expect(res.body.data.shipment.courier).toBe('DTDC Courier');
      expect(res.body.data.shipment.awb).toBe('DTDC12345678');
      expect(res.body.data.shipment.trackingUrl).toBe('https://dtdc.in/track?awb=DTDC12345678');
    });
  });

  describe('POST /api/v1/admin/orders/:orderNo/shipment/retry', () => {
    it('retries shipment creation handler for order', async () => {
      shippingService.provider.createShipment = jest.fn().mockResolvedValueOnce({
        bigshipOrderId: 'BS-ORD-RETRY',
        awb: 'AWB_RETRY_999',
        courier: 'Delhivery Surface',
        labelUrl: 'https://api.bigship.in/labels/retry.pdf',
        manifestUrl: 'https://api.bigship.in/manifests/retry.pdf',
        charges: { totalCharges: 15000 },
      });

      // Clear existing shipment so retry creates a new one
      await Shipment.deleteMany({});
      testOrder.shipment = null;
      testOrder.status = ORDER_STATUS.CONFIRMED;
      await testOrder.save();

      const res = await request(app)
        .post(`/api/v1/admin/orders/${testOrder.orderNo}/shipment/retry`)
        .set('Authorization', `Bearer ${superAdminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);

      const shipment = await Shipment.findOne({ order: testOrder._id });
      expect(shipment).toBeTruthy();
      expect(shipment.awb).toBe('AWB_RETRY_999');
    });
  });
});
