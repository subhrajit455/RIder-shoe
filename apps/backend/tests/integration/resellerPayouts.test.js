const request = require('supertest');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');

const app = require('../../src/app');
const { env } = require('../../src/config/env');
const { startTestDb, stopTestDb, clearTestDb } = require('../helpers/testDb');
const AdminUser = require('../../src/modules/users/models/adminUser.model');
const Customer = require('../../src/modules/users/models/customer.model');
const WalletTransaction = require('../../src/modules/reselling/models/walletTransaction.model');
const Settings = require('../../src/modules/settings/models/settings.model');
const { encryptJson } = require('../../src/core/utils/crypto');
const safeEventBus = require('../../src/core/events/eventBus');
const {
  TOKEN_AUDIENCE,
  ROLES,
  PERMISSIONS,
  RESELLER_STATUS,
  WALLET_TRANSACTION_TYPE,
  WALLET_TRANSACTION_STATUS,
  PAYOUT_STATUS,
  EVENT_NAMES,
} = require('@younora/shared-constants');

jest.setTimeout(60000);

describe('Slice 4: Payout Requests, Admin Offline Settlement & Wallet Adjustments', () => {
  let superAdminToken;
  let financeAdminToken;
  let resellerCustomer;
  let resellerToken;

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

    // Super Admin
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

    // Finance Staff (with payouts.manage and resellers.manage)
    const financeAdmin = await AdminUser.create({
      name: 'Finance Controller',
      email: 'finance@younora.com',
      passwordHash,
      role: ROLES.STAFF,
      permissions: [PERMISSIONS.PAYOUTS_MANAGE, PERMISSIONS.RESELLERS_MANAGE],
      isActive: true,
    });

    financeAdminToken = jwt.sign(
      { sub: financeAdmin._id.toString(), role: financeAdmin.role, permissions: financeAdmin.permissions },
      env.JWT_ACCESS_SECRET,
      { expiresIn: '1h', audience: TOKEN_AUDIENCE.ADMIN }
    );

    // Reseller Customer with encrypted payout details
    const encryptedPayout = encryptJson({
      accountHolderName: 'Pooja Hegde',
      bankName: 'HDFC Bank',
      accountNumber: '50100234567890',
      ifscCode: 'HDFC0001234',
      upiId: 'pooja@okhdfcbank',
      panNumber: 'ABCDE1234F',
    });

    resellerCustomer = await Customer.create({
      name: 'Pooja Hegde',
      phone: '9876500050',
      email: 'pooja.reseller@younora.com',
      passwordHash,
      resellerStatus: RESELLER_STATUS.APPROVED,
      resellerCode: 'RSL-2611-0050',
      resellerBusinessName: 'Pooja Haute Couture',
      payoutDetails: encryptedPayout,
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

    // Seed 10,000 INR (1,000,000 paise) available balance
    await WalletTransaction.create({
      reseller: resellerCustomer._id,
      type: WALLET_TRANSACTION_TYPE.EARNING,
      amount: 1000000,
      status: WALLET_TRANSACTION_STATUS.AVAILABLE,
      note: 'Cleared earnings seed',
    });
  });

  describe('1. Payout Withdrawal Request Creation', () => {
    it('rejects withdrawal if amount is below minimum payout threshold (₹1,000 / 100,000 paise)', async () => {
      const res = await request(app)
        .post('/api/v1/reseller/payouts')
        .set('Authorization', `Bearer ${resellerToken}`)
        .send({
          amount: 50000, // ₹500 < ₹1,000
        });

      expect(res.status).toBe(400);
      expect(res.body.message).toMatch(/minimum payout/i);
    });

    it('rejects withdrawal if amount exceeds withdrawable balance', async () => {
      const res = await request(app)
        .post('/api/v1/reseller/payouts')
        .set('Authorization', `Bearer ${resellerToken}`)
        .send({
          amount: 1500000, // ₹15,000 > ₹10,000 available
        });

      expect(res.status).toBe(400);
      expect(res.body.message).toMatch(/insufficient withdrawable balance/i);
    });

    it('creates payout request successfully with atomic number and masked snapshot', async () => {
      let eventPayload = null;
      safeEventBus.subscribe(EVENT_NAMES.PAYOUT_REQUESTED, (data) => {
        eventPayload = data;
      });

      const res = await request(app)
        .post('/api/v1/reseller/payouts')
        .set('Authorization', `Bearer ${resellerToken}`)
        .send({
          amount: 400000, // ₹4,000
          notes: 'Weekly withdrawal request',
        });

      expect(res.status).toBe(201);
      const payout = res.body.data;
      expect(payout).toHaveProperty('payoutNo');
      expect(payout.payoutNo).toMatch(/^PAY-\d{4}-\d{4}$/);
      expect(payout.amount).toBe(400000);
      expect(payout.status).toBe(PAYOUT_STATUS.REQUESTED);
      expect(payout.accountSnapshot).toBeDefined();
      expect(payout.accountSnapshot.accountNumber).toContain('******');

      // Verify event was emitted
      expect(eventPayload).toBeTruthy();
      expect(eventPayload.amount).toBe(400000);

      // Verify withdrawable balance dynamically deducted (10,000 - 4,000 = 6,000 INR)
      const walletRes = await request(app)
        .get('/api/v1/reseller/wallet')
        .set('Authorization', `Bearer ${resellerToken}`);

      expect(walletRes.body.data.balances.availableBalance).toBe(1000000);
      expect(walletRes.body.data.balances.requestedPayoutsBalance).toBe(400000);
      expect(walletRes.body.data.balances.withdrawableBalance).toBe(600000);
    });

    it('prevents double-requesting beyond withdrawable balance', async () => {
      // First request: ₹8,000
      await request(app)
        .post('/api/v1/reseller/payouts')
        .set('Authorization', `Bearer ${resellerToken}`)
        .send({ amount: 800000 });

      // Second request: ₹3,000 (remaining withdrawable is ₹2,000)
      const res = await request(app)
        .post('/api/v1/reseller/payouts')
        .set('Authorization', `Bearer ${resellerToken}`)
        .send({ amount: 300000 });

      expect(res.status).toBe(400);
      expect(res.body.message).toMatch(/insufficient withdrawable balance/i);
    });
  });

  describe('2. Payout Listing (Reseller & Admin)', () => {
    let payoutId;

    beforeEach(async () => {
      const payoutRes = await request(app)
        .post('/api/v1/reseller/payouts')
        .set('Authorization', `Bearer ${resellerToken}`)
        .send({ amount: 500000 });
      payoutId = payoutRes.body.data._id;
    });

    it('allows reseller to list their payout requests', async () => {
      const res = await request(app)
        .get('/api/v1/reseller/payouts')
        .set('Authorization', `Bearer ${resellerToken}`);

      expect(res.status).toBe(200);
      expect(res.body.data.length).toBe(1);
      expect(res.body.data[0]._id).toBe(payoutId);
      expect(res.body.data[0].amount).toBe(500000);
    });

    it('allows finance staff to list all payout requests with reseller metadata', async () => {
      const res = await request(app)
        .get('/api/v1/admin/payouts')
        .set('Authorization', `Bearer ${financeAdminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.data.length).toBe(1);
      expect(res.body.data[0].reseller.resellerCode).toBe('RSL-2611-0050');
      expect(res.body.data[0].amount).toBe(500000);
    });
  });

  describe('3. Admin Settlement & Rejection Workflow', () => {
    let payoutId;

    beforeEach(async () => {
      const payoutRes = await request(app)
        .post('/api/v1/reseller/payouts')
        .set('Authorization', `Bearer ${resellerToken}`)
        .send({ amount: 500000 });
      payoutId = payoutRes.body.data._id;
    });

    it('admin marks payout paid: writes negative PAYOUT ledger entry and settles balance', async () => {
      let paidEvent = null;
      safeEventBus.subscribe(EVENT_NAMES.PAYOUT_PAID, (data) => {
        paidEvent = data;
      });

      const res = await request(app)
        .post(`/api/v1/admin/payouts/${payoutId}/mark-paid`)
        .set('Authorization', `Bearer ${financeAdminToken}`)
        .send({
          utr: 'HDFCN26119876543',
          paymentMode: 'NEFT',
          adminNote: 'Processed via HDFC Corporate Netbanking',
        });

      expect(res.status).toBe(200);
      expect(res.body.data.status).toBe(PAYOUT_STATUS.PAID);
      expect(res.body.data.utr).toBe('HDFCN26119876543');
      expect(res.body.data.settledAt).toBeDefined();

      // Verify event
      expect(paidEvent).toBeTruthy();
      expect(paidEvent.utr).toBe('HDFCN26119876543');

      // Verify negative PAYOUT transaction created in ledger
      const payoutTx = await WalletTransaction.findOne({
        payoutRequest: payoutId,
        type: WALLET_TRANSACTION_TYPE.PAYOUT,
      });
      expect(payoutTx).toBeTruthy();
      expect(payoutTx.amount).toBe(500000);
      expect(payoutTx.status).toBe(WALLET_TRANSACTION_STATUS.PAID);

      // Verify wallet balances permanently settled
      const walletRes = await request(app)
        .get('/api/v1/reseller/wallet')
        .set('Authorization', `Bearer ${resellerToken}`);

      expect(walletRes.body.data.balances.availableBalance).toBe(500000);
      expect(walletRes.body.data.balances.requestedPayoutsBalance).toBe(0);
      expect(walletRes.body.data.balances.withdrawableBalance).toBe(500000);
      expect(walletRes.body.data.balances.totalPaidOut).toBe(500000);
    });

    it('admin rejects payout: frees requested hold back to withdrawable balance', async () => {
      const res = await request(app)
        .post(`/api/v1/admin/payouts/${payoutId}/reject`)
        .set('Authorization', `Bearer ${financeAdminToken}`)
        .send({
          reason: 'Beneficiary name mismatch with PAN records',
        });

      expect(res.status).toBe(200);
      expect(res.body.data.status).toBe(PAYOUT_STATUS.REJECTED);
      expect(res.body.data.adminNote).toContain('mismatch');

      // Verify wallet balance restored
      const walletRes = await request(app)
        .get('/api/v1/reseller/wallet')
        .set('Authorization', `Bearer ${resellerToken}`);

      expect(walletRes.body.data.balances.availableBalance).toBe(1000000);
      expect(walletRes.body.data.balances.requestedPayoutsBalance).toBe(0);
      expect(walletRes.body.data.balances.withdrawableBalance).toBe(1000000);
    });
  });

  describe('4. Admin Manual Wallet Adjustments', () => {
    it('applies manual ADJUSTMENT_CREDIT and immediately increases available balance', async () => {
      const res = await request(app)
        .post(`/api/v1/admin/resellers/${resellerCustomer._id}/wallet/adjust`)
        .set('Authorization', `Bearer ${superAdminToken}`)
        .send({
          type: WALLET_TRANSACTION_TYPE.ADJUSTMENT_CREDIT,
          amount: 250000, // ₹2,500
          note: 'Performance bonus for Festive Sale 2026',
        });

      expect(res.status).toBe(200);
      expect(res.body.data.transaction.type).toBe(WALLET_TRANSACTION_TYPE.ADJUSTMENT_CREDIT);
      expect(res.body.data.transaction.amount).toBe(250000);
      expect(res.body.data.balances.availableBalance).toBe(1250000); // 10,000 + 2,500 = 12,500 INR
    });

    it('applies manual ADJUSTMENT_DEBIT and immediately decreases available balance', async () => {
      const res = await request(app)
        .post(`/api/v1/admin/resellers/${resellerCustomer._id}/wallet/adjust`)
        .set('Authorization', `Bearer ${superAdminToken}`)
        .send({
          type: WALLET_TRANSACTION_TYPE.ADJUSTMENT_DEBIT,
          amount: 300000, // ₹3,000
          note: 'Correction for over-credited return bonus',
        });

      expect(res.status).toBe(200);
      expect(res.body.data.transaction.type).toBe(WALLET_TRANSACTION_TYPE.ADJUSTMENT_DEBIT);
      expect(res.body.data.balances.availableBalance).toBe(700000); // 10,000 - 3,000 = 7,000 INR
    });

    it('rejects ADJUSTMENT_DEBIT if debit exceeds withdrawable balance', async () => {
      const res = await request(app)
        .post(`/api/v1/admin/resellers/${resellerCustomer._id}/wallet/adjust`)
        .set('Authorization', `Bearer ${superAdminToken}`)
        .send({
          type: WALLET_TRANSACTION_TYPE.ADJUSTMENT_DEBIT,
          amount: 2000000, // ₹20,000 > ₹10,000 available
          note: 'Excessive debit penalty',
        });

      expect(res.status).toBe(400);
      expect(res.body.message).toMatch(/insufficient withdrawable balance/i);
    });
  });
});
