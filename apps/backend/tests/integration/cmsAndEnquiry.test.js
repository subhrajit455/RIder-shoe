const request = require('supertest');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');

const app = require('../../src/app');
const { env } = require('../../src/config/env');
const { startTestDb, stopTestDb, clearTestDb } = require('../helpers/testDb');
const AdminUser = require('../../src/modules/users/models/adminUser.model');
const Banner = require('../../src/modules/cms/models/banner.model');
const CmsPage = require('../../src/modules/cms/models/cmsPage.model');
const HomeSection = require('../../src/modules/cms/models/homeSection.model');
const {
  ROLES,
  TOKEN_AUDIENCE,
  PERMISSIONS,
} = require('@younora/shared-constants');

jest.setTimeout(60000);

describe('Phase B12 Slice 1-2: CMS Banners, Pages, Home Sections & Enquiries', () => {
  let superAdminToken;
  let unauthorizedStaffToken;
  let cmsManagerToken;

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

    // 2. Staff without cms.manage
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

    // 3. Staff with cms.manage
    const cmsManager = await AdminUser.create({
      name: 'CMS Manager',
      email: 'cms.manager@younora.com',
      passwordHash,
      role: ROLES.STAFF,
      permissions: [PERMISSIONS.CMS_MANAGE],
      isActive: true,
    });
    cmsManagerToken = jwt.sign(
      { sub: cmsManager._id.toString(), role: cmsManager.role },
      env.JWT_ACCESS_SECRET,
      { expiresIn: '1h', audience: TOKEN_AUDIENCE.ADMIN }
    );
  });

  describe('Admin Banners CRUD', () => {
    it('blocks staff without cms.manage from creating a banner', async () => {
      const res = await request(app)
        .post('/api/v1/admin/banners')
        .set('Authorization', `Bearer ${unauthorizedStaffToken}`)
        .send({
          title: 'Festive Grandeur',
          image: { desktop: { url: 'https://img.com/festive.jpg' } },
        });

      expect(res.status).toBe(403);
    });

    it('creates, lists, updates and deletes a banner successfully', async () => {
      // 1. Create banner
      const createRes = await request(app)
        .post('/api/v1/admin/banners')
        .set('Authorization', `Bearer ${cmsManagerToken}`)
        .send({
          title: 'Royal Festive Collection',
          subtitle: 'Handcrafted luxury ensembles',
          position: 'HERO_MAIN',
          link: '/category/festive',
          image: {
            desktop: { url: 'https://img.com/hero-desktop.jpg' },
            mobile: { url: 'https://img.com/hero-mobile.jpg' },
          },
          sortOrder: 1,
        });

      expect(createRes.status).toBe(201);
      expect(createRes.body.data.title).toBe('Royal Festive Collection');
      const bannerId = createRes.body.data._id;

      // 2. List banners
      const listRes = await request(app)
        .get('/api/v1/admin/banners')
        .set('Authorization', `Bearer ${cmsManagerToken}`)
        .query({ position: 'HERO_MAIN' });

      expect(listRes.status).toBe(200);
      expect(listRes.body.data.length).toBe(1);

      // 3. Update banner
      const updateRes = await request(app)
        .patch(`/api/v1/admin/banners/${bannerId}`)
        .set('Authorization', `Bearer ${cmsManagerToken}`)
        .send({ title: 'Royal Festive Collection 2026' });

      expect(updateRes.status).toBe(200);
      expect(updateRes.body.data.title).toBe('Royal Festive Collection 2026');

      // 4. Delete banner
      const deleteRes = await request(app)
        .delete(`/api/v1/admin/banners/${bannerId}`)
        .set('Authorization', `Bearer ${superAdminToken}`);

      expect(deleteRes.status).toBe(200);
      const check = await Banner.findById(bannerId);
      expect(check).toBeNull();
    });
  });

  describe('Admin CMS Pages CRUD', () => {
    it('creates, retrieves by slug, updates and deletes static pages', async () => {
      // 1. Create page
      const createRes = await request(app)
        .post('/api/v1/admin/pages')
        .set('Authorization', `Bearer ${cmsManagerToken}`)
        .send({
          title: 'Return Policy',
          slug: 'return-policy',
          content: 'Returns are accepted within 7 days via our concierge support.',
          seo: {
            title: 'Return Policy - Younora Luxury Fashion',
            description: 'Learn about our bespoke return and exchange policy.',
          },
        });

      expect(createRes.status).toBe(201);
      expect(createRes.body.data.slug).toBe('return-policy');
      const pageId = createRes.body.data._id;

      // 2. Public Storefront read: GET /api/v1/store/pages/return-policy
      const publicRes = await request(app).get('/api/v1/store/pages/return-policy');
      expect(publicRes.status).toBe(200);
      expect(publicRes.body.data.title).toBe('Return Policy');

      // 3. Update page
      const updateRes = await request(app)
        .patch(`/api/v1/admin/pages/${pageId}`)
        .set('Authorization', `Bearer ${cmsManagerToken}`)
        .send({
          content: 'Updated return policy terms.',
        });

      expect(updateRes.status).toBe(200);
      expect(updateRes.body.data.content).toBe('Updated return policy terms.');

      // 4. Delete page
      const deleteRes = await request(app)
        .delete(`/api/v1/admin/pages/${pageId}`)
        .set('Authorization', `Bearer ${superAdminToken}`);

      expect(deleteRes.status).toBe(200);
      const check = await CmsPage.findById(pageId);
      expect(check).toBeNull();
    });
  });

  describe('Admin Home Sections CRUD & Reordering', () => {
    it('creates, lists and reorders home sections', async () => {
      const section1 = await request(app)
        .post('/api/v1/admin/home-sections')
        .set('Authorization', `Bearer ${cmsManagerToken}`)
        .send({
          title: 'Hero Banner Carousel',
          type: 'HERO_CAROUSEL',
          sortOrder: 1,
        });

      const section2 = await request(app)
        .post('/api/v1/admin/home-sections')
        .set('Authorization', `Bearer ${cmsManagerToken}`)
        .send({
          title: 'Featured Festive Categories',
          type: 'FEATURED_CATEGORIES',
          sortOrder: 2,
        });

      expect(section1.status).toBe(201);
      expect(section2.status).toBe(201);

      // Reorder: swap sortOrder
      const reorderRes = await request(app)
        .post('/api/v1/admin/home-sections/reorder')
        .set('Authorization', `Bearer ${cmsManagerToken}`)
        .send({
          orders: [
            { id: section1.body.data._id, sortOrder: 10 },
            { id: section2.body.data._id, sortOrder: 5 },
          ],
        });

      expect(reorderRes.status).toBe(200);

      const updated1 = await HomeSection.findById(section1.body.data._id);
      const updated2 = await HomeSection.findById(section2.body.data._id);
      expect(updated1.sortOrder).toBe(10);
      expect(updated2.sortOrder).toBe(5);
    });
  });

  describe('Customer Enquiries & Concierge Inbox (§13)', () => {
    it('allows a customer to submit an enquiry and staff to reply', async () => {
      // 1. Customer submits enquiry via storefront
      const submitRes = await request(app)
        .post('/api/v1/store/enquiry')
        .send({
          name: 'Meera Kapoor',
          email: 'meera@example.com',
          phone: '9876543210',
          subject: 'Custom Sizing Query',
          message: 'Can the Banarasi lehenga be customized for a 5 ft 8 in height?',
        });

      expect(submitRes.status).toBe(201);
      expect(submitRes.body.data.id).toBeTruthy();
      const enquiryId = submitRes.body.data.id;

      // 2. Staff views enquiries inbox
      const listRes = await request(app)
        .get('/api/v1/admin/enquiries')
        .set('Authorization', `Bearer ${cmsManagerToken}`)
        .query({ status: 'NEW' });

      expect(listRes.status).toBe(200);
      expect(listRes.body.data.length).toBeGreaterThan(0);

      // 3. Staff replies to enquiry
      const replyRes = await request(app)
        .post(`/api/v1/admin/enquiries/${enquiryId}/reply`)
        .set('Authorization', `Bearer ${cmsManagerToken}`)
        .send({
          text: 'Yes Meera, our master ateliers can tailor the lehenga length to your exact measurements.',
        });

      expect(replyRes.status).toBe(200);
      expect(replyRes.body.data.status).toBe('REPLIED');
      expect(replyRes.body.data.reply.text).toMatch(/master ateliers can tailor/i);

      // 4. Update status to CLOSED
      const statusRes = await request(app)
        .patch(`/api/v1/admin/enquiries/${enquiryId}/status`)
        .set('Authorization', `Bearer ${cmsManagerToken}`)
        .send({ status: 'CLOSED' });

      expect(statusRes.status).toBe(200);
      expect(statusRes.body.data.status).toBe('CLOSED');
    });
  });
});

