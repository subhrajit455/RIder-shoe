const request = require('supertest');
const app = require('../../src/app');
const { startTestDb, stopTestDb, clearTestDb } = require('../helpers/testDb');
const Settings = require('../../src/modules/settings/models/settings.model');
const shippingService = require('../../src/modules/shipping/shipping.service');

describe('Slice 2: Serviceability & Rates Engine + Public Storefront Pincode Serviceability', () => {
  beforeAll(async () => {
    await startTestDb();
  });

  afterAll(async () => {
    await stopTestDb();
  });

  beforeEach(async () => {
    await clearTestDb();
    await Settings.getSettings();
  });

  describe('GET /api/v1/store/pincode/:pin', () => {
    it('returns serviceability details and estimated delivery days for valid 6-digit PIN', async () => {
      // Mock provider
      shippingService.provider.checkServiceability = jest.fn().mockResolvedValueOnce({
        isServiceable: true,
        codAvailable: true,
        estimatedDays: 3,
        couriers: [
          {
            courierName: 'Bluedart Air Express',
            courierCompanyId: '101',
            codAvailable: true,
            estimatedDays: 3,
          },
        ],
      });

      const res = await request(app).get('/api/v1/store/pincode/110001');

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.pincode).toBe('110001');
      expect(res.body.data.serviceable).toBe(true);
      expect(res.body.data.codAvailable).toBe(true);
      expect(res.body.data.estimatedDeliveryDays).toBe(3);
      expect(res.body.data.couriers).toHaveLength(1);
    });

    it('rejects invalid or non-6-digit PIN codes with 400 Bad Request', async () => {
      const res = await request(app).get('/api/v1/store/pincode/12345');
      expect(res.status).toBe(400);
      expect(res.body.message).toContain('valid 6-digit Indian PIN');

      const resAlpha = await request(app).get('/api/v1/store/pincode/11000A');
      expect(resAlpha.status).toBe(400);
    });

    it('disables COD when pincode is in settings.payments.codBlockedPincodes', async () => {
      const settings = await Settings.getSettings();
      settings.payments.codBlockedPincodes = ['400060', '110005'];
      await settings.save();

      shippingService.provider.checkServiceability = jest.fn().mockResolvedValueOnce({
        isServiceable: true,
        codAvailable: true,
        estimatedDays: 2,
        couriers: [],
      });

      const res = await request(app).get('/api/v1/store/pincode/400060');

      expect(res.status).toBe(200);
      expect(res.body.data.serviceable).toBe(true);
      // Even though provider supports COD, store blocklist must override
      expect(res.body.data.codAvailable).toBe(false);
    });

    it('disables COD when settings.payments.codEnabled is false', async () => {
      const settings = await Settings.getSettings();
      settings.payments.codEnabled = false;
      await settings.save();

      shippingService.provider.checkServiceability = jest.fn().mockResolvedValueOnce({
        isServiceable: true,
        codAvailable: true,
        estimatedDays: 2,
        couriers: [],
      });

      const res = await request(app).get('/api/v1/store/pincode/110001');

      expect(res.status).toBe(200);
      expect(res.body.data.codAvailable).toBe(false);
    });

    it('gracefully falls back to zone estimation when logistics provider throws an error', async () => {
      shippingService.provider.checkServiceability = jest
        .fn()
        .mockRejectedValueOnce(new Error('Bigship network timeout'));

      const res = await request(app).get('/api/v1/store/pincode/400001');

      expect(res.status).toBe(200);
      expect(res.body.data.serviceable).toBe(true);
      expect(res.body.data.zone).toBe('West / South');
      expect(res.body.data.estimatedDeliveryDays).toBe(4);
    });
  });

  describe('ShippingService.calculateRates', () => {
    it('returns isFree: true when declaredValue exceeds settings.shipping.freeShippingAbove', async () => {
      const settings = await Settings.getSettings();
      settings.shipping.freeShippingAbove = 500000; // Rs 5,000 = 500000 paise
      await settings.save();

      const rates = await shippingService.calculateRates({
        deliveryPincode: '400001',
        weightGrams: 1000,
        declaredValue: 600000, // Rs 6,000
      });

      expect(rates.isFree).toBe(true);
      expect(rates.shippingFee).toBe(0);
    });

    it('computes courier rate and returns lowest rate when below free shipping threshold', async () => {
      const settings = await Settings.getSettings();
      settings.shipping.freeShippingAbove = 500000;
      await settings.save();

      shippingService.provider.getRates = jest.fn().mockResolvedValueOnce([
        { courierName: 'Bluedart', rate: 18000, estimatedDays: 2 },
        { courierName: 'Delhivery', rate: 9500, estimatedDays: 4 },
      ]);

      const rates = await shippingService.calculateRates({
        deliveryPincode: '400001',
        weightGrams: 500,
        declaredValue: 200000,
      });

      expect(rates.isFree).toBe(false);
      expect(rates.shippingFee).toBe(9500); // 9500 paise is lowest
      expect(rates.couriers).toHaveLength(2);
    });

    it('falls back to settings.shipping.flatFee when provider rate API fails', async () => {
      const settings = await Settings.getSettings();
      settings.shipping.freeShippingAbove = 500000;
      settings.shipping.flatFee = 15000; // Rs 150
      await settings.save();

      shippingService.provider.getRates = jest
        .fn()
        .mockRejectedValueOnce(new Error('Rate service down'));

      const rates = await shippingService.calculateRates({
        deliveryPincode: '400001',
        weightGrams: 500,
        declaredValue: 200000,
      });

      expect(rates.isFree).toBe(false);
      expect(rates.shippingFee).toBe(15000);
    });
  });
});

