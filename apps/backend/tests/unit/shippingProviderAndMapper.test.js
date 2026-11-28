const {
  SHIPMENT_STATUS,
  SHIPMENT_PROVIDER,
  SHIPMENT_TYPE,
  ORDER_STATUS,
  JOB_STATUS,
} = require('@younora/shared-constants');
const {
  mapBigshipStatus,
  mapShipmentToOrderStatus,
  buildDomesticB2CCreateOrderPayload,
} = require('../../src/modules/shipping/providers/bigship/mapper');
const {
  BigshipClient,
  BigshipApiError,
} = require('../../src/modules/shipping/providers/bigship/bigship.client');
const BigshipProvider = require('../../src/modules/shipping/providers/bigship/bigship.provider');
const Shipment = require('../../src/modules/shipping/models/shipment.model');
const Job = require('../../src/core/jobs/job.model');
const mongoose = require('mongoose');

describe('Slice 1: Shipping Provider, Mapper, Client & Models', () => {
  describe('Bigship Status Mapper', () => {
    it('maps known Bigship statuses to canonical SHIPMENT_STATUS', () => {
      expect(mapBigshipStatus('MANIFEST_GENERATED')).toBe(SHIPMENT_STATUS.CREATED);
      expect(mapBigshipStatus('order_created')).toBe(SHIPMENT_STATUS.CREATED);
      expect(mapBigshipStatus('PICKUP_SCHEDULED')).toBe(SHIPMENT_STATUS.PICKUP_SCHEDULED);
      expect(mapBigshipStatus('PICKED_UP')).toBe(SHIPMENT_STATUS.PICKED_UP);
      expect(mapBigshipStatus('IN_TRANSIT')).toBe(SHIPMENT_STATUS.IN_TRANSIT);
      expect(mapBigshipStatus('DISPATCHED')).toBe(SHIPMENT_STATUS.IN_TRANSIT);
      expect(mapBigshipStatus('OUT_FOR_DELIVERY')).toBe(SHIPMENT_STATUS.OUT_FOR_DELIVERY);
      expect(mapBigshipStatus('ofd')).toBe(SHIPMENT_STATUS.OUT_FOR_DELIVERY);
      expect(mapBigshipStatus('DELIVERED')).toBe(SHIPMENT_STATUS.DELIVERED);
      expect(mapBigshipStatus('UNDELIVERED')).toBe(SHIPMENT_STATUS.NDR);
      expect(mapBigshipStatus('RTO_INITIATED')).toBe(SHIPMENT_STATUS.RTO_INITIATED);
      expect(mapBigshipStatus('RTO_DELIVERED')).toBe(SHIPMENT_STATUS.RTO_DELIVERED);
      expect(mapBigshipStatus('CANCELLED')).toBe(SHIPMENT_STATUS.CANCELLED);
      expect(mapBigshipStatus('FAILED')).toBe(SHIPMENT_STATUS.FAILED);
    });

    it('handles unknown statuses, empty strings, and non-strings safely without crashing', () => {
      expect(mapBigshipStatus('UNKNOWN_STATUS_CODE', SHIPMENT_STATUS.IN_TRANSIT)).toBe(
        SHIPMENT_STATUS.IN_TRANSIT
      );
      expect(mapBigshipStatus(null, SHIPMENT_STATUS.CREATED)).toBe(SHIPMENT_STATUS.CREATED);
      expect(mapBigshipStatus('', SHIPMENT_STATUS.PICKED_UP)).toBe(SHIPMENT_STATUS.PICKED_UP);
      expect(mapBigshipStatus(12345, SHIPMENT_STATUS.CREATED)).toBe(SHIPMENT_STATUS.CREATED);
    });

    it('maps canonical shipment status to order lifecycle transitions', () => {
      expect(mapShipmentToOrderStatus(SHIPMENT_STATUS.CREATED)).toBeNull();
      expect(mapShipmentToOrderStatus(SHIPMENT_STATUS.PICKUP_SCHEDULED)).toBeNull();
      expect(mapShipmentToOrderStatus(SHIPMENT_STATUS.PICKED_UP)).toBe(ORDER_STATUS.SHIPPED);
      expect(mapShipmentToOrderStatus(SHIPMENT_STATUS.IN_TRANSIT)).toBe(ORDER_STATUS.SHIPPED);
      expect(mapShipmentToOrderStatus(SHIPMENT_STATUS.OUT_FOR_DELIVERY)).toBe(
        ORDER_STATUS.OUT_FOR_DELIVERY
      );
      expect(mapShipmentToOrderStatus(SHIPMENT_STATUS.DELIVERED)).toBe(ORDER_STATUS.DELIVERED);
      expect(mapShipmentToOrderStatus(SHIPMENT_STATUS.RTO_INITIATED)).toBe(ORDER_STATUS.RTO);
      expect(mapShipmentToOrderStatus(SHIPMENT_STATUS.RTO_DELIVERED)).toBe(ORDER_STATUS.RTO);
    });
  });

  describe('Bigship Payload Mapper (Unified Outbound Domestic B2C)', () => {
    it('builds valid COD payload reconciling shipping charges so collectableAmount <= totalAmount', () => {
      const order = {
        orderNo: 'YNR-2611-00030',
        payment: { method: 'COD' },
        pricing: {
          subtotal: 449900, // ₹4499
          shippingFee: 40000, // ₹400
          grandTotal: 489900, // ₹4899
        },
        shippingAddress: {
          name: 'Priya Sharma',
          phone: '9876543210',
          line1: 'Flat 402, Lotus Tower',
          city: 'Mumbai',
          state: 'Maharashtra',
          pincode: '400001',
        },
        items: [
          {
            name: 'Classic White Leather Sneakers',
            qty: 1,
            sellingPrice: 449900,
            hsnCode: '6403',
          },
        ],
      };

      const payload = buildDomesticB2CCreateOrderPayload({
        order,
        shipment: { weight: 800 },
        pickupLocationId: 215854,
      });

      expect(payload.MasterOrderPaymentMode).toBe(2); // COD
      expect(payload.MasterOrderInvoiceAmount).toBe(4899);
      expect(payload.boxes[0].products).toHaveLength(2); // Product + Shipping Charge

      const [product, shippingLine] = payload.boxes[0].products;
      expect(product.productName).toBe('Classic White Leather Sneakers');
      expect(product.totalAmount).toBe(4499);
      expect(product.collectableAmount).toBe(4499);
      expect(product.collectableAmount).toBeLessThanOrEqual(product.totalAmount);

      expect(shippingLine.productName).toBe('Shipping & Delivery Charge');
      expect(shippingLine.totalAmount).toBe(400);
      expect(shippingLine.collectableAmount).toBe(400);
      expect(shippingLine.collectableAmount).toBeLessThanOrEqual(shippingLine.totalAmount);

      // Sum of product total amounts must strictly equal MasterOrderInvoiceAmount
      const sumTotal = payload.boxes[0].products.reduce((acc, p) => acc + p.totalAmount, 0);
      expect(sumTotal).toBe(4899);

      // Sum of collectable amounts must equal grandTotal for COD
      const sumCollectable = payload.boxes[0].products.reduce((acc, p) => acc + p.collectableAmount, 0);
      expect(sumCollectable).toBe(4899);
    });

    it('builds valid Prepaid/Online payload where collectableAmount is 0 for all items', () => {
      const order = {
        orderNo: 'YNR-2611-00031',
        payment: { method: 'ONLINE' },
        pricing: {
          subtotal: 449900,
          shippingFee: 0,
          grandTotal: 449900,
        },
        shippingAddress: {
          name: 'Priya Sharma',
          phone: '9876543210',
          line1: 'Flat 402, Lotus Tower',
          city: 'Mumbai',
          state: 'Maharashtra',
          pincode: '400001',
        },
        items: [
          {
            name: 'Classic White Leather Sneakers',
            qty: 1,
            sellingPrice: 449900,
            hsnCode: '6403',
          },
        ],
      };

      const payload = buildDomesticB2CCreateOrderPayload({
        order,
        shipment: { weight: 800 },
        pickupLocationId: 215854,
      });

      expect(payload.MasterOrderPaymentMode).toBe(1); // Prepaid
      expect(payload.MasterOrderInvoiceAmount).toBe(4499);
      payload.boxes[0].products.forEach((p) => {
        expect(p.collectableAmount).toBe(0);
        expect(p.collectableAmount).toBeLessThanOrEqual(p.totalAmount);
      });
    });
  });

  describe('BigshipClient Token Caching & Error Normalization', () => {
    it('caches authentication token and reuses it across calls', async () => {
      const client = new BigshipClient({
        baseUrl: 'https://mock.bigship.in',
        userName: 'test_user',
        password: 'test_password',
      });

      let loginCalls = 0;
      client.http.post = jest.fn().mockImplementation((url) => {
        if (url === '/api/login') {
          loginCalls += 1;
          return Promise.resolve({
            data: { token: 'mock-jwt-token-12345', expires_in: 3600 },
          });
        }
        return Promise.resolve({ data: { success: true } });
      });

      const token1 = await client.getAuthToken();
      expect(token1).toBe('mock-jwt-token-12345');
      expect(loginCalls).toBe(1);

      // Second call must reuse token from cache
      const token2 = await client.getAuthToken();
      expect(token2).toBe('mock-jwt-token-12345');
      expect(loginCalls).toBe(1);
    });

    it('refreshes token and retries once on 401 Unauthorized', async () => {
      const client = new BigshipClient();
      client.token = 'expired-token';
      client.tokenExpiresAt = Date.now() + 100000;

      let requestCount = 0;
      client.getAuthToken = jest.fn().mockResolvedValue('fresh-token');

      client.http.request = jest.fn().mockImplementation(() => {
        requestCount += 1;
        if (requestCount === 1) {
          const err = new Error('Unauthorized');
          err.response = { status: 401, data: { message: 'Token expired' } };
          return Promise.reject(err);
        }
        return Promise.resolve({ data: { status: 'success' } });
      });

      const result = await client.request({ method: 'get', url: '/api/test' });
      expect(result).toEqual({ status: 'success' });
      expect(requestCount).toBe(2);
    });

    it('normalizes HTTP errors into BigshipApiError with statusCode', () => {
      const client = new BigshipClient();
      const err = new Error('Bad Request');
      err.response = { status: 400, data: { message: 'Invalid delivery pincode' } };

      const normalized = client._normalizeError(err, 'Failed');
      expect(normalized).toBeInstanceOf(BigshipApiError);
      expect(normalized.statusCode).toBe(400);
      expect(normalized.message).toBe('Invalid delivery pincode');
    });

    it('deduplicates concurrent getAuthToken() calls and extracts data.token + data.tokenExpiringAt', async () => {
      const client = new BigshipClient({
        baseUrl: 'https://api.bigship.direct/',
        userName: 'test_user',
        password: 'test_password',
        accessKey: 'test_key',
      });

      const futureIso = new Date(Date.now() + 3600 * 1000).toISOString();
      client.http.post = jest.fn().mockResolvedValue({
        data: {
          status: true,
          data: {
            token: 'nested-bigship-token',
            tokenExpiringAt: futureIso,
          },
        },
      });

      const [t1, t2, t3] = await Promise.all([
        client.getAuthToken(),
        client.getAuthToken(),
        client.getAuthToken(),
      ]);

      expect(t1).toBe('nested-bigship-token');
      expect(t2).toBe('nested-bigship-token');
      expect(t3).toBe('nested-bigship-token');
      expect(client.http.post).toHaveBeenCalledTimes(1);
      expect(client.tokenExpiresAt).toBe(Date.parse(futureIso));
    });

    it('recovers once when Bigship returns HTTP 200 with status_code 401 and does not loop on repeated 401', async () => {
      const client = new BigshipClient();
      client.token = 'stale-token';
      client.tokenExpiresAt = Date.now() + 100000;
      client.getAuthToken = jest.fn().mockResolvedValue('fresh-token');

      let calls = 0;
      client.http.request = jest.fn().mockImplementation(() => {
        calls += 1;
        if (calls === 1) {
          return Promise.resolve({
            status: 200,
            data: { status: false, status_code: 401, message: 'Unauthenticated', error: 'Invalid token or session expired.' },
          });
        }
        return Promise.resolve({ status: 200, data: { status: true, data: { order_status: 'IN_TRANSIT' } } });
      });

      const res = await client.get('api/outbound/track-order', { CustomGlobalOrderId: '679718869' });
      expect(res.data.order_status).toBe('IN_TRANSIT');
      expect(calls).toBe(2);

      // Repeated 401 must fail without infinite retries
      client.http.request = jest.fn().mockResolvedValue({
        status: 200,
        data: { status: false, status_code: 401, message: 'Unauthenticated', error: 'Invalid token or session expired.' },
      });
      await expect(
        client.get('api/outbound/track-order', { CustomGlobalOrderId: '679718869' })
      ).rejects.toThrow(/Invalid token or session expired/i);
      expect(client.http.request).toHaveBeenCalledTimes(2);
    });

    it('sends Authorization Bearer token and CustomGlobalOrderId / TrackingNumber for track-order', async () => {
      const client = new BigshipClient();
      client.token = 'valid-token-abc';
      client.tokenExpiresAt = Date.now() + 120000;
      client.http.request = jest.fn().mockResolvedValue({
        status: 200,
        data: { status: true, data: { order_status: 'DELIVERED', tracking_histories: [] } },
      });

      const provider = new BigshipProvider(client);
      await provider.track({ bigshipOrderId: '679718869', awb: 'AWB998877' });

      expect(client.http.request).toHaveBeenCalledWith(
        expect.objectContaining({
          method: 'get',
          url: 'api/outbound/track-order',
          params: { CustomGlobalOrderId: '679718869', TrackingNumber: 'AWB998877' },
          headers: expect.objectContaining({
            Authorization: 'Bearer valid-token-abc',
          }),
        })
      );
    });
  });

  describe('BigshipProvider Methods', () => {
    let mockClient;
    let provider;

    beforeEach(() => {
      mockClient = {
        post: jest.fn(),
        get: jest.fn(),
      };
      provider = new BigshipProvider(mockClient);
    });

    it('checkServiceability returns formatted courier availability and delivery estimates', async () => {
      mockClient.post.mockResolvedValueOnce({
        data: {
          is_serviceable: true,
          available_couriers: [
            {
              courier_id: '101',
              courier_name: 'Bluedart Air Express',
              cod_available: true,
              estimated_delivery_days: 2,
            },
          ],
        },
      });

      const res = await provider.checkServiceability({
        pickupPincode: '110001',
        deliveryPincode: '400001',
        weightGrams: 750,
        cod: true,
      });

      expect(res.isServiceable).toBe(true);
      expect(res.codAvailable).toBe(true);
      expect(res.estimatedDays).toBe(2);
      expect(res.couriers).toHaveLength(1);
      expect(res.couriers[0].courierName).toBe('Bluedart Air Express');
    });

    it('getRates formats freight charges in integer paise (Rule 7)', async () => {
      mockClient.post.mockResolvedValueOnce({
        data: {
          rates: [
            {
              courier_id: '101',
              courier_name: 'Bluedart Air Express',
              rate: 185.5, // Rs 185.50
              estimated_delivery_days: 2,
            },
          ],
        },
      });

      const rates = await provider.getRates({
        pickupPincode: '110001',
        deliveryPincode: '400001',
        weightGrams: 500,
      });

      expect(rates).toHaveLength(1);
      expect(rates[0].courierName).toBe('Bluedart Air Express');
      // Rs 185.50 = 18550 paise
      expect(rates[0].rate).toBe(18550);
      expect(Number.isInteger(rates[0].rate)).toBe(true);
    });

    it('createShipment calls Bigship API and returns AWB and labels', async () => {
      mockClient.post.mockResolvedValueOnce({
        data: {
          order_id: 'BS-ORD-1234',
          awb_number: 'AWB123456789',
          courier_name: 'Bluedart Air Express',
          label_url: 'https://api.bigship.in/labels/AWB123456789.pdf',
          manifest_url: 'https://api.bigship.in/manifests/AWB123456789.pdf',
          freight_charge: 150.0,
          cod_charge: 30.0,
        },
      });

      const order = {
        orderNo: 'YNR-2611-00001',
        shippingAddress: {
          name: 'Meera Kapoor',
          phone: '9876543299',
          line1: 'B-701, Oberoi Splendor',
          city: 'Mumbai',
          state: 'Maharashtra',
          pincode: '400060',
        },
        items: [{ name: 'Silk Lehenga', sku: 'YNR-LEH-01', qty: 1, sellingPrice: 3000000 }],
        payment: { method: 'COD' },
      };

      const result = await provider.createShipment({
        order,
        shipment: { weight: 1000 },
        codAmount: 3000000,
      });

      expect(result.bigshipOrderId).toBe('BS-ORD-1234');
      expect(result.awb).toBe('AWB123456789');
      expect(result.courier).toBe('Bluedart Air Express');
      expect(result.labelUrl).toContain('AWB123456789.pdf');
      expect(result.charges.totalCharges).toBe(18000); // (150 + 30) * 100 paise
    });

    it('track retrieves live scan events and maps current status', async () => {
      mockClient.get.mockResolvedValueOnce({
        data: {
          awb: 'AWB123456789',
          current_status: 'IN_TRANSIT',
          scans: [
            {
              status: 'PICKED_UP',
              activity: 'Picked up from Delhi warehouse',
              location: 'Delhi',
              timestamp: '2026-11-08T12:00:00Z',
            },
          ],
        },
      });

      const trackRes = await provider.track({ awb: 'AWB123456789' });
      expect(trackRes.status).toBe(SHIPMENT_STATUS.IN_TRANSIT);
      expect(trackRes.trackingEvents).toHaveLength(1);
      expect(trackRes.trackingEvents[0].status).toBe(SHIPMENT_STATUS.PICKED_UP);
    });

    it('parseWebhook extracts event details and maps status safely', () => {
      const webhookPayload = {
        data: {
          awb_number: 'AWB123456789',
          current_status: 'DELIVERED',
          status_description: 'Delivered to customer',
          location: 'Mumbai',
          timestamp: '2026-11-09T14:30:00Z',
        },
      };

      const parsed = provider.parseWebhook(webhookPayload);
      expect(parsed.awb).toBe('AWB123456789');
      expect(parsed.status).toBe(SHIPMENT_STATUS.DELIVERED);
      expect(parsed.activity).toBe('Delivered to customer');
      expect(parsed.location).toBe('Mumbai');
    });

    it('forwards explicit codAmount through BigshipProvider.createShipment into payload', async () => {
      const mockClient = {
        get: jest.fn().mockResolvedValue({ data: [{ warehouseId: 28086 }] }),
        post: jest.fn().mockResolvedValue({ data: { CustomGlobalOrderId: 'BS-COD-ADV-1' } }),
      };
      const provider = new BigshipProvider(mockClient);
      await provider.createShipment({
        order: {
          orderNo: 'YNR-COD-ADV-1',
          payment: { method: 'COD' },
          pricing: { grandTotal: 100000, codCollectAmount: 80000 },
          shippingAddress: { name: 'Asha', phone: '9876543210', line1: 'Line 1', city: 'Pune', state: 'Maharashtra', pincode: '411001' },
          items: [{ name: 'Silk Kurta', qty: 1, sellingPrice: 100000, hsnCode: '6204' }],
        },
        shipment: { weight: 500 },
        codAmount: 65000,
      });

      const postedPayload = mockClient.post.mock.calls[0][1];
      const sumCollectable = postedPayload.boxes[0].products.reduce((acc, p) => acc + p.collectableAmount, 0);
      expect(sumCollectable).toBe(650);
    });

    it('uses codCollectAmount for COD order with 20% advance payment', () => {
      const payload = buildDomesticB2CCreateOrderPayload({
        order: {
          orderNo: 'YNR-ADV-20',
          payment: { method: 'COD' },
          pricing: { grandTotal: 100000, codCollectAmount: 80000 },
          shippingAddress: { name: 'Riya', phone: '9876543210', line1: 'Line 1', city: 'Delhi', state: 'Delhi', pincode: '110001' },
          items: [{ name: 'Linen Tunic', qty: 1, sellingPrice: 100000, hsnCode: '6204' }],
        },
        shipment: { weight: 500 },
        pickupLocationId: 28086,
      });

      expect(payload.MasterOrderPaymentMode).toBe(2);
      expect(payload.MasterOrderInvoiceAmount).toBe(1000);
      const sumCollectable = payload.boxes[0].products.reduce((acc, p) => acc + p.collectableAmount, 0);
      expect(sumCollectable).toBe(800);
    });

    it('uses resalePrice, finalPrice, and codCollectAmount for reseller COD and advance orders', () => {
      const resellerCodPayload = buildDomesticB2CCreateOrderPayload({
        order: {
          orderNo: 'YNR-RES-COD',
          payment: { method: 'COD' },
          reselling: { isResellerOrder: true },
          pricing: { grandTotal: 115000, finalPrice: 140000, codCollectAmount: 140000 },
          shippingAddress: { name: 'Meera', phone: '9876543210', line1: 'Line 1', city: 'Jaipur', state: 'Rajasthan', pincode: '302001' },
          items: [{ name: 'Banarasi Saree', qty: 1, sellingPrice: 100000, resalePrice: 140000, hsnCode: '5007' }],
        },
        shipment: { weight: 600 },
        pickupLocationId: 28086,
      });

      expect(resellerCodPayload.MasterOrderInvoiceAmount).toBe(1400);
      expect(resellerCodPayload.boxes[0].products[0].amount).toBe('1400');
      expect(resellerCodPayload.boxes[0].products[0].collectableAmount).toBe(1400);

      const resellerAdvancePayload = buildDomesticB2CCreateOrderPayload({
        order: {
          orderNo: 'YNR-RES-ADV',
          payment: { method: 'COD' },
          reselling: { isResellerOrder: true },
          pricing: { grandTotal: 115000, finalPrice: 140000, payableNow: 23000, codCollectAmount: 117000 },
          shippingAddress: { name: 'Meera', phone: '9876543210', line1: 'Line 1', city: 'Jaipur', state: 'Rajasthan', pincode: '302001' },
          items: [{ name: 'Banarasi Saree', qty: 1, sellingPrice: 100000, resalePrice: 140000, hsnCode: '5007' }],
        },
        shipment: { weight: 600 },
        pickupLocationId: 28086,
      });

      expect(resellerAdvancePayload.MasterOrderInvoiceAmount).toBe(1400);
      expect(resellerAdvancePayload.boxes[0].products[0].collectableAmount).toBe(1170);
    });
  });

  describe('Shipment & Job Mongoose Models', () => {
    it('instantiates valid Shipment model with defaults', () => {
      const fakeOrderId = new mongoose.Types.ObjectId();
      const shipment = new Shipment({
        order: fakeOrderId,
        orderNo: 'YNR-2611-00001',
      });

      expect(shipment.order).toEqual(fakeOrderId);
      expect(shipment.orderNo).toBe('YNR-2611-00001');
      expect(shipment.provider).toBe(SHIPMENT_PROVIDER.BIGSHIP);
      expect(shipment.type).toBe(SHIPMENT_TYPE.FORWARD);
      expect(shipment.status).toBe(SHIPMENT_STATUS.CREATED);
      expect(shipment.weight).toBe(500);
      expect(shipment.dimensions.lengthCm).toBe(30);
    });

    it('instantiates valid Job model with defaults', () => {
      const job = new Job({
        type: 'CREATE_FORWARD_SHIPMENT',
        payload: { orderNo: 'YNR-2611-00001' },
      });

      expect(job.type).toBe('CREATE_FORWARD_SHIPMENT');
      expect(job.status).toBe(JOB_STATUS.PENDING);
      expect(job.attempts).toBe(0);
      expect(job.maxAttempts).toBe(5);
      expect(job.lockedAt).toBeNull();
      expect(job.completedAt).toBeNull();
    });
  });
});

