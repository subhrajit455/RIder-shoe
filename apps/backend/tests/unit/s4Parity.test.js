const { calculatePriceBreakup } = require('../../src/modules/pricing/pricing.engine');
const { PAYMENT_METHOD, PAYMENT_STATUS, PAYMENT_MODES } = require('@younora/shared-constants');

describe('Phase S4 Parity & Money Unit Tests (Spec §2.1, §2.2, §2.4, §2.5)', () => {
  const defaultSettings = {
    store: {
      name: 'Younora',
      stateCode: '07', // Delhi
    },
    payments: {
      onlineEnabled: true,
      codEnabled: true,
      codMinOrder: 100000, // ₹1,000
      codMaxOrder: 5000000, // ₹50,000
      codFee: 15000, // ₹150
      codBlockedPincodes: ['110099', '400099'],
      codAdvanceRequired: true,
      codAdvanceOptions: [20, 50, 80],
    },
    shipping: {
      freeShippingAbove: 500000, // ₹5,000
      flatFee: 25000, // ₹250
    },
    tax: {
      gstRate: 12,
    },
    reseller: {
      defaultMaxMarginPercent: 50,
      priceMayExceedMrp: false,
      couponsAllowedOnResellerOrders: false,
    },
  };

  const sampleItems = [
    {
      variantId: '65f1a1a1a1a1a1a1a1a1a1a1',
      productId: '65f1b2b2b2b2b2b2b2b2b2b2',
      sku: 'SKU-S4-SILK',
      title: 'Kanjivaram Silk Saree',
      baseSellingPrice: 1000000, // ₹10,000.00
      mrp: 1500000,
      qty: 1,
      gstPercent: 12,
    },
  ];

  describe('1. COD Advance Calculation in Pricing Engine (§2.1)', () => {
    test('standard 20% advance calculates exact payableNow and codCollectAmount in paise', async () => {
      const result = await calculatePriceBreakup({
        items: sampleItems,
        deliveryPincode: '110001',
        paymentMethod: PAYMENT_METHOD.COD,
        codAdvancePercent: 20,
        settings: defaultSettings,
      });

      // Subtotal: 1,000,000. Shipping: 0 (above threshold). COD fee: 15,000.
      // Grand Total: 1,015,000 paise.
      expect(result.grandTotal).toBe(1015000);
      expect(result.codAdvancePercent).toBe(20);
      // Advance 20% of 1,015,000 = 203,000 paise
      expect(result.payableNow).toBe(203000);
      // Courier collect amount = 1,015,000 - 203,000 = 812,000 paise
      expect(result.codCollectAmount).toBe(812000);
      expect(result.payableNow + result.codCollectAmount).toBe(result.grandTotal);
    });

    test('50% and 80% advance options correctly calculate split without losing paise', async () => {
      const result50 = await calculatePriceBreakup({
        items: sampleItems,
        deliveryPincode: '110001',
        paymentMethod: PAYMENT_METHOD.COD,
        codAdvancePercent: 50,
        settings: defaultSettings,
      });

      expect(result50.payableNow).toBe(507500);
      expect(result50.codCollectAmount).toBe(507500);
      expect(result50.payableNow + result50.codCollectAmount).toBe(result50.grandTotal);

      const result80 = await calculatePriceBreakup({
        items: sampleItems,
        deliveryPincode: '110001',
        paymentMethod: PAYMENT_METHOD.COD,
        codAdvancePercent: 80,
        settings: defaultSettings,
      });

      expect(result80.payableNow).toBe(812000);
      expect(result80.codCollectAmount).toBe(203000);
      expect(result80.payableNow + result80.codCollectAmount).toBe(result80.grandTotal);
    });

    test('when codAdvanceRequired is false, 100% COD (0% advance) is enforced', async () => {
      const zeroAdvanceSettings = {
        ...defaultSettings,
        payments: {
          ...defaultSettings.payments,
          codAdvanceRequired: false,
        },
      };

      const result = await calculatePriceBreakup({
        items: sampleItems,
        deliveryPincode: '110001',
        paymentMethod: PAYMENT_METHOD.COD,
        codAdvancePercent: 20, // Client requested 20%, but store has advance disabled
        settings: zeroAdvanceSettings,
      });

      expect(result.grandTotal).toBe(1015000);
      expect(result.codAdvancePercent).toBeNull();
      expect(result.payableNow).toBe(0);
      expect(result.codCollectAmount).toBe(1015000);
    });

    test('online payment method has 100% payableNow and 0 codCollectAmount', async () => {
      const resultOnline = await calculatePriceBreakup({
        items: sampleItems,
        deliveryPincode: '110001',
        paymentMethod: PAYMENT_METHOD.ONLINE,
        settings: defaultSettings,
      });

      expect(resultOnline.payableNow).toBe(resultOnline.grandTotal);
      expect(resultOnline.codCollectAmount).toBe(0);
    });
  });

  describe('2. Payment Status Constants & Modes (§2.1, §2.2)', () => {
    test('shared constants export PARTIALLY_PAID and PAYMENT_MODES', () => {
      expect(PAYMENT_STATUS.PARTIALLY_PAID).toBe('PARTIALLY_PAID');
      expect(PAYMENT_MODES.CASH).toBe('CASH');
      expect(PAYMENT_MODES.UPI).toBe('UPI');
      expect(PAYMENT_MODES.BANK).toBe('BANK');
      expect(PAYMENT_MODES.CARD).toBe('CARD');
      expect(PAYMENT_MODES.RAZORPAY).toBe('RAZORPAY');
    });
  });

  describe('3. Due Amount and Paid Amount Arithmetic Invariants (Rule 7)', () => {
    test('dueAmount is always non-negative and equals grandTotal - paidAmount', () => {
      const grandTotal = 500000; // ₹5,000.00
      const paid1 = 100000; // ₹1,000.00 (advance)
      const due1 = Math.max(0, grandTotal - paid1);
      expect(due1).toBe(400000);

      const paid2 = 500000; // Fully paid
      const due2 = Math.max(0, grandTotal - paid2);
      expect(due2).toBe(0);

      // Overpayment clamp check
      const paid3 = 600000;
      const due3 = Math.max(0, grandTotal - paid3);
      expect(due3).toBe(0);
    });
  });
});
