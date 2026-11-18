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
const Subcategory = require('../../src/modules/catalog/models/subcategory.model');
const Product = require('../../src/modules/catalog/models/product.model');
const Variant = require('../../src/modules/catalog/models/variant.model');
const Batch = require('../../src/modules/inventory/models/batch.model');
const Order = require('../../src/modules/orders/models/order.model');
const Invoice = require('../../src/modules/orders/models/invoice.model');
const ManualReturn = require('../../src/modules/manualReturns/models/manualReturn.model');
const Review = require('../../src/modules/reviews/models/review.model');
const Enquiry = require('../../src/modules/cms/models/enquiry.model');
const PayoutRequest = require('../../src/modules/reselling/models/payoutRequest.model');
const { expireUnpaidOrdersHandler } = require('../../src/jobs/expireUnpaidOrders.job');
const {
  ROLES,
  TOKEN_AUDIENCE,
  PERMISSIONS,
  PRODUCT_STATUS,
  BATCH_STATUS,
  ORDER_STATUS,
  ORDER_ITEM_STATUS,
  PAYMENT_METHOD,
  PAYMENT_STATUS,
  RESELLER_STATUS,
  CONDITION,
  RETURN_REFUND_MODE,
  RETURN_REASONS,
  REVIEW_STATUS,
  INVOICE_TYPE,
  PAYOUT_STATUS,
} = require('@younora/shared-constants');

jest.setTimeout(60000);

describe('Phase B12 Slice 3-5: Executive Dashboard, Reports Exporters & Jobs Registry', () => {
  let superAdminToken;
  let unauthorizedStaffToken;
  let analystToken;
  let customer1;
  let customer2;
  let reseller;
  let product1;
  let variant1;
  let batch1;

  function createTestOrder(overrides = {}) {
    const { pricing: pricingOverrides, ...otherOverrides } = overrides;
    const itemsTotal = pricingOverrides?.itemsTotal ?? 100000;
    const grandTotal = pricingOverrides?.grandTotal ?? pricingOverrides?.total ?? itemsTotal;
    const taxableAmount = pricingOverrides?.taxableAmount ?? Math.round(grandTotal / 1.12);
    const totalGst = grandTotal - taxableAmount;
    const halfGst = Math.round(totalGst / 2);

    const baseOrder = {
      orderNo: 'YNR-2611-00001',
      customer: customer1._id,
      status: ORDER_STATUS.DELIVERED,
      payment: {
        method: PAYMENT_METHOD.ONLINE,
        status: PAYMENT_STATUS.PAID,
        paidAt: new Date(),
        razorpayOrderId: 'order_mock_test_123',
        razorpayPaymentId: 'pay_mock_test_123',
      },
      shippingAddress: {
        name: 'Priya Sharma',
        phone: '9876543210',
        line1: '123 Fashion Street',
        city: 'Jaipur',
        state: 'Rajasthan',
        pincode: '302001',
        country: 'IN',
      },
      billingAddress: {
        name: 'Priya Sharma',
        phone: '9876543210',
        line1: '123 Fashion Street',
        city: 'Jaipur',
        state: 'Rajasthan',
        pincode: '302001',
        country: 'IN',
      },
      pricing: {
        itemsTotal,
        discount: 0,
        couponCode: null,
        couponDiscount: 0,
        taxableAmount,
        gstTotal: {
          cgst: halfGst,
          sgst: totalGst - halfGst,
          igst: 0,
          total: totalGst,
          isIntraState: true,
        },
        shippingFee: 0,
        codFee: 0,
        roundOff: 0,
        grandTotal,
        ...pricingOverrides,
      },
      items: [
        {
          product: product1._id,
          variant: variant1._id,
          name: 'Royal Silk Anarkali - Red / M',
          sku: variant1.sku,
          color: { name: 'Red', hex: '#FF0000' },
          size: 'M',
          batchNo: batch1.batchNo,
          batch: batch1._id,
          mrp: 150000,
          baseSellingPrice: 100000,
          marginPerUnit: 0,
          sellingPrice: 100000,
          qty: 1,
          discount: 0,
          taxableValue: taxableAmount,
          gstAmount: totalGst,
          lineTotal: grandTotal,
          itemStatus: ORDER_ITEM_STATUS.ACTIVE,
        },
      ],
      ...otherOverrides,
    };

    return Order.create(baseOrder);
  }

  beforeAll(async () => {
    await startTestDb();
  });

  afterAll(async () => {
    await stopTestDb();
  });

  beforeEach(async () => {
    await clearTestDb();

    const passwordHash = await bcrypt.hash('Admin@123', 10);

    // 1. Super Admin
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

    // 2. Staff without reports.read
    const unauthorizedStaff = await AdminUser.create({
      name: 'Auditor',
      email: 'auditor@younora.com',
      passwordHash,
      role: ROLES.STAFF,
      permissions: [PERMISSIONS.AUDIT_READ],
      isActive: true,
    });
    unauthorizedStaffToken = jwt.sign(
      { sub: unauthorizedStaff._id.toString(), role: unauthorizedStaff.role },
      env.JWT_ACCESS_SECRET,
      { expiresIn: '1h', audience: TOKEN_AUDIENCE.ADMIN }
    );

    // 3. Analyst with reports.read and inventory.view-cost
    const analyst = await AdminUser.create({
      name: 'BI Analyst',
      email: 'analyst@younora.com',
      passwordHash,
      role: ROLES.STAFF,
      permissions: [PERMISSIONS.REPORTS_READ, PERMISSIONS.INVENTORY_VIEW_COST],
      isActive: true,
    });
    analystToken = jwt.sign(
      { sub: analyst._id.toString(), role: analyst.role, permissions: analyst.permissions },
      env.JWT_ACCESS_SECRET,
      { expiresIn: '1h', audience: TOKEN_AUDIENCE.ADMIN }
    );

    // 4. Customers & Reseller
    customer1 = await Customer.create({
      name: 'Priya Sharma',
      email: 'priya@example.com',
      phone: '9876543210',
      passwordHash,
      isVerified: true,
    });

    customer2 = await Customer.create({
      name: 'Vikram Mehta',
      email: 'vikram@example.com',
      phone: '9123456789',
      passwordHash,
      isVerified: true,
    });

    reseller = await Customer.create({
      name: 'Rahul Reseller',
      email: 'rahul@reseller.com',
      phone: '9811122233',
      passwordHash,
      isVerified: true,
      resellerStatus: RESELLER_STATUS.APPROVED,
      resellerCode: 'RSL-2611-0001',
    });

    // 5. Taxonomy & Catalog
    const audience = await Audience.create({ name: 'Women', slug: 'women' });
    const category = await Category.create({
      name: 'Festive Wear',
      slug: 'festive-wear',
      audience: audience._id,
    });
    const subcategory = await Subcategory.create({
      name: 'Anarkalis',
      slug: 'anarkalis',
      category: category._id,
    });

    product1 = await Product.create({
      name: 'Royal Silk Anarkali',
      slug: 'royal-silk-anarkali',
      skuPrefix: 'RSA',
      audience: audience._id,
      category: category._id,
      subcategory: subcategory._id,
      description: 'Luxury handcrafted festive silk suit.',
      status: PRODUCT_STATUS.ACTIVE,
      colors: [
        {
          name: 'Red',
          hex: '#FF0000',
          images: [{ url: 'https://img.com/red.jpg', publicId: 'r1' }],
        },
      ],
      totalStock: 50,
    });

    variant1 = await Variant.create({
      product: product1._id,
      sku: 'RSA-RED-M',
      color: { name: 'Red', hex: '#FF0000' },
      size: 'M',
      costPrice: 50000, // ₹500
      mrp: 150000,
      sellingPrice: 100000,
      stock: 3, // Low stock <= 5
      isActive: true,
    });

    batch1 = await Batch.create({
      batchNo: 'YNR-2611-WMN-0001',
      product: product1._id,
      supplier: { name: 'Jaipur Silk Mills', ref: 'PO-01' },
      receivedOn: new Date(),
      status: BATCH_STATUS.ACTIVE,
      costPerUnit: 50000,
      items: [
        {
          variant: variant1._id,
          qtyReceived: 50,
          qtyAvailable: 3,
          qtyReserved: 0,
          qtySold: 47,
          qtyReturned: 0,
          qtyDamaged: 0,
          costPerUnit: 50000,
        },
      ],
    });

    // 6. Seeded Orders Dataset (§17 B12 Gate)
    // Order 1: Delivered online order (₹1,000 = 100000 paise)
    const o1 = await createTestOrder({
      orderNo: 'YNR-2611-00001',
      customer: customer1._id,
      status: ORDER_STATUS.DELIVERED,
      pricing: { itemsTotal: 100000, grandTotal: 100000 },
    });

    // Order 2: Delivered COD order (₹1,500 = 150000 paise)
    const o2 = await createTestOrder({
      orderNo: 'YNR-2611-00002',
      customer: customer2._id,
      status: ORDER_STATUS.DELIVERED,
      payment: {
        method: PAYMENT_METHOD.COD,
        status: PAYMENT_STATUS.COD_COLLECTED,
      },
      pricing: { itemsTotal: 150000, grandTotal: 150000 },
    });

    // Order 3: Shipped online order (₹2,000 = 200000 paise)
    await createTestOrder({
      orderNo: 'YNR-2611-00003',
      customer: customer1._id,
      status: ORDER_STATUS.SHIPPED,
      pricing: { itemsTotal: 200000, grandTotal: 200000 },
    });

    // Order 4: Cancelled order (₹3,000 = 300000 paise) -> excluded from gross/net sales
    await createTestOrder({
      orderNo: 'YNR-2611-00004',
      customer: customer2._id,
      status: ORDER_STATUS.CANCELLED,
      pricing: { itemsTotal: 300000, grandTotal: 300000 },
    });

    // Order 5: Delivered Reseller Order (₹1,200 = 120000 paise, margin ₹200 = 20000 paise)
    await createTestOrder({
      orderNo: 'YNR-2611-00005',
      customer: customer1._id,
      status: ORDER_STATUS.DELIVERED,
      reselling: {
        isResellerOrder: true,
        reseller: reseller._id,
      },
      pricing: { itemsTotal: 120000, grandTotal: 120000 },
      items: [
        {
          product: product1._id,
          variant: variant1._id,
          name: 'Royal Silk Anarkali - Red / M',
          sku: variant1.sku,
          color: { name: 'Red', hex: '#FF0000' },
          size: 'M',
          batchNo: batch1.batchNo,
          batch: batch1._id,
          mrp: 150000,
          baseSellingPrice: 100000,
          marginPerUnit: 20000,
          sellingPrice: 120000,
          qty: 1,
          discount: 0,
          taxableValue: 107143,
          gstAmount: 12857,
          lineTotal: 120000,
          itemStatus: ORDER_ITEM_STATUS.ACTIVE,
        },
      ],
    });

    // 7. Manual Return: ₹500 (50000 paise) refund on Order 1
    await ManualReturn.create({
      returnNo: 'RET-2611-0001',
      order: o1._id,
      orderNo: o1.orderNo,
      customer: customer1._id,
      items: [
        {
          product: product1._id,
          variant: variant1._id,
          batch: batch1._id,
          batchNo: batch1.batchNo,
          sku: variant1.sku,
          name: variant1.sku,
          qty: 1,
          condition: CONDITION.RESELLABLE,
          reason: RETURN_REASONS.WRONG_SIZE,
          itemPrice: 100000,
          itemRefundAmount: 50000,
          restocked: true,
        },
      ],
      refund: {
        mode: RETURN_REFUND_MODE.RAZORPAY,
        amount: 50000,
        status: 'PROCESSED',
      },
    });

    // 8. Tax Invoices
    await Invoice.create({
      number: 'INV/2627/00001',
      financialYear: '2026-2027',
      type: INVOICE_TYPE.INTERNAL,
      order: o1._id,
      orderNo: o1.orderNo,
      issuedTo: {
        name: 'Priya Sharma',
        line1: '123 Palace Road',
        city: 'Jaipur',
        state: 'Rajasthan',
        stateCode: '08',
        pincode: '302001',
      },
      totals: {
        taxableAmount: 89286,
        cgst: 5357,
        sgst: 5357,
        igst: 0,
        totalGst: 10714,
        grandTotal: 100000,
      },
    });

    await Invoice.create({
      number: 'INV/2627/00002',
      financialYear: '2026-2027',
      type: INVOICE_TYPE.INTERNAL,
      order: o2._id,
      orderNo: o2.orderNo,
      issuedTo: {
        name: 'Vikram Mehta',
        line1: '456 Marine Drive',
        city: 'Mumbai',
        state: 'Maharashtra',
        stateCode: '27',
        pincode: '400020',
      },
      totals: {
        taxableAmount: 133929,
        cgst: 0,
        sgst: 0,
        igst: 16071,
        totalGst: 16071,
        grandTotal: 150000,
      },
    });

    // 9. Operational health records
    await Review.create({
      customer: customer1._id,
      product: product1._id,
      order: o1._id,
      rating: 4,
      comment: 'Held review waiting for moderation approval.',
      status: REVIEW_STATUS.PENDING,
    });

    await Enquiry.create({
      name: 'Sneha Roy',
      email: 'sneha@example.com',
      message: 'Interested in bridal collection.',
      status: 'NEW',
    });

    await PayoutRequest.create({
      payoutNo: 'PAY-2611-0001',
      reseller: reseller._id,
      amount: 50000, // ₹500 payout requested
      status: PAYOUT_STATUS.REQUESTED,
      payoutDetails: { mode: 'UPI', upiId: 'rahul@upi' },
    });
  });

  describe('Executive Dashboard Analytics (Phase B12 Gate Reconcilation)', () => {
    it('blocks unauthorized staff from viewing dashboard KPIs', async () => {
      const unauthorizedRes = await request(app)
        .get('/api/v1/admin/dashboard/summary')
        .set('Authorization', `Bearer ${unauthorizedStaffToken}`);

      expect(unauthorizedRes.status).toBe(403);

      const superRes = await request(app)
        .get('/api/v1/admin/dashboard/summary')
        .set('Authorization', `Bearer ${superAdminToken}`);

      expect(superRes.status).toBe(200);
    });

    it('reconciles dashboard KPIs strictly with raw seeded dataset', async () => {
      const res = await request(app)
        .get('/api/v1/admin/dashboard/summary')
        .set('Authorization', `Bearer ${analystToken}`)
        .query({ period: '7d' });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      const data = res.body.data;

      // 1. Sales Reconcilation
      // Qualifying orders = Order 1 (1000) + Order 2 (1500) + Order 3 (2000) + Order 5 (1200) = ₹5,700 (570000 paise)
      // Cancelled Order 4 is excluded!
      expect(data.sales.grossSales).toBe(570000);
      expect(data.sales.totalRefunds).toBe(50000); // ₹500 from ManualReturn
      expect(data.sales.netSales).toBe(520000); // 570000 - 50000 = ₹5,200
      expect(data.sales.ordersCount).toBe(4);
      expect(data.sales.aov).toBe(Math.round(570000 / 4)); // 142500 paise = ₹1,425

      // 2. Order Pipeline Reconcilation
      expect(data.pipeline.DELIVERED).toBe(3); // Order 1, 2, 5
      expect(data.pipeline.SHIPPED).toBe(1); // Order 3
      expect(data.pipeline.CANCELLED).toBe(1); // Order 4

      // 3. Payment Method Split
      // Online: Order 1 (1000) + Order 3 (2000) + Order 5 (1200) = 3 orders, ₹4,200 (420000 paise)
      // COD: Order 2 = 1 order, ₹1,500 (150000 paise)
      expect(data.paymentSplit.online.count).toBe(3);
      expect(data.paymentSplit.online.revenue).toBe(420000);
      expect(data.paymentSplit.cod.count).toBe(1);
      expect(data.paymentSplit.cod.revenue).toBe(150000);

      // 4. Inventory Health Alerts
      expect(data.inventory.lowStockCount).toBe(1); // variant1 has stock 3 <= 5
      expect(data.inventory.outOfStockCount).toBe(0);

      // 5. Moderation Queue Counts
      expect(data.moderation.pendingReviewsCount).toBe(1);
      expect(data.moderation.unreadEnquiriesCount).toBe(1);

      // 6. Reselling KPIs
      expect(data.reselling.ordersCount).toBe(1); // Order 5
      expect(data.reselling.grossResellingSales).toBe(120000); // ₹1,200
      expect(data.reselling.totalResellerMargin).toBe(20000); // ₹200
      expect(data.reselling.pendingPayoutsCount).toBe(1);
      expect(data.reselling.pendingPayoutsAmount).toBe(50000); // ₹500
    });
  });

  describe('Business & Tax Reports Exporters', () => {
    it('generates Sales Register Report in JSON and CSV formats', async () => {
      // JSON format
      const jsonRes = await request(app)
        .get('/api/v1/admin/reports/sales')
        .set('Authorization', `Bearer ${analystToken}`);

      expect(jsonRes.status).toBe(200);
      expect(jsonRes.body.data.rows.length).toBe(4);
      expect(jsonRes.body.data.columns.length).toBeGreaterThan(5);

      // CSV format
      const csvRes = await request(app)
        .get('/api/v1/admin/reports/sales')
        .set('Authorization', `Bearer ${analystToken}`)
        .query({ format: 'csv' });

      expect(csvRes.status).toBe(200);
      expect(csvRes.header['content-type']).toMatch(/text\/csv/);
      expect(csvRes.header['content-disposition']).toMatch(/attachment; filename=/);
      expect(csvRes.text).toContain('"Order Number"');
      expect(csvRes.text).toContain('YNR-2611-00001');
    });

    it('generates GST Tax Invoices Register Report in JSON and CSV', async () => {
      const res = await request(app)
        .get('/api/v1/admin/reports/gst-invoices')
        .set('Authorization', `Bearer ${analystToken}`);

      expect(res.status).toBe(200);
      expect(res.body.data.rows.length).toBe(2);
      expect(res.body.data.rows[0].invoiceNo).toBe('INV/2627/00002');
      expect(res.body.data.rows[1].invoiceNo).toBe('INV/2627/00001');

      const csvRes = await request(app)
        .get('/api/v1/admin/reports/gst-invoices')
        .set('Authorization', `Bearer ${analystToken}`)
        .query({ format: 'csv' });

      expect(csvRes.status).toBe(200);
      expect(csvRes.text).toContain('INV/2627/00001');
      expect(csvRes.text).toContain('"Place of Supply (State)"');
    });

    it('generates Batch-wise inventory report and enforces inventory.view-cost permission on costPerUnit', async () => {
      // Analyst has inventory.view-cost: costPerUnit should be included
      const analystRes = await request(app)
        .get('/api/v1/admin/reports/batch-wise')
        .set('Authorization', `Bearer ${analystToken}`);

      expect(analystRes.status).toBe(200);
      expect(analystRes.body.data[0].costPerUnit).toBe(50000);
      expect(analystRes.body.data[0].supplier.name).toBe('Jaipur Silk Mills');

      // CSV export
      const csvRes = await request(app)
        .get('/api/v1/admin/reports/batch-wise')
        .set('Authorization', `Bearer ${analystToken}`)
        .query({ format: 'csv' });

      expect(csvRes.status).toBe(200);
      expect(csvRes.header['content-type']).toMatch(/text\/csv/);
      expect(csvRes.text).toContain('YNR-2611-WMN-0001');

      // Staff without inventory.view-cost
      const basicReportsStaff = await AdminUser.create({
        name: 'Basic Staff',
        email: 'basic@younora.com',
        passwordHash: 'hash',
        role: ROLES.STAFF,
        permissions: [PERMISSIONS.REPORTS_READ],
        isActive: true,
      });
      const basicStaffToken = jwt.sign(
        { sub: basicReportsStaff._id.toString(), role: basicReportsStaff.role, permissions: basicReportsStaff.permissions },
        env.JWT_ACCESS_SECRET,
        { expiresIn: '1h', audience: TOKEN_AUDIENCE.ADMIN }
      );

      const basicRes = await request(app)
        .get('/api/v1/admin/reports/batch-wise')
        .set('Authorization', `Bearer ${basicStaffToken}`);

      expect(basicRes.status).toBe(200);
      expect(basicRes.body.data[0].costPerUnit).toBeUndefined();
      expect(basicRes.body.data[0].supplier).toBeUndefined();
    });

    it('generates Manual Returns report in JSON and CSV', async () => {
      const res = await request(app)
        .get('/api/v1/admin/reports/manual-returns')
        .set('Authorization', `Bearer ${analystToken}`);

      expect(res.status).toBe(200);
      expect(res.body.data.rows.length).toBe(1);
      expect(res.body.data.rows[0].returnNo).toBe('RET-2611-0001');
      expect(res.body.data.rows[0].refundAmount).toBe('500.00');
    });

    it('generates Reselling and Customers reports', async () => {
      const resellingRes = await request(app)
        .get('/api/v1/admin/reports/reselling')
        .set('Authorization', `Bearer ${analystToken}`);

      expect(resellingRes.status).toBe(200);
      expect(resellingRes.body.data.rows.length).toBe(1);
      expect(resellingRes.body.data.rows[0].resellerCode).toBe('RSL-2611-0001');

      const customersRes = await request(app)
        .get('/api/v1/admin/reports/customers')
        .set('Authorization', `Bearer ${analystToken}`);

      expect(customersRes.status).toBe(200);
      expect(customersRes.body.data.rows.length).toBeGreaterThanOrEqual(3);
    });
  });

  describe('Scheduled Background Jobs (§17 B12)', () => {
    it('EXPIRE_UNPAID_ORDERS cancels orders stuck in PENDING_PAYMENT past expiry window', async () => {
      // Create pending order created 45 minutes ago
      const expiredTime = new Date(Date.now() - 45 * 60 * 1000);
      const pendingOrder = await createTestOrder({
        orderNo: 'YNR-2611-EXPIRE-1',
        status: ORDER_STATUS.PENDING_PAYMENT,
        createdAt: expiredTime,
      });

      // Execute job with 30m window
      const result = await expireUnpaidOrdersHandler({ expiryWindowMinutes: 30 });

      expect(result.expiredCount).toBe(1);
      expect(result.cancelledOrderNos).toContain(pendingOrder.orderNo);

      // Verify order cancelled in DB
      const updatedOrder = await Order.findById(pendingOrder._id);
      expect(updatedOrder.status).toBe(ORDER_STATUS.CANCELLED);

      // Idempotency: running again cancels 0 orders
      const rerun = await expireUnpaidOrdersHandler({ expiryWindowMinutes: 30 });
      expect(rerun.expiredCount).toBe(0);
    });
  });
});

