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
const ResellerShare = require('../../src/modules/pricing/models/resellerShare.model');
const WalletTransaction = require('../../src/modules/reselling/models/walletTransaction.model');
const PayoutRequest = require('../../src/modules/reselling/models/payoutRequest.model');
const AuditLog = require('../../src/modules/audit/models/auditLog.model');
const {
  ROLES,
  TOKEN_AUDIENCE,
  PRODUCT_STATUS,
  BATCH_STATUS,
  ORDER_STATUS,
  PAYMENT_METHOD,
  PAYMENT_STATUS,
  WALLET_TRANSACTION_TYPE,
  WALLET_TRANSACTION_STATUS,
  PAYOUT_STATUS,
  PERMISSIONS,
  RESELLER_STATUS,
} = require('@younora/shared-constants');

describe('Phase R6: Admin APIs, Reports & Hardening Integration', () => {
  let _superAdmin;
  let resellerManager;
  let resellerManagerToken;
  let reportsViewerToken;
  let unauthorizedStaffToken;

  let resellerA;
  let resellerAToken;
  let resellerB;
  let resellerBToken;
  let resellerC;

  let product;
  let variant;
  let batch;
  let shareA;

  beforeAll(async () => {
    await startTestDb();
    await clearTestDb();

    const passwordHash = await bcrypt.hash('Password@123', 10);

    _superAdmin = await AdminUser.create({
      name: 'Super Admin R6',
      email: 'superadmin_r6@younora.com',
      passwordHash,
      role: ROLES.SUPER_ADMIN,
      permissions: Object.values(PERMISSIONS),
    });

    resellerManager = await AdminUser.create({
      name: 'Reseller Admin',
      email: 'reseller_mgr_r6@younora.com',
      passwordHash,
      role: ROLES.STAFF,
      permissions: [
        PERMISSIONS.RESELLERS_MANAGE,
        PERMISSIONS.PAYOUTS_MANAGE,
        PERMISSIONS.PRODUCTS_WRITE,
        PERMISSIONS.REPORTS_READ,
      ],
    });
    resellerManagerToken = jwt.sign(
      { sub: resellerManager._id.toString(), role: resellerManager.role, aud: TOKEN_AUDIENCE.ADMIN },
      env.JWT_ACCESS_SECRET,
      { expiresIn: '1h' }
    );

    const reportsViewer = await AdminUser.create({
      name: 'Reports Analyst',
      email: 'reports_r6@younora.com',
      passwordHash,
      role: ROLES.STAFF,
      permissions: [PERMISSIONS.REPORTS_READ],
    });
    reportsViewerToken = jwt.sign(
      { sub: reportsViewer._id.toString(), role: reportsViewer.role, aud: TOKEN_AUDIENCE.ADMIN },
      env.JWT_ACCESS_SECRET,
      { expiresIn: '1h' }
    );

    const unauthorizedStaff = await AdminUser.create({
      name: 'No Perms Staff',
      email: 'noperms_r6@younora.com',
      passwordHash,
      role: ROLES.STAFF,
      permissions: [PERMISSIONS.PRODUCTS_READ],
    });
    unauthorizedStaffToken = jwt.sign(
      { sub: unauthorizedStaff._id.toString(), role: unauthorizedStaff.role, aud: TOKEN_AUDIENCE.ADMIN },
      env.JWT_ACCESS_SECRET,
      { expiresIn: '1h' }
    );

    const customerPasswordHash = await bcrypt.hash('Customer@123', 10);

    resellerA = await Customer.create({
      name: 'Aanya Couture',
      email: 'aanya_r6@example.com',
      phone: '9876543210',
      passwordHash: customerPasswordHash,
      isVerified: true,
      resellerStatus: RESELLER_STATUS.APPROVED,
      resellerCode: 'AANYA01',
      kyc: {
        panNumber: 'ABCDE1234F',
        status: 'VERIFIED',
        submittedAt: new Date(),
        verifiedAt: new Date(),
      },
    });
    resellerAToken = jwt.sign(
      { sub: resellerA._id.toString(), role: 'CUSTOMER', aud: TOKEN_AUDIENCE.CUSTOMER },
      env.JWT_ACCESS_SECRET,
      { expiresIn: '1h' }
    );

    resellerB = await Customer.create({
      name: 'Bhavna Designs',
      email: 'bhavna_r6@example.com',
      phone: '9876543211',
      passwordHash: customerPasswordHash,
      isVerified: true,
      resellerStatus: RESELLER_STATUS.APPROVED,
      resellerCode: 'BHAVN02',
      kyc: {
        panNumber: 'FGHIJ5678K',
        status: 'PENDING',
        submittedAt: new Date(),
      },
    });
    resellerBToken = jwt.sign(
      { sub: resellerB._id.toString(), role: 'CUSTOMER', aud: TOKEN_AUDIENCE.CUSTOMER },
      env.JWT_ACCESS_SECRET,
      { expiresIn: '1h' }
    );

    resellerC = await Customer.create({
      name: 'Chitra Boutique',
      email: 'chitra_r6@example.com',
      phone: '9876543212',
      passwordHash: customerPasswordHash,
      isVerified: true,
      resellerStatus: RESELLER_STATUS.PENDING,
      kyc: {
        panNumber: 'KLMNO9012P',
        status: 'NOT_SUBMITTED',
      },
    });

    // Seed catalog
    const audience = await Audience.create({ name: 'Women R6', slug: 'women-r6', code: 'W-R6' });
    const category = await Category.create({
      name: 'Ethnic Wear R6',
      slug: 'ethnic-wear-r6',
      code: 'ETH-R6',
      audience: audience._id,
    });
    const subcategory = await Subcategory.create({
      name: 'Lehengas R6',
      slug: 'lehengas-r6',
      code: 'LEH-R6',
      category: category._id,
    });

    product = await Product.create({
      name: 'Royal Zardozi Silk Lehenga R6',
      slug: 'royal-zardozi-silk-lehenga-r6',
      description: 'Handcrafted luxury lehenga with antique gold zardozi',
      audience: audience._id,
      category: category._id,
      subcategory: subcategory._id,
      status: PRODUCT_STATUS.ACTIVE,
      resellingEnabled: true,
      maxResellerMarginPercent: 40,
      colors: [
        {
          name: 'Crimson Silk',
          code: '#990000',
          images: [{ url: 'https://img.com/lehenga-r6.jpg', publicId: 'img-r6-1' }],
        },
      ],
    });

    variant = await Variant.create({
      product: product._id,
      sku: 'LEH-ZAR-001-R6',
      size: 'M',
      color: { name: 'Crimson Silk', code: '#990000' },
      mrp: 5000000,
      sellingPrice: 3500000,
      costPrice: 2000000,
      isActive: true,
    });

    batch = await Batch.create({
      product: product._id,
      batchNo: 'B-R6-001',
      supplier: 'Banaras Silk Mills',
      costPerUnit: 2000000,
      receivedAt: new Date(),
      status: BATCH_STATUS.ACTIVE,
      items: [
        {
          variant: variant._id,
          sku: variant.sku,
          qtyReceived: 50,
          qtyAvailable: 50,
          qtyReserved: 0,
          qtySold: 0,
          costPrice: 2000000,
        },
      ],
    });

    shareA = await ResellerShare.create({
      reseller: resellerA._id,
      product: product._id,
      marginPerUnit: 500000, // ₹5,000 margin
      token: 'SHARE-A-R6',
      isActive: true,
    });

    // Seed orders for reports
    await Order.create({
      orderNo: 'ORD-RES-001',
      customer: resellerA._id,
      items: [
        {
          product: product._id,
          variant: variant._id,
          name: product.name,
          color: variant.color,
          sku: variant.sku,
          size: 'M',
          batchNo: batch.batchNo,
          batch: batch._id,
          mrp: 5000000,
          baseSellingPrice: 3500000,
          marginPerUnit: 500000,
          sellingPrice: 3500000,
          resalePrice: 4000000,
          qty: 1,
          taxableValue: 357143,
          gstAmount: 42857,
          lineTotal: 3500000,
        },
      ],
      pricing: {
        itemsTotal: 3500000,
        subtotal: 3500000,
        shipping: 0,
        discount: 0,
        tax: 42857,
        taxableAmount: 357143,
        total: 4000000,
        grandTotal: 4000000,
        gstTotal: { cgst: 21428, sgst: 21429, igst: 0, total: 42857, isIntraState: true },
      },
      shippingAddress: {
        name: 'End Customer One',
        phone: '9998887771',
        line1: 'Villa 10',
        city: 'Mumbai',
        state: 'Maharashtra',
        pincode: '400001',
      },
      billingAddress: {
        name: 'End Customer One',
        phone: '9998887771',
        line1: 'Villa 10',
        city: 'Mumbai',
        state: 'Maharashtra',
        pincode: '400001',
      },
      payment: {
        method: PAYMENT_METHOD.COD,
        status: PAYMENT_STATUS.PAID,
      },
      paymentMethod: PAYMENT_METHOD.COD,
      paymentStatus: PAYMENT_STATUS.PAID,
      status: ORDER_STATUS.DELIVERED,
      reselling: {
        isResellerOrder: true,
        reseller: resellerA._id,
        share: shareA._id,
        baseAmount: 3500000,
        marginTotal: 500000,
        buyerAmount: 4000000,
        marginStatus: 'AVAILABLE',
      },
    });

    await Order.create({
      orderNo: 'ORD-RES-002',
      customer: resellerA._id,
      items: [
        {
          product: product._id,
          variant: variant._id,
          name: product.name,
          color: variant.color,
          sku: variant.sku,
          size: 'M',
          batchNo: batch.batchNo,
          batch: batch._id,
          mrp: 5000000,
          baseSellingPrice: 3500000,
          marginPerUnit: 300000,
          sellingPrice: 3500000,
          resalePrice: 3800000,
          qty: 1,
          taxableValue: 339286,
          gstAmount: 40714,
          lineTotal: 3500000,
        },
      ],
      pricing: {
        itemsTotal: 3500000,
        subtotal: 3500000,
        shipping: 0,
        discount: 0,
        tax: 40714,
        taxableAmount: 339286,
        total: 3800000,
        grandTotal: 3800000,
        gstTotal: { cgst: 20357, sgst: 20357, igst: 0, total: 40714, isIntraState: true },
      },
      shippingAddress: {
        name: 'End Customer Two',
        phone: '9998887772',
        line1: 'Flat 20',
        city: 'Bangalore',
        state: 'Karnataka',
        pincode: '560001',
      },
      billingAddress: {
        name: 'End Customer Two',
        phone: '9998887772',
        line1: 'Flat 20',
        city: 'Bangalore',
        state: 'Karnataka',
        pincode: '560001',
      },
      payment: {
        method: PAYMENT_METHOD.ONLINE,
        status: PAYMENT_STATUS.PAID,
      },
      paymentMethod: PAYMENT_METHOD.ONLINE,
      paymentStatus: PAYMENT_STATUS.PAID,
      status: ORDER_STATUS.DELIVERED,
      reselling: {
        isResellerOrder: true,
        reseller: resellerA._id,
        share: shareA._id,
        baseAmount: 3500000,
        marginTotal: 300000,
        buyerAmount: 3800000,
        marginStatus: 'OFFLINE',
      },
    });

    // Seed wallet transactions
    await WalletTransaction.create({
      reseller: resellerA._id,
      type: WALLET_TRANSACTION_TYPE.EARNING,
      amount: 500000,
      status: WALLET_TRANSACTION_STATUS.AVAILABLE,
      note: 'Order delivery margin',
    });

    await WalletTransaction.create({
      reseller: resellerB._id,
      type: WALLET_TRANSACTION_TYPE.EARNING,
      amount: 200000,
      status: WALLET_TRANSACTION_STATUS.PENDING,
      note: 'Pending hold margin',
    });

    await WalletTransaction.create({
      reseller: resellerA._id,
      type: WALLET_TRANSACTION_TYPE.EARNING_RETURN,
      amount: 100000,
      status: WALLET_TRANSACTION_STATUS.REVERSED,
      note: 'Clawback return',
    });

    await PayoutRequest.create({
      reseller: resellerA._id,
      payoutNo: 'PAY-R6-001',
      amount: 150000,
      status: PAYOUT_STATUS.PAID,
      utr: 'UTR1234567890',
      payoutDetails: { method: 'UPI', upiId: 'aanya@upi' },
    });
  });

  afterAll(async () => {
    await stopTestDb();
  });

  describe('1. Admin Reseller KYC Management (PATCH /api/v1/admin/resellers/:id/kyc)', () => {
    it('rejects unauthenticated requests with 401', async () => {
      const res = await request(app)
        .patch(`/api/v1/admin/resellers/${resellerB._id}/kyc`)
        .send({ status: 'VERIFIED' });

      expect(res.status).toBe(401);
    });

    it('rejects unauthorized staff without RESELLERS_MANAGE permission with 403', async () => {
      const res = await request(app)
        .patch(`/api/v1/admin/resellers/${resellerB._id}/kyc`)
        .set('Authorization', `Bearer ${unauthorizedStaffToken}`)
        .send({ status: 'VERIFIED' });

      expect(res.status).toBe(403);
    });

    it('rejects invalid KYC status with 400', async () => {
      const res = await request(app)
        .patch(`/api/v1/admin/resellers/${resellerB._id}/kyc`)
        .set('Authorization', `Bearer ${resellerManagerToken}`)
        .send({ status: 'APPROVED' }); // invalid enum, must be VERIFIED or REJECTED

      expect(res.status).toBe(400);
      expect(res.body.message).toMatch(/VERIFIED.*REJECTED/i);
    });

    it('admin verifies KYC, updating status, verifiedAt, and records audit log', async () => {
      const res = await request(app)
        .patch(`/api/v1/admin/resellers/${resellerB._id}/kyc`)
        .set('Authorization', `Bearer ${resellerManagerToken}`)
        .send({ status: 'VERIFIED' });

      expect(res.status).toBe(200);
      expect(res.body.data.kyc.status).toBe('VERIFIED');
      expect(res.body.data.kyc.verifiedAt).toBeDefined();

      const updated = await Customer.findById(resellerB._id);
      expect(updated.kyc.status).toBe('VERIFIED');

      // Verify Audit Log
      const auditLog = await AuditLog.findOne({
        action: 'RESELLER_KYC_UPDATE',
        entityId: resellerB._id.toString(),
      });
      expect(auditLog).toBeDefined();
      expect(auditLog.after.kycStatus).toBe('VERIFIED');
      expect(auditLog.actor.toString()).toBe(resellerManager._id.toString());
    });

    it('admin rejects KYC with reason, updating status and records audit log', async () => {
      const res = await request(app)
        .patch(`/api/v1/admin/resellers/${resellerC._id}/kyc`)
        .set('Authorization', `Bearer ${resellerManagerToken}`)
        .send({ status: 'REJECTED', reason: 'Name on PAN does not match Bank Account' });

      expect(res.status).toBe(200);
      expect(res.body.data.kyc.status).toBe('REJECTED');
      expect(res.body.data.kyc.rejectedReason).toBe('Name on PAN does not match Bank Account');

      const updated = await Customer.findById(resellerC._id);
      expect(updated.kyc.status).toBe('REJECTED');

      const auditLog = await AuditLog.findOne({
        action: 'RESELLER_KYC_UPDATE',
        entityId: resellerC._id.toString(),
      });
      expect(auditLog).toBeDefined();
      expect(auditLog.after.kycStatus).toBe('REJECTED');
      expect(auditLog.after.rejectedReason).toBe('Name on PAN does not match Bank Account');
    });
  });

  describe('2. Admin Product Reselling Toggle (PATCH /api/v1/admin/products/:id/resell)', () => {
    it('rejects unauthenticated requests with 401', async () => {
      const res = await request(app)
        .patch(`/api/v1/admin/products/${product._id}/resell`)
        .send({ resellingEnabled: false });

      expect(res.status).toBe(401);
    });

    it('rejects staff without PRODUCTS_WRITE permission with 403', async () => {
      const res = await request(app)
        .patch(`/api/v1/admin/products/${product._id}/resell`)
        .set('Authorization', `Bearer ${reportsViewerToken}`)
        .send({ resellingEnabled: false });

      expect(res.status).toBe(403);
    });

    it('disables reselling on product and writes audit log', async () => {
      const res = await request(app)
        .patch(`/api/v1/admin/products/${product._id}/resell`)
        .set('Authorization', `Bearer ${resellerManagerToken}`)
        .send({ resellingEnabled: false });

      expect(res.status).toBe(200);
      expect(res.body.data.resellingEnabled).toBe(false);

      const updated = await Product.findById(product._id);
      expect(updated.resellingEnabled).toBe(false);

      const auditLog = await AuditLog.findOne({
        action: 'PRODUCT_RESELLING_UPDATE',
        entityId: product._id.toString(),
      });
      expect(auditLog).toBeDefined();
      expect(auditLog.after.resellingEnabled).toBe(false);
    });

    it('enables reselling with custom margin percent and validates bounds', async () => {
      // Out of bounds margin
      const invalidRes = await request(app)
        .patch(`/api/v1/admin/products/${product._id}/resell`)
        .set('Authorization', `Bearer ${resellerManagerToken}`)
        .send({ resellingEnabled: true, maxResellerMarginPercent: 120 });

      expect(invalidRes.status).toBe(400);

      // Valid update
      const res = await request(app)
        .patch(`/api/v1/admin/products/${product._id}/resell`)
        .set('Authorization', `Bearer ${resellerManagerToken}`)
        .send({ resellingEnabled: true, maxResellerMarginPercent: 25 });

      expect(res.status).toBe(200);
      expect(res.body.data.resellingEnabled).toBe(true);
      expect(res.body.data.maxResellerMarginPercent).toBe(25);

      const updated = await Product.findById(product._id);
      expect(updated.resellingEnabled).toBe(true);
      expect(updated.maxResellerMarginPercent).toBe(25);
    });
  });

  describe('3. Reselling Financial Reports (GET /api/v1/admin/reports/*)', () => {
    it('rejects staff without REPORTS_READ permission with 403', async () => {
      const res = await request(app)
        .get('/api/v1/admin/reports/reseller-margins')
        .set('Authorization', `Bearer ${unauthorizedStaffToken}`);

      expect(res.status).toBe(403);
    });

    it('returns reseller margins report with accurate order and margin breakdown', async () => {
      const res = await request(app)
        .get('/api/v1/admin/reports/reseller-margins')
        .set('Authorization', `Bearer ${reportsViewerToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.rows).toHaveLength(2);

      const codRow = res.body.data.rows.find((r) => r.orderNo === 'ORD-RES-001');
      expect(codRow).toBeDefined();
      expect(codRow.resellerCode).toBe('AANYA01');
      expect(codRow.basePrice).toBe('35000.00');
      expect(codRow.finalPrice).toBe('40000.00');
      expect(codRow.margin).toBe('5000.00');
      expect(codRow.marginStatus).toBe('AVAILABLE');
      expect(codRow.paymentMethod).toBe('COD');
    });

    it('filters reseller margins report by marginStatus', async () => {
      const res = await request(app)
        .get('/api/v1/admin/reports/reseller-margins?status=OFFLINE')
        .set('Authorization', `Bearer ${reportsViewerToken}`);

      expect(res.status).toBe(200);
      expect(res.body.data.rows).toHaveLength(1);
      expect(res.body.data.rows[0].orderNo).toBe('ORD-RES-002');
      expect(res.body.data.rows[0].marginStatus).toBe('OFFLINE');
    });

    it('exports reseller margins report to CSV with proper headers', async () => {
      const res = await request(app)
        .get('/api/v1/admin/reports/reseller-margins?format=csv')
        .set('Authorization', `Bearer ${reportsViewerToken}`);

      expect(res.status).toBe(200);
      expect(res.headers['content-type']).toMatch(/text\/csv/);
      expect(res.headers['content-disposition']).toMatch(/attachment; filename="reseller-margins-report/);
      expect(res.text).toContain('"Order No","Order Date (IST)","Reseller Code","Reseller Name"');
      expect(res.text).toContain('ORD-RES-001');
      expect(res.text).toContain('ORD-RES-002');
    });

    it('returns reseller platform liability report (PLAN §9.8 item 5) with full reconciliation', async () => {
      const res = await request(app)
        .get('/api/v1/admin/reports/reseller-liability')
        .set('Authorization', `Bearer ${reportsViewerToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.summary).toBeDefined();

      const summary = res.body.data.summary;
      expect(summary.totalResellerOrders).toBe(2);
      expect(summary.codOrdersCount).toBe(1);
      expect(summary.codDeliveredCount).toBe(1);
      expect(summary.codCollected).toBe('40000.00'); // ₹40,000 collected for COD delivered
      expect(summary.wholesaleRevenue).toBe('70000.00'); // ₹35,000 * 2
      expect(summary.totalMarginAccrued).toBe('8000.00'); // ₹5,000 + ₹3,000
      expect(summary.pendingHold).toBe('2000.00'); // ₹2,000
      expect(summary.totalPaidOut).toBe('1500.00'); // ₹1,500
      expect(summary.marginReversals).toBe('1000.00'); // ₹1,000

      expect(res.body.data.rows.length).toBeGreaterThan(5);
    });

    it('exports reseller liability report to CSV format', async () => {
      const res = await request(app)
        .get('/api/v1/admin/reports/reseller-liability?format=csv')
        .set('Authorization', `Bearer ${reportsViewerToken}`);

      expect(res.status).toBe(200);
      expect(res.headers['content-type']).toMatch(/text\/csv/);
      expect(res.headers['content-disposition']).toMatch(/attachment; filename="reseller-liability-report/);
      expect(res.text).toContain('"Category","Liability Metric","Amount / Value (₹ or Count)"');
      expect(res.text).toContain('COD Cash Collected from Customers (Delivered)');
      expect(res.text).toContain('Younora Wholesale Revenue Retained');
    });
  });

  describe('4. Administrative Action Audit Logging Coverage', () => {
    it('records immutable audit logs for all reseller account state transitions', async () => {
      // 1. Approve Reseller C
      const approveRes = await request(app)
        .patch(`/api/v1/admin/resellers/${resellerC._id}/approve`)
        .set('Authorization', `Bearer ${resellerManagerToken}`);
      expect(approveRes.status).toBe(200);

      const approveLog = await AuditLog.findOne({
        action: 'RESELLER_APPROVED',
        entityId: resellerC._id.toString(),
      });
      expect(approveLog).toBeDefined();
      expect(approveLog.actor.toString()).toBe(resellerManager._id.toString());

      // 2. Suspend Reseller C
      const suspendRes = await request(app)
        .patch(`/api/v1/admin/resellers/${resellerC._id}/suspend`)
        .set('Authorization', `Bearer ${resellerManagerToken}`)
        .send({ reason: 'Compliance investigation' });
      expect(suspendRes.status).toBe(200);

      const suspendLog = await AuditLog.findOne({
        action: 'RESELLER_SUSPENDED',
        entityId: resellerC._id.toString(),
      });
      expect(suspendLog).toBeDefined();
      expect(suspendLog.after.reason).toBe('Compliance investigation');

      // 3. Reactivate Reseller C
      const reactivateRes = await request(app)
        .patch(`/api/v1/admin/resellers/${resellerC._id}/reactivate`)
        .set('Authorization', `Bearer ${resellerManagerToken}`);
      expect(reactivateRes.status).toBe(200);

      const reactivateLog = await AuditLog.findOne({
        action: 'RESELLER_REACTIVATED',
        entityId: resellerC._id.toString(),
      });
      expect(reactivateLog).toBeDefined();

      // 4. Wallet Adjustment
      const adjustRes = await request(app)
        .post(`/api/v1/admin/resellers/${resellerC._id}/wallet/adjust`)
        .set('Authorization', `Bearer ${resellerManagerToken}`)
        .send({
          type: WALLET_TRANSACTION_TYPE.ADJUSTMENT_CREDIT,
          amount: 50000,
          note: 'Promotional bonus',
        });
      expect(adjustRes.status).toBe(200);

      const adjustLog = await AuditLog.findOne({
        action: 'RESELLER_WALLET_ADJUSTED',
      });
      expect(adjustLog).toBeDefined();
      expect(adjustLog.after.amount).toBe(50000);
      expect(adjustLog.after.note).toBe('Promotional bonus');
    });

    it('records immutable audit logs for payout approvals, rejections, and settlements', async () => {
      const payout = await PayoutRequest.create({
        reseller: resellerA._id,
        payoutNo: 'PAY-AUDIT-001',
        amount: 100000,
        status: PAYOUT_STATUS.REQUESTED,
        payoutDetails: { method: 'UPI', upiId: 'aanya@upi' },
      });

      // Approve Payout
      const approveRes = await request(app)
        .patch(`/api/v1/admin/payouts/${payout._id}/approve`)
        .set('Authorization', `Bearer ${resellerManagerToken}`)
        .send({ adminNote: 'Verified bank details' });
      expect(approveRes.status).toBe(200);

      const approveLog = await AuditLog.findOne({
        action: 'PAYOUT_APPROVED',
        entityId: payout._id.toString(),
      });
      expect(approveLog).toBeDefined();
      expect(approveLog.after.status).toBe('APPROVED');

      // Mark Paid
      const markPaidRes = await request(app)
        .patch(`/api/v1/admin/payouts/${payout._id}/mark-paid`)
        .set('Authorization', `Bearer ${resellerManagerToken}`)
        .send({ utr: 'UTR9988776655', paymentMode: 'IMPS' });
      expect(markPaidRes.status).toBe(200);

      const paidLog = await AuditLog.findOne({
        action: 'PAYOUT_PAID',
        entityId: payout._id.toString(),
      });
      expect(paidLog).toBeDefined();
      expect(paidLog.after.utr).toBe('UTR9988776655');

      // Reject another payout
      const payoutToReject = await PayoutRequest.create({
        reseller: resellerA._id,
        payoutNo: 'PAY-AUDIT-002',
        amount: 80000,
        status: PAYOUT_STATUS.REQUESTED,
        payoutDetails: { method: 'UPI', upiId: 'invalid@upi' },
      });

      const rejectRes = await request(app)
        .patch(`/api/v1/admin/payouts/${payoutToReject._id}/reject`)
        .set('Authorization', `Bearer ${resellerManagerToken}`)
        .send({ reason: 'Invalid UPI handle' });
      expect(rejectRes.status).toBe(200);

      const rejectLog = await AuditLog.findOne({
        action: 'PAYOUT_REJECTED',
        entityId: payoutToReject._id.toString(),
      });
      expect(rejectLog).toBeDefined();
      expect(rejectLog.after.reason).toBe('Invalid UPI handle');
    });
  });

  describe('5. IDOR & Reseller Tenant Isolation Verification', () => {
    it('prevents Reseller B from updating Reseller A share links (IDOR guard)', async () => {
      const res = await request(app)
        .patch(`/api/v1/resellers/shares/${shareA._id}`)
        .set('Authorization', `Bearer ${resellerBToken}`)
        .send({ marginPerUnit: 100000 });

      expect(res.status).toBe(404);
      expect(res.body.message).toMatch(/not found/i);

      // Verify share link was not modified
      const unedited = await ResellerShare.findById(shareA._id);
      expect(unedited.marginPerUnit).toBe(500000);
    });

    it('customer wallet ledger endpoint strictly isolates records to authenticated token user', async () => {
      // Seed transaction for Reseller A and Reseller B
      await WalletTransaction.create({
        reseller: resellerA._id,
        type: WALLET_TRANSACTION_TYPE.EARNING,
        amount: 90000,
        status: WALLET_TRANSACTION_STATUS.AVAILABLE,
        note: 'Reseller A only',
      });

      await WalletTransaction.create({
        reseller: resellerB._id,
        type: WALLET_TRANSACTION_TYPE.EARNING,
        amount: 80000,
        status: WALLET_TRANSACTION_STATUS.AVAILABLE,
        note: 'Reseller B only',
      });

      // Reseller B requests wallet
      const resB = await request(app)
        .get('/api/v1/reseller/wallet')
        .set('Authorization', `Bearer ${resellerBToken}`);

      expect(resB.status).toBe(200);
      const notesB = resB.body.data.transactions.map((l) => l.note);
      expect(notesB).toContain('Reseller B only');
      expect(notesB).not.toContain('Reseller A only');

      // Reseller A requests wallet
      const resA = await request(app)
        .get('/api/v1/reseller/wallet')
        .set('Authorization', `Bearer ${resellerAToken}`);

      expect(resA.status).toBe(200);
      const notesA = resA.body.data.transactions.map((l) => l.note);
      expect(notesA).toContain('Reseller A only');
      expect(notesA).not.toContain('Reseller B only');
    });
  });
});
