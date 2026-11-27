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
const WalletTransaction = require('../../src/modules/reselling/models/walletTransaction.model');
const PayoutRequest = require('../../src/modules/reselling/models/payoutRequest.model');
const ManualReturn = require('../../src/modules/manualReturns/models/manualReturn.model');
const AuditLog = require('../../src/modules/audit/models/auditLog.model');
const Settings = require('../../src/modules/settings/models/settings.model');
const { releaseResellingHoldsHandler } = require('../../src/modules/reselling/jobs/releaseHolds.job');
const {
  ROLES,
  PERMISSIONS,
  TOKEN_AUDIENCE,
  RESELLER_STATUS,
  WALLET_TRANSACTION_TYPE,
  WALLET_TRANSACTION_STATUS,
  PAYOUT_STATUS,
  ORDER_STATUS,
  PAYMENT_METHOD,
  PAYMENT_STATUS,
  CONDITION,
  RETURN_REASONS,
  RETURN_REFUND_MODE,
} = require('@younora/shared-constants');

describe('Simplified Reseller Wallet & Withdrawal Workflow (No KYC)', () => {
  let reseller;
  let resellerToken;
  let superAdminToken;
  let staffNoSensitiveToken;

  beforeAll(async () => {
    await startTestDb();
  });

  afterAll(async () => {
    await stopTestDb();
  });

  beforeEach(async () => {
    await clearTestDb();
    const settings = await Settings.getSettings();
    settings.reselling.enabled = true;
    settings.reselling.minPayout = 50000; // ₹500
    settings.reselling.holdDays = 10;
    await settings.save();

    const passwordHash = await bcrypt.hash('Secret@123', 10);

    reseller = await Customer.create({
      name: 'Kavya Nair',
      email: 'kavya@example.com',
      phone: '9876543299',
      passwordHash,
      resellerStatus: RESELLER_STATUS.APPROVED,
      resellerCode: 'YNR-KAVYA',
      kyc: { status: 'NOT_SUBMITTED' },
      isVerified: true,
    });

    resellerToken = jwt.sign(
      { sub: reseller._id.toString(), role: 'CUSTOMER' },
      env.JWT_ACCESS_SECRET,
      { expiresIn: '1h', audience: TOKEN_AUDIENCE.CUSTOMER }
    );

    const superAdmin = await AdminUser.create({
      name: 'Super Admin',
      email: 'super@younora.com',
      passwordHash,
      role: ROLES.SUPER_ADMIN,
      isActive: true,
    });
    superAdminToken = jwt.sign(
      { sub: superAdmin._id.toString(), role: ROLES.SUPER_ADMIN },
      env.JWT_ACCESS_SECRET,
      { expiresIn: '1h', audience: TOKEN_AUDIENCE.ADMIN }
    );

    const financeStaff = await AdminUser.create({
      name: 'Finance Staff',
      email: 'finance@younora.com',
      passwordHash,
      role: ROLES.STAFF,
      permissions: [PERMISSIONS.PAYOUTS_MANAGE],
      isActive: true,
    });
    staffNoSensitiveToken = jwt.sign(
      { sub: financeStaff._id.toString(), role: ROLES.STAFF },
      env.JWT_ACCESS_SECRET,
      { expiresIn: '1h', audience: TOKEN_AUDIENCE.ADMIN }
    );
  });

  describe('Payout Details Management (No KYC Required)', () => {
    it('allows saving bank details, UPI details, or both without KYC and rejects invalid formats', async () => {
      // Invalid bank account
      const badBank = await request(app)
        .patch('/api/v1/reseller/me')
        .set('Authorization', `Bearer ${resellerToken}`)
        .send({
          payoutDetails: {
            accountHolderName: 'Kavya Nair',
            accountNumber: '123',
            ifsc: 'INVALID',
          },
        });
      expect(badBank.status).toBe(400);

      // Invalid UPI
      const badUpi = await request(app)
        .patch('/api/v1/reseller/me')
        .set('Authorization', `Bearer ${resellerToken}`)
        .send({ payoutDetails: { upiId: 'not-a-upi' } });
      expect(badUpi.status).toBe(400);

      // Save Bank only
      const bankRes = await request(app)
        .patch('/api/v1/reseller/me')
        .set('Authorization', `Bearer ${resellerToken}`)
        .send({
          payoutDetails: {
            accountHolderName: 'Kavya Nair',
            accountNumber: '123456789012',
            confirmAccountNumber: '123456789012',
            ifsc: 'hdfc0001234',
            bankName: 'HDFC Bank',
          },
        });
      expect(bankRes.status).toBe(200);
      expect(bankRes.body.data.hasBankDetails).toBe(true);
      expect(bankRes.body.data.payoutDetails.accountNumber).toBe('******9012');
      expect(bankRes.body.data.payoutDetails.ifsc).toBe('HDFC0001234');

      // Add UPI alongside Bank
      const upiRes = await request(app)
        .patch('/api/v1/reseller/me')
        .set('Authorization', `Bearer ${resellerToken}`)
        .send({ payoutDetails: { upiId: 'kavya.nair@okhdfcbank' } });
      expect(upiRes.status).toBe(200);
      expect(upiRes.body.data.hasBankDetails).toBe(true);
      expect(upiRes.body.data.hasUpiDetails).toBe(true);
      expect(upiRes.body.data.payoutDetails.upiId).toBe('ka***@okhdfcbank');
    });
  });

  describe('Withdrawal Requests, Concurrency, Snapshot & Admin Settlement', () => {
    beforeEach(async () => {
      await request(app)
        .patch('/api/v1/reseller/me')
        .set('Authorization', `Bearer ${resellerToken}`)
        .send({
          payoutDetails: {
            accountHolderName: 'Kavya Nair',
            accountNumber: '112233445566',
            confirmAccountNumber: '112233445566',
            ifsc: 'SBIN0001234',
            upiId: 'kavya@oksbi',
          },
        });

      await WalletTransaction.create({
        reseller: reseller._id,
        type: WALLET_TRANSACTION_TYPE.EARNING,
        amount: 200000, // ₹2,000 AVAILABLE
        status: WALLET_TRANSACTION_STATUS.AVAILABLE,
        note: 'Cleared earning',
      });

      await WalletTransaction.create({
        reseller: reseller._id,
        type: WALLET_TRANSACTION_TYPE.EARNING,
        amount: 100000, // ₹1,000 PENDING
        status: WALLET_TRANSACTION_STATUS.PENDING,
        availableOn: new Date(Date.now() + 5 * 86400000),
        note: 'Pending hold earning',
      });
    });

    it('allows withdrawal without KYC, blocks withdrawing pending/excess earnings, and locks snapshot against profile edits', async () => {
      // Cannot withdraw more than withdrawable (200000), even though pending is 100000
      const tooMuch = await request(app)
        .post('/api/v1/reseller/payouts')
        .set('Authorization', `Bearer ${resellerToken}`)
        .send({ amount: 250000, payoutMethod: 'UPI' });
      expect(tooMuch.status).toBe(400);

      // Withdraw ₹1,500 via BANK without KYC
      const okRes = await request(app)
        .post('/api/v1/reseller/payouts')
        .set('Authorization', `Bearer ${resellerToken}`)
        .send({ amount: 150000, payoutMethod: 'BANK', notes: 'First withdrawal' });
      expect(okRes.status).toBe(201);
      const payoutId = okRes.body.data._id;
      expect(okRes.body.data.status).toBe(PAYOUT_STATUS.REQUESTED);
      expect(okRes.body.data.payoutMethod).toBe('BANK');
      expect(okRes.body.data.accountSnapshot.accountNumber).toBe('******5566');

      // Check wallet balances: available=200000, reserved=150000, withdrawable=50000
      const walletRes = await request(app)
        .get('/api/v1/reseller/wallet')
        .set('Authorization', `Bearer ${resellerToken}`);
      expect(walletRes.body.data.balances.availableBalance).toBe(200000);
      expect(walletRes.body.data.balances.reservedBalance).toBe(150000);
      expect(walletRes.body.data.balances.withdrawableBalance).toBe(50000);
      expect(walletRes.body.data.balances.pendingBalance).toBe(100000);

      // Edit profile bank details after payout submission -> snapshot must remain ******5566
      await request(app)
        .patch('/api/v1/reseller/me')
        .set('Authorization', `Bearer ${resellerToken}`)
        .send({
          payoutDetails: {
            accountHolderName: 'Kavya Nair',
            accountNumber: '998877665544',
            confirmAccountNumber: '998877665544',
            ifsc: 'ICIC0001234',
          },
        });

      const staffDetail = await request(app)
        .get(`/api/v1/admin/payouts/${payoutId}`)
        .set('Authorization', `Bearer ${staffNoSensitiveToken}`);
      expect(staffDetail.status).toBe(200);
      expect(staffDetail.body.data.canViewSensitive).toBe(false);
      expect(staffDetail.body.data.destinationDetails.accountNumber).toBe('******5566');

      const superDetail = await request(app)
        .get(`/api/v1/admin/payouts/${payoutId}`)
        .set('Authorization', `Bearer ${superAdminToken}`);
      expect(superDetail.status).toBe(200);
      expect(superDetail.body.data.canViewSensitive).toBe(true);
      expect(superDetail.body.data.destinationDetails.accountNumber).toBe('112233445566');

      const auditEntry = await AuditLog.findOne({ action: 'PAYOUT_DETAIL_VIEWED', entityId: payoutId });
      expect(auditEntry).toBeTruthy();

      // Mark paid with UTR & paymentMode
      const paidRes = await request(app)
        .post(`/api/v1/admin/payouts/${payoutId}/mark-paid`)
        .set('Authorization', `Bearer ${superAdminToken}`)
        .send({ utr: 'UTR99887766', paymentMode: 'NEFT', adminNote: 'Settled via NEFT' });
      expect(paidRes.status).toBe(200);
      expect(paidRes.body.data.status).toBe(PAYOUT_STATUS.PAID);
      expect(paidRes.body.data.utr).toBe('UTR99887766');
      expect(paidRes.body.data.paymentMode).toBe('NEFT');

      // Cannot mark paid again
      const dupPaid = await request(app)
        .post(`/api/v1/admin/payouts/${payoutId}/mark-paid`)
        .set('Authorization', `Bearer ${superAdminToken}`)
        .send({ utr: 'UTR2', paymentMode: 'IMPS' });
      expect(dupPaid.status).toBe(400);

      // Balances after paid: available=50000, reserved=0, withdrawable=50000, totalPaidOut=150000
      const walletAfter = await request(app)
        .get('/api/v1/reseller/wallet')
        .set('Authorization', `Bearer ${resellerToken}`);
      expect(walletAfter.body.data.balances.availableBalance).toBe(50000);
      expect(walletAfter.body.data.balances.reservedBalance).toBe(0);
      expect(walletAfter.body.data.balances.withdrawableBalance).toBe(50000);
      expect(walletAfter.body.data.balances.totalPaidOut).toBe(150000);
    });

    it('prevents concurrent payout requests from reserving the same balance twice', async () => {
      const [r1, r2] = await Promise.all([
        request(app)
          .post('/api/v1/reseller/payouts')
          .set('Authorization', `Bearer ${resellerToken}`)
          .send({ amount: 150000, payoutMethod: 'UPI' }),
        request(app)
          .post('/api/v1/reseller/payouts')
          .set('Authorization', `Bearer ${resellerToken}`)
          .send({ amount: 150000, payoutMethod: 'UPI' }),
      ]);

      const statuses = [r1.status, r2.status].sort();
      expect(statuses[0]).toBe(201);
      expect([400, 409]).toContain(statuses[1]);

      const allPayouts = await PayoutRequest.find({ reseller: reseller._id });
      expect(allPayouts).toHaveLength(1);
    });

    it('rejects payout with reason, restores reserved balance once, and creates no PAID ledger entry', async () => {
      const reqRes = await request(app)
        .post('/api/v1/reseller/payouts')
        .set('Authorization', `Bearer ${resellerToken}`)
        .send({ amount: 200000, payoutMethod: 'UPI' });
      const payoutId = reqRes.body.data._id;

      const rejRes = await request(app)
        .post(`/api/v1/admin/payouts/${payoutId}/reject`)
        .set('Authorization', `Bearer ${superAdminToken}`)
        .send({ reason: 'UPI ID bounced' });
      expect(rejRes.status).toBe(200);
      expect(rejRes.body.data.status).toBe(PAYOUT_STATUS.REJECTED);

      // Cannot reject twice
      const dupRej = await request(app)
        .post(`/api/v1/admin/payouts/${payoutId}/reject`)
        .set('Authorization', `Bearer ${superAdminToken}`)
        .send({ reason: 'Again' });
      expect(dupRej.status).toBe(400);

      const walletRes = await request(app)
        .get('/api/v1/reseller/wallet')
        .set('Authorization', `Bearer ${resellerToken}`);
      expect(walletRes.body.data.balances.withdrawableBalance).toBe(200000);
      expect(walletRes.body.data.balances.reservedBalance).toBe(0);

      const payoutTxs = await WalletTransaction.find({ payoutRequest: payoutId });
      expect(payoutTxs).toHaveLength(0);
    });
  });

  describe('Hold Release Guard Against Pending Returns', () => {
    it('prevents releasing pending earnings while a return is pending and releases once eligible', async () => {
      const order = await Order.create({
        orderNo: 'YNR-HOLD-1',
        customer: reseller._id,
        items: [
          {
            product: new mongoose.Types.ObjectId(),
            variant: new mongoose.Types.ObjectId(),
            name: 'Silk Saree',
            sku: 'YNR-SAR-1',
            size: 'FS',
            color: { name: 'Gold', hex: '#D4AF37' },
            batchNo: 'B-1',
            mrp: 500000,
            sellingPrice: 300000,
            baseSellingPrice: 300000,
            resalePrice: 400000,
            marginPerUnit: 100000,
            qty: 1,
            taxableValue: 267857,
            gstAmount: 32143,
            lineTotal: 300000,
          },
        ],
        shippingAddress: {
          name: 'Buyer',
          phone: '9876543210',
          line1: 'Street 1',
          city: 'Kolkata',
          state: 'West Bengal',
          pincode: '700001',
          country: 'IN',
        },
        billingAddress: {
          name: 'Buyer',
          phone: '9876543210',
          line1: 'Street 1',
          city: 'Kolkata',
          state: 'West Bengal',
          pincode: '700001',
          country: 'IN',
        },
        pricing: {
          itemsTotal: 300000,
          taxableAmount: 267857,
          gstTotal: { cgst: 16072, sgst: 16071, igst: 0, total: 32143, isIntraState: true },
          grandTotal: 300000,
          finalPrice: 400000,
        },
        payment: { method: PAYMENT_METHOD.ONLINE, status: PAYMENT_STATUS.PAID },
        status: ORDER_STATUS.DELIVERED,
        reselling: { isResellerOrder: true, reseller: reseller._id, marginTotal: 100000, marginStatus: 'PENDING' },
      });

      const tx = await WalletTransaction.create({
        reseller: reseller._id,
        type: WALLET_TRANSACTION_TYPE.EARNING,
        amount: 100000,
        status: WALLET_TRANSACTION_STATUS.PENDING,
        order: order._id,
        availableOn: new Date(Date.now() - 60000), // already past hold period
      });

      // Pending ManualReturn blocks release
      const pendingReturn = await ManualReturn.create({
        returnNo: 'RET-PEND-1',
        order: order._id,
        orderNo: order.orderNo,
        items: [
          {
            product: order.items[0].product,
            variant: order.items[0].variant,
            batch: new mongoose.Types.ObjectId(),
            batchNo: 'B-1',
            sku: 'YNR-SAR-1',
            name: 'Silk Saree',
            qty: 1,
            condition: CONDITION.RESELLABLE,
            reason: RETURN_REASONS.OTHER,
            itemPrice: 300000,
            itemRefundAmount: 400000,
          },
        ],
        refund: {
          mode: RETURN_REFUND_MODE.NONE,
          amount: 400000,
        },
        status: 'OPEN',
        recordedBy: new mongoose.Types.ObjectId(),
      });

      const blockedRes = await releaseResellingHoldsHandler({ cutoff: new Date() });
      expect(blockedRes.releasedCount).toBe(0);
      expect((await WalletTransaction.findById(tx._id)).status).toBe(WALLET_TRANSACTION_STATUS.PENDING);

      // Once return is not pending (e.g. cancelled/closed), release succeeds
      await ManualReturn.findByIdAndDelete(pendingReturn._id);
      const releasedRes = await releaseResellingHoldsHandler({ cutoff: new Date() });
      expect(releasedRes.releasedCount).toBe(1);
      expect((await WalletTransaction.findById(tx._id)).status).toBe(WALLET_TRANSACTION_STATUS.AVAILABLE);
    });
  });
});
