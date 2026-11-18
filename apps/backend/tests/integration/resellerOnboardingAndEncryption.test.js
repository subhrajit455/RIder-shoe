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
const Audience = require('../../src/modules/catalog/models/audience.model');
const Category = require('../../src/modules/catalog/models/category.model');
const Subcategory = require('../../src/modules/catalog/models/subcategory.model');
const Settings = require('../../src/modules/settings/models/settings.model');
const safeEventBus = require('../../src/core/events/eventBus');
const {
  encryptJson,
  decryptJson,
  maskPayoutDetails,
} = require('../../src/core/utils/crypto');
const { generateResellerCode } = require('../../src/core/utils/counters');
const {
  ROLES,
  PERMISSIONS,
  TOKEN_AUDIENCE,
  RESELLER_STATUS,
  EVENT_NAMES,
} = require('@younora/shared-constants');

describe('Slice 1: Reseller Models, Encryption & Onboarding Workflow', () => {
  let superAdminToken;
  let sensitiveStaffToken;
  let regularStaffToken;
  let customerToken;
  let customer;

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

    // Super Admin (has all permissions)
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

    // Staff with resellers.view-sensitive
    const sensitiveStaff = await AdminUser.create({
      name: 'Finance Officer',
      email: 'finance@younora.com',
      passwordHash,
      role: ROLES.STAFF,
      permissions: [PERMISSIONS.RESELLERS_MANAGE, PERMISSIONS.RESELLERS_VIEW_SENSITIVE],
      isActive: true,
    });
    sensitiveStaffToken = jwt.sign(
      { sub: sensitiveStaff._id.toString(), role: sensitiveStaff.role, permissions: sensitiveStaff.permissions },
      env.JWT_ACCESS_SECRET,
      { expiresIn: '1h', audience: TOKEN_AUDIENCE.ADMIN }
    );

    // Regular staff without sensitive view
    const regularStaff = await AdminUser.create({
      name: 'CRM Support',
      email: 'support@younora.com',
      passwordHash,
      role: ROLES.STAFF,
      permissions: [PERMISSIONS.RESELLERS_MANAGE],
      isActive: true,
    });
    regularStaffToken = jwt.sign(
      { sub: regularStaff._id.toString(), role: regularStaff.role, permissions: regularStaff.permissions },
      env.JWT_ACCESS_SECRET,
      { expiresIn: '1h', audience: TOKEN_AUDIENCE.ADMIN }
    );

    // Customer
    customer = await Customer.create({
      name: 'Aishwarya Rai',
      email: 'aishwarya@example.com',
      passwordHash,
      phone: '9876543201',
      isVerified: true,
    });
    customerToken = jwt.sign(
      { sub: customer._id.toString(), role: 'CUSTOMER' },
      env.JWT_ACCESS_SECRET,
      { expiresIn: '1h', audience: TOKEN_AUDIENCE.CUSTOMER }
    );
  });

  describe('Encryption & Decryption Utilities (AES-256-GCM)', () => {
    it('encrypts sensitive payout details and decrypts back accurately', () => {
      const sensitiveData = {
        upiId: 'aishwarya@okhdfcbank',
        accountNumber: '12345678901234',
        ifscCode: 'HDFC0001234',
        panNumber: 'ABCDE1234F',
      };

      const envelope = encryptJson(sensitiveData);
      expect(envelope).toHaveProperty('iv');
      expect(envelope).toHaveProperty('tag');
      expect(envelope).toHaveProperty('content');
      // Must not be plain text
      expect(envelope.content).not.toContain('12345678901234');

      const decrypted = decryptJson(envelope);
      expect(decrypted).toEqual(sensitiveData);
    });

    it('fails decryption if envelope authentication tag is tampered with', () => {
      const sensitiveData = { accountNumber: '9988776655' };
      const envelope = encryptJson(sensitiveData);
      envelope.tag = '00'.repeat(16); // tamper tag

      expect(() => decryptJson(envelope)).toThrow();
    });

    it('masks payout details for safe viewing', () => {
      const data = {
        upiId: 'myname@icici',
        accountNumber: '123456789099',
        panNumber: 'ABCDE1234F',
      };

      const masked = maskPayoutDetails(data);
      expect(masked.accountNumber).toBe('******9099');
      expect(masked.panNumber).toBe('AB******4F');
      expect(masked.upiId).toBe('my***@icici');
    });

    it('generates sequential atomic reseller code', async () => {
      const code1 = await generateResellerCode();
      const code2 = await generateResellerCode();
      expect(code1).toMatch(/^RSL-\d{4}-0001$/);
      expect(code2).toMatch(/^RSL-\d{4}-0002$/);
    });
  });

  describe('Customer Reseller Endpoints (/api/v1/reseller)', () => {
    const validPayoutDetails = {
      upiId: 'aish@paytm',
      accountHolderName: 'Aishwarya Rai',
      accountNumber: '98765432109876',
      ifscCode: 'SBIN0001234',
      panNumber: 'ABCDE5678G',
    };

    it('allows verified customer to apply for reseller status and encrypts details', async () => {
      let appliedEventEmitted = false;
      safeEventBus.subscribe(EVENT_NAMES.RESELLER_APPLIED, (data) => {
        if (data.customerId.toString() === customer._id.toString()) {
          appliedEventEmitted = true;
        }
      });

      const res = await request(app)
        .post('/api/v1/reseller/apply')
        .set('Authorization', `Bearer ${customerToken}`)
        .send({
          businessName: 'Aishwarya Luxury Curations',
          payoutDetails: validPayoutDetails,
        });

      expect(res.status).toBe(201);
      expect(res.body.data.resellerStatus).toBe(RESELLER_STATUS.PENDING);
      expect(res.body.data.resellerBusinessName).toBe('Aishwarya Luxury Curations');
      expect(appliedEventEmitted).toBe(true);

      // Verify in DB that payoutDetails are stored encrypted
      const inDb = await Customer.findById(customer._id);
      expect(inDb.resellerStatus).toBe(RESELLER_STATUS.PENDING);
      expect(inDb.payoutDetails).toHaveProperty('iv');
      expect(inDb.payoutDetails).toHaveProperty('tag');
      expect(inDb.payoutDetails).toHaveProperty('content');
    });

    it('rejects duplicate application when already pending review', async () => {
      customer.resellerStatus = RESELLER_STATUS.PENDING;
      await customer.save();

      const res = await request(app)
        .post('/api/v1/reseller/apply')
        .set('Authorization', `Bearer ${customerToken}`)
        .send({
          businessName: 'My Boutique',
          payoutDetails: validPayoutDetails,
        });

      expect(res.status).toBe(400);
      expect(res.body.message).toContain('already pending review');
    });

    it('GET /api/v1/reseller/me returns masked payout details and stats', async () => {
      customer.resellerStatus = RESELLER_STATUS.APPROVED;
      customer.resellerCode = 'RSL-2611-0001';
      customer.resellerBusinessName = 'Aishwarya Boutique';
      customer.payoutDetails = encryptJson(validPayoutDetails);
      await customer.save();

      const res = await request(app)
        .get('/api/v1/reseller/me')
        .set('Authorization', `Bearer ${customerToken}`);

      expect(res.status).toBe(200);
      expect(res.body.data.resellerStatus).toBe(RESELLER_STATUS.APPROVED);
      expect(res.body.data.resellerCode).toBe('RSL-2611-0001');
      // Payout details must be masked
      expect(res.body.data.payoutDetails.accountNumber).toBe('******9876');
      expect(res.body.data.payoutDetails.panNumber).toBe('AB******8G');
    });

    it('PATCH /api/v1/reseller/me updates business name and re-encrypts payout details', async () => {
      const res = await request(app)
        .patch('/api/v1/reseller/me')
        .set('Authorization', `Bearer ${customerToken}`)
        .send({
          businessName: 'Updated Luxury House',
          payoutDetails: {
            ...validPayoutDetails,
            upiId: 'updated@axis',
          },
        });

      expect(res.status).toBe(200);
      expect(res.body.data.resellerBusinessName).toBe('Updated Luxury House');
      expect(res.body.data.payoutDetails.upiId).toBe('up***@axis');

      const inDb = await Customer.findById(customer._id);
      expect(inDb.resellerBusinessName).toBe('Updated Luxury House');
      const decrypted = decryptJson(inDb.payoutDetails);
      expect(decrypted.upiId).toBe('updated@axis');
    });
  });

  describe('Admin Reseller CRM Endpoints (/api/v1/admin/resellers)', () => {
    let pendingReseller;

    beforeEach(async () => {
      pendingReseller = await Customer.create({
        name: 'Sonam Kapoor',
        email: 'sonam@example.com',
        phone: '9876543209',
        resellerStatus: RESELLER_STATUS.PENDING,
        resellerBusinessName: 'Style by Sonam',
        payoutDetails: encryptJson({
          upiId: 'sonam@hdfc',
          accountNumber: '11223344556677',
          panNumber: 'SONAM1234K',
        }),
        isVerified: true,
      });
    });

    it('lists resellers with filters and pagination', async () => {
      const res = await request(app)
        .get('/api/v1/admin/resellers?status=PENDING')
        .set('Authorization', `Bearer ${regularStaffToken}`);

      expect(res.status).toBe(200);
      expect(res.body.data).toHaveLength(1);
      expect(res.body.data[0].name).toBe('Sonam Kapoor');
    });

    it('masks payout details for regular staff without resellers.view-sensitive', async () => {
      const res = await request(app)
        .get(`/api/v1/admin/resellers/${pendingReseller._id}`)
        .set('Authorization', `Bearer ${regularStaffToken}`);

      expect(res.status).toBe(200);
      expect(res.body.data.payoutDetails.accountNumber).toBe('******6677');
      expect(res.body.data.payoutDetails.panNumber).toBe('SO******4K');
    });

    it('exposes decrypted payout details to staff with resellers.view-sensitive', async () => {
      const res = await request(app)
        .get(`/api/v1/admin/resellers/${pendingReseller._id}`)
        .set('Authorization', `Bearer ${sensitiveStaffToken}`);

      expect(res.status).toBe(200);
      expect(res.body.data.payoutDetails.accountNumber).toBe('11223344556677');
      expect(res.body.data.payoutDetails.panNumber).toBe('SONAM1234K');
    });

    it('approves reseller application, generates code, and emits reseller.approved', async () => {
      let approvedEventEmitted = false;
      safeEventBus.subscribe(EVENT_NAMES.RESELLER_APPROVED, (data) => {
        if (data.customerId.toString() === pendingReseller._id.toString()) {
          approvedEventEmitted = true;
        }
      });

      const res = await request(app)
        .patch(`/api/v1/admin/resellers/${pendingReseller._id}/approve`)
        .set('Authorization', `Bearer ${superAdminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.data.resellerStatus).toBe(RESELLER_STATUS.APPROVED);
      expect(res.body.data.resellerCode).toMatch(/^RSL-\d{4}-\d{4}$/);
      expect(approvedEventEmitted).toBe(true);

      const inDb = await Customer.findById(pendingReseller._id);
      expect(inDb.resellerStatus).toBe(RESELLER_STATUS.APPROVED);
      expect(inDb.isReseller).toBe(true);
    });

    it('rejects reseller application', async () => {
      const res = await request(app)
        .patch(`/api/v1/admin/resellers/${pendingReseller._id}/reject`)
        .set('Authorization', `Bearer ${superAdminToken}`)
        .send({ reason: 'Invalid PAN number provided' });

      expect(res.status).toBe(200);

      const inDb = await Customer.findById(pendingReseller._id);
      expect(inDb.resellerStatus).toBe(RESELLER_STATUS.REJECTED);
      expect(inDb.isReseller).toBe(false);
    });

    it('suspends reseller and deactivates all active share links', async () => {
      pendingReseller.resellerStatus = RESELLER_STATUS.APPROVED;
      await pendingReseller.save();

      const audience = await Audience.create({ name: 'Women', slug: 'women-resell' });
      const category = await Category.create({ name: 'Dresses', slug: 'dresses-resell', audience: audience._id });
      const subcategory = await Subcategory.create({ name: 'Maxi', slug: 'maxi-resell', category: category._id });

      const prod = await Product.create({
        name: 'Velvet Gown',
        slug: 'velvet-gown',
        description: 'Luxury gown',
        audience: audience._id,
        category: category._id,
        subcategory: subcategory._id,
        status: 'ACTIVE',
        colors: [{ name: 'Black', hex: '#000', images: [{ url: 'https://img.com/gown.jpg', publicId: 'p1' }] }],
      });

      const share = await ResellerShare.create({
        reseller: pendingReseller._id,
        product: prod._id,
        token: 'share_token_sonam_1',
        marginPerUnit: 100000,
        isActive: true,
      });

      const res = await request(app)
        .patch(`/api/v1/admin/resellers/${pendingReseller._id}/suspend`)
        .set('Authorization', `Bearer ${superAdminToken}`)
        .send({ reason: 'Policy violation' });

      expect(res.status).toBe(200);

      const inDb = await Customer.findById(pendingReseller._id);
      expect(inDb.resellerStatus).toBe(RESELLER_STATUS.SUSPENDED);

      const shareInDb = await ResellerShare.findById(share._id);
      expect(shareInDb.isActive).toBe(false);

      // Reactivate
      const reactivateRes = await request(app)
        .patch(`/api/v1/admin/resellers/${pendingReseller._id}/reactivate`)
        .set('Authorization', `Bearer ${superAdminToken}`);

      expect(reactivateRes.status).toBe(200);
      const reactivatedShare = await ResellerShare.findById(share._id);
      expect(reactivatedShare.isActive).toBe(true);
    });
  });
});

