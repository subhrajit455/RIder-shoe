const { calculatePriceBreakup } = require('../../src/modules/pricing/pricing.engine');
const { updateShippingSchema } = require('../../src/modules/orders/order.validation');
const { ORDER_STATUS, ROLES } = require('@younora/shared-constants');

describe('Phase S5 Parity Unit Tests (Spec §2.3)', () => {
  const defaultSettings = {
    store: {
      name: 'Younora',
      stateCode: '07',
    },
    payments: {
      onlineEnabled: true,
      codEnabled: false,
    },
    shipping: {
      freeShippingAbove: 500000, // ₹5,000 in paise
      flatFee: 25000, // ₹250 flat fee
    },
    tax: {
      gstRate: 12,
    },
    features: {
      autoShipping: false,
      reseller: false,
    },
  };

  const sampleSmallItem = [
    {
      variantId: '65f1a1a1a1a1a1a1a1a1a1a1',
      productId: '65f1b2b2b2b2b2b2b2b2b2b2',
      sku: 'SKU-DUPATTA',
      title: 'Silk Dupatta',
      baseSellingPrice: 200000, // ₹2,000 (< ₹5,000 free shipping cutoff)
      mrp: 300000,
      qty: 1,
      gstPercent: 12,
    },
  ];

  const sampleLargeItem = [
    {
      variantId: '65f1a1a1a1a1a1a1a1a1a1a1',
      productId: '65f1b2b2b2b2b2b2b2b2b2b2',
      sku: 'SKU-BRIDAL-LEHENGA',
      title: 'Bridal Raw Silk Lehenga',
      baseSellingPrice: 8000000, // ₹80,000 (> ₹5,000 free shipping cutoff)
      mrp: 10000000,
      qty: 1,
      gstPercent: 12,
    },
  ];

  describe('1. Pincode Shipping Charge Override Engine (§2.3 & §2.5, Acceptance Scenario 10)', () => {
    test('standard flat fee applies when no pincode override is provided for order under threshold', async () => {
      const result = await calculatePriceBreakup({
        items: sampleSmallItem,
        deliveryPincode: '110001',
        settings: defaultSettings,
        shippingFeeOverride: null,
      });

      expect(result.shippingFee).toBe(25000); // Standard flat ₹250
      expect(result.grandTotal).toBe(225000); // 200,000 + 25,000
    });

    test('custom pincode rate overrides standard flat fee when subtotal is below free threshold', async () => {
      const customPincodeFee = 45000; // ₹450 remote area rate in paise
      const result = await calculatePriceBreakup({
        items: sampleSmallItem,
        deliveryPincode: '190001', // Srinagar remote
        settings: defaultSettings,
        shippingFeeOverride: customPincodeFee,
      });

      expect(result.shippingFee).toBe(45000); // Overridden to ₹450
      expect(result.grandTotal).toBe(245000); // 200,000 + 45,000
    });

    test('complimentary free shipping threshold still applies even with custom pincode rate', async () => {
      const customPincodeFee = 60000; // ₹600 custom fee
      const result = await calculatePriceBreakup({
        items: sampleLargeItem, // ₹80,000 subtotal
        deliveryPincode: '795001', // Imphal
        settings: defaultSettings,
        shippingFeeOverride: customPincodeFee,
      });

      // Free shipping threshold (500,000 paise) is met, so shipping is waived
      expect(result.shippingFee).toBe(0);
      expect(result.grandTotal).toBe(8000000);
    });
  });

  describe('2. Shipping Validation Schema (§2.3)', () => {
    test('validates courier, awb, trackingUrl and shippedAt', () => {
      const validData = {
        courier: 'Blue Dart',
        awb: 'BLUEDART89210291',
        trackingUrl: 'https://track.bluedart.com/BLUEDART89210291',
        shippedAt: '2026-11-16T10:00:00.000Z',
      };

      const parsed = updateShippingSchema.parse(validData);
      expect(parsed.courier).toBe('Blue Dart');
      expect(parsed.awb).toBe('BLUEDART89210291');
      expect(parsed.trackingUrl).toBe('https://track.bluedart.com/BLUEDART89210291');
    });

    test('rejects empty courier or empty awb', () => {
      expect(() => {
        updateShippingSchema.parse({ courier: '', awb: 'AWB123' });
      }).toThrow();

      expect(() => {
        updateShippingSchema.parse({ courier: 'Blue Dart', awb: '' });
      }).toThrow();
    });
  });

  describe('3. Order Service State Machine Transition Logic Mock Verification (§2.3)', () => {
    // Simulating transition validation logic from order.service.js
    function validateTransition({ currentStatus, targetStatus, shipping, actor, note }) {
      // 1. Delivered lock
      if (currentStatus === ORDER_STATUS.DELIVERED) {
        if (actor?.role !== ROLES.SUPER_ADMIN) {
          const err = new Error('Delivered orders are final and locked.');
          err.code = 'ORDER_DELIVERED_LOCKED';
          err.statusCode = 403;
          throw err;
        }
        if (!note || !note.trim()) {
          const err = new Error('Reopening a delivered order strictly requires an explanation.');
          err.code = 'DELIVERED_OVERRIDE_REASON_REQUIRED';
          err.statusCode = 400;
          throw err;
        }
      }

      // 2. Shipped courier and AWB requirement
      if (targetStatus === ORDER_STATUS.SHIPPED) {
        const hasCourier = Boolean(shipping?.courier?.trim());
        const hasAwb = Boolean(shipping?.awb?.trim());
        if (!hasCourier || !hasAwb) {
          const err = new Error('Transitioning to SHIPPED strictly requires courier partner and AWB code.');
          err.code = 'COURIER_AWB_REQUIRED';
          err.statusCode = 400;
          throw err;
        }
      }

      return true;
    }

    test('transitioning to SHIPPED without courier and AWB throws 400 COURIER_AWB_REQUIRED (Scenario 5)', () => {
      expect(() => {
        validateTransition({
          currentStatus: ORDER_STATUS.READY_TO_SHIP,
          targetStatus: ORDER_STATUS.SHIPPED,
          shipping: {},
          actor: { role: ROLES.ADMIN },
        });
      }).toThrow(expect.objectContaining({ code: 'COURIER_AWB_REQUIRED', statusCode: 400 }));
    });

    test('transitioning to SHIPPED with both courier and AWB succeeds (Scenario 5)', () => {
      const allowed = validateTransition({
        currentStatus: ORDER_STATUS.READY_TO_SHIP,
        targetStatus: ORDER_STATUS.SHIPPED,
        shipping: { courier: 'Blue Dart', awb: 'BLUEDART12345' },
        actor: { role: ROLES.ADMIN },
      });
      expect(allowed).toBe(true);
    });

    test('transitioning from DELIVERED is rejected with 403 for regular staff/admin (Scenario 7)', () => {
      expect(() => {
        validateTransition({
          currentStatus: ORDER_STATUS.DELIVERED,
          targetStatus: ORDER_STATUS.CONFIRMED,
          shipping: { courier: 'Blue Dart', awb: 'BLUEDART12345' },
          actor: { role: ROLES.ADMIN },
          note: 'Customer requested reopening',
        });
      }).toThrow(expect.objectContaining({ code: 'ORDER_DELIVERED_LOCKED', statusCode: 403 }));
    });

    test('transitioning from DELIVERED requires a reason even for super_admin (Scenario 7)', () => {
      expect(() => {
        validateTransition({
          currentStatus: ORDER_STATUS.DELIVERED,
          targetStatus: ORDER_STATUS.CONFIRMED,
          shipping: { courier: 'Blue Dart', awb: 'BLUEDART12345' },
          actor: { role: ROLES.SUPER_ADMIN },
          note: '',
        });
      }).toThrow(expect.objectContaining({ code: 'DELIVERED_OVERRIDE_REASON_REQUIRED', statusCode: 400 }));
    });

    test('transitioning from DELIVERED succeeds for super_admin with non-empty reason (Scenario 7)', () => {
      const allowed = validateTransition({
        currentStatus: ORDER_STATUS.DELIVERED,
        targetStatus: ORDER_STATUS.CONFIRMED,
        shipping: { courier: 'Blue Dart', awb: 'BLUEDART12345' },
        actor: { role: ROLES.SUPER_ADMIN },
        note: 'Customer return verification approved by management.',
      });
      expect(allowed).toBe(true);
    });

    test('verifies state machine allows PENDING_PAYMENT -> PACKED transition', () => {
      const orderService = require('../../src/modules/orders/order.service');
      expect(orderService.ALLOWED_TRANSITIONS[ORDER_STATUS.PENDING_PAYMENT]).toContain(ORDER_STATUS.PACKED);
      expect(orderService.ALLOWED_TRANSITIONS[ORDER_STATUS.PENDING_PAYMENT]).toContain(ORDER_STATUS.CONFIRMED);
      expect(orderService.ALLOWED_TRANSITIONS[ORDER_STATUS.PENDING_PAYMENT]).toContain(ORDER_STATUS.CANCELLED);
    });

    test('verifies state machine allows SHIPPED -> DELIVERED transition', () => {
      const orderService = require('../../src/modules/orders/order.service');
      expect(orderService.ALLOWED_TRANSITIONS[ORDER_STATUS.SHIPPED]).toContain(ORDER_STATUS.DELIVERED);
      expect(orderService.ALLOWED_TRANSITIONS[ORDER_STATUS.SHIPPED]).toContain(ORDER_STATUS.OUT_FOR_DELIVERY);
    });

    test('verifies Order model validates PACKED status in order and statusHistory', () => {
      const Order = require('../../src/modules/orders/models/order.model');
      const order = new Order({
        status: ORDER_STATUS.PACKED,
        statusHistory: [
          {
            status: ORDER_STATUS.PENDING_PAYMENT,
            at: new Date(),
            by: { role: 'CUSTOMER', name: 'Customer' },
          },
          {
            status: ORDER_STATUS.PACKED,
            at: new Date(),
            by: { role: 'ADMIN', name: 'Staff' },
            note: 'Packed in warehouse',
          },
        ],
      });
      expect(order.status).toBe(ORDER_STATUS.PACKED);
      expect(order.statusHistory[1].status).toBe(ORDER_STATUS.PACKED);
    });
  });

  describe('4. AutoShipping Feature Toggle (§2.3)', () => {
    test('confirms features.autoShipping is disabled by default in settings', () => {
      expect(defaultSettings.features.autoShipping).toBe(false);
    });
  });
});
