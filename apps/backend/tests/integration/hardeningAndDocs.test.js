const request = require('supertest');
const app = require('../../src/app');
const { startTestDb, stopTestDb, clearTestDb } = require('../helpers/testDb');
const { reconcileStock } = require('../../src/scripts/reconcileStock');
const { runDemoSeed } = require('../../src/scripts/demo.seed');
const Variant = require('../../src/modules/catalog/models/variant.model');
const Product = require('../../src/modules/catalog/models/product.model');
const { createLimiter } = require('../../src/core/http/rateLimiters');
const errorMiddleware = require('../../src/core/errors/errorMiddleware');
const express = require('express');

jest.setTimeout(60000);

describe('Phase B13: Hardening, Security, Docs & Stock Reconciliation', () => {
  beforeAll(async () => {
    await startTestDb();
  });

  afterAll(async () => {
    await stopTestDb();
  });

  beforeEach(async () => {
    await clearTestDb();
  });

  describe('Security & Protection Hardening', () => {
    it('generates and propagates unique X-Request-Id on every response', async () => {
      const res = await request(app).get('/health');
      expect(res.status).toBe(200);
      expect(res.headers['x-request-id']).toBeDefined();
      expect(res.headers['x-request-id'].length).toBeGreaterThan(10);
    });

    it('respects client-supplied X-Request-Id header', async () => {
      const customId = 'client-req-uuid-9999-testing';
      const res = await request(app)
        .get('/health')
        .set('X-Request-Id', customId);

      expect(res.status).toBe(200);
      expect(res.headers['x-request-id']).toBe(customId);
    });

    it('enforces Helmet Content-Security-Policy with Razorpay and CDN directives', async () => {
      const res = await request(app).get('/health');
      const csp = res.headers['content-security-policy'];

      expect(csp).toBeDefined();
      expect(csp).toContain('checkout.razorpay.com');
      expect(csp).toContain('res.cloudinary.com');
    });

    it('enforces rate limit error handling structure on threshold breach', async () => {
      const testLimiterApp = express();
      const strictLimiter = createLimiter({
        windowMs: 60000,
        max: 2,
        message: 'Too many calls',
        skipTestOverride: true,
      });
      testLimiterApp.use(strictLimiter);
      testLimiterApp.get('/test', (_req, res) => res.json({ ok: true }));
      testLimiterApp.use(errorMiddleware);

      // Request 1 & 2 pass
      await request(testLimiterApp).get('/test');
      await request(testLimiterApp).get('/test');

      // Request 3 is blocked
      const res3 = await request(testLimiterApp).get('/test');
      expect(res3.status).toBe(429);
      expect(res3.body.code).toBe('RATE_LIMIT_EXCEEDED');
      expect(res3.body.message).toBe('Too many calls');
    });
  });

  describe('OpenAPI Contract & Interactive Documentation', () => {
    it('serves OpenAPI 3.0.3 specification at /api-docs.json and /api-docs/openapi.json', async () => {
      const res = await request(app).get('/api-docs.json');
      expect(res.status).toBe(200);
      expect(res.header['content-type']).toMatch(/application\/json/);
      expect(res.body.openapi).toBe('3.0.3');
      expect(res.body.info.title).toContain('Younora Luxury Fashion Backend API');
      expect(res.body.paths['/health']).toBeDefined();
      expect(res.body.paths['/checkout/place']).toBeDefined();
      expect(res.body.paths['/auth/customer/register']).toBeDefined();
      expect(res.body.components.schemas.MoneyPaise).toBeDefined();

      const aliasRes = await request(app).get('/api-docs/openapi.json');
      expect(aliasRes.status).toBe(200);
      expect(aliasRes.body.openapi).toBe('3.0.3');
    });

    it('serves Swagger UI HTML page at /api-docs and redirects /docs', async () => {
      const res = await request(app).get('/api-docs/');
      expect(res.status).toBe(200);
      expect(res.header['content-type']).toMatch(/text\/html/);
      expect(res.text).toContain('id="swagger-ui"');
      expect(res.text).toContain('swagger-ui-bundle.js');

      const redirectRes = await request(app).get('/docs');
      expect(redirectRes.status).toBe(302);
      expect(redirectRes.headers.location).toBe('/api-docs');
    });
  });

  describe('Stock Mismatch Reconciliation & Repair Script', () => {
    it('verifies 0 mismatches on consistent inventory dataset', async () => {
      // 1. Seed demo dataset
      await runDemoSeed();

      // 2. Run reconciliation in audit mode
      const report = await reconcileStock({ fix: false });
      expect(report.totalVariantsScanned).toBeGreaterThan(0);
      expect(report.mismatchesFound).toBe(0);
      expect(report.discrepancies).toHaveLength(0);
    });

    it('detects artificial stock drift and repairs variant and product totalStock in --fix mode', async () => {
      await runDemoSeed();

      // Find an active variant
      const variant = await Variant.findOne({ sku: 'RCSA-EMERALD-M' });
      expect(variant).toBeDefined();

      const originalStock = variant.stock;
      // Artificially corrupt variant stock
      await Variant.updateOne({ _id: variant._id }, { $set: { stock: originalStock + 7 } });

      // 1. Audit mode detects discrepancy without altering database
      const auditReport = await reconcileStock({ fix: false });
      expect(auditReport.mismatchesFound).toBe(1);
      expect(auditReport.discrepancies[0].sku).toBe('RCSA-EMERALD-M');
      expect(auditReport.discrepancies[0].difference).toBe(-7);

      // Verify DB remains untouched in audit mode
      const corruptedVariant = await Variant.findById(variant._id);
      expect(corruptedVariant.stock).toBe(originalStock + 7);

      // 2. Repair mode restores ground truth
      const repairReport = await reconcileStock({ fix: true });
      expect(repairReport.mismatchesFound).toBe(1);
      expect(repairReport.repairedCount).toBe(1);

      // Verify DB is healed
      const healedVariant = await Variant.findById(variant._id);
      expect(healedVariant.stock).toBe(originalStock);

      const parentProduct = await Product.findById(variant.product);
      expect(parentProduct.totalStock).toBe(30);
    });
  });
});
