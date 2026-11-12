const mongoose = require('mongoose');
const { redactSensitiveData } = require('../../src/core/utils/redact');
const { EVENT_NAMES, PAYOUT_STATUS } = require('@younora/shared-constants');

// Import models
const Customer = require('../../src/modules/users/models/customer.model');
const Settings = require('../../src/modules/settings/models/settings.model');
const Product = require('../../src/modules/catalog/models/product.model');
const Order = require('../../src/modules/orders/models/order.model');

describe('Phase R1: Data Model, Settings, Permissions & Feature Flag', () => {
  describe('1. Settings Schema Defaults (Feature Flag & Reselling Retrofit Keys)', () => {
    it('initializes reselling.enabled to false by default (safe retrofit flag)', () => {
      const settings = new Settings();
      expect(settings.reselling.enabled).toBe(false);
    });

    it('initializes reselling.invoiceMode to FINAL_PRICE by default', () => {
      const settings = new Settings();
      expect(settings.reselling.invoiceMode).toBe('FINAL_PRICE');
    });

    it('initializes reselling.holdDays to 10 by default', () => {
      const settings = new Settings();
      expect(settings.reselling.holdDays).toBe(10);
    });

    it('initializes reselling.minPayout to 50000 paise (₹500) by default', () => {
      const settings = new Settings();
      expect(settings.reselling.minPayout).toBe(50000);
    });

    it('initializes reselling.senderNameEnabled to false and dailyOrderCap to 30', () => {
      const settings = new Settings();
      expect(settings.reselling.senderNameEnabled).toBe(false);
      expect(settings.reselling.dailyOrderCap).toBe(30);
    });

    it('initializes payments.prepaidDiscount with safe defaults', () => {
      const settings = new Settings();
      expect(settings.payments.prepaidDiscount.enabled).toBe(false);
      expect(settings.payments.prepaidDiscount.percent).toBe(0);
      expect(settings.payments.prepaidDiscount.maxPaise).toBeNull();
    });
  });

  describe('2. Customer Model Additive Fields', () => {
    it('sets senderName to null and kyc.status to NOT_SUBMITTED by default', () => {
      const customer = new Customer({
        name: 'Aarav Mehta',
        email: 'aarav@example.com',
        phone: '9876543210',
      });

      expect(customer.senderName).toBeNull();
      expect(customer.kyc.status).toBe('NOT_SUBMITTED');
      expect(customer.kyc.panNumber).toBeNull();
      expect(customer.resellerStats.totalOrders).toBe(0);
      expect(customer.resellerStats.deliveredOrders).toBe(0);
      expect(customer.resellerStats.lifetimeMarginPaise).toBe(0);
    });

    it('validates kyc status enum values', () => {
      const customer = new Customer({
        name: 'Pooja Sharma',
        kyc: { status: 'INVALID_STATUS' },
      });
      const err = customer.validateSync();
      expect(err.errors['kyc.status']).toBeDefined();
    });
  });

  describe('3. Product Model Reselling Enabled Default', () => {
    it('sets resellingEnabled to true by default', () => {
      const product = new Product({
        name: 'Chanderi Saree',
        slug: 'chanderi-saree',
        sku: 'YN-CD-001',
        category: new mongoose.Types.ObjectId(),
        brand: 'Younora Heritage',
        baseSellingPrice: 1200000,
        mrp: 1500000,
      });

      expect(product.resellingEnabled).toBe(true);
    });
  });

  describe('4. Order Model Additive Pricing & Reselling Fields', () => {
    it('supports prepaidDiscount, finalPrice, payableNow, and codCollectAmount in pricing', () => {
      const order = new Order({
        orderNo: 'YNR-2611-00001',
        items: [
          {
            product: new mongoose.Types.ObjectId(),
            variant: new mongoose.Types.ObjectId(),
            name: 'Banarasi Silk Saree',
            sku: 'YN-BN-001-RED-S',
            batchNo: 'B-2611-001',
            mrp: 2000000,
            baseSellingPrice: 1800000,
            sellingPrice: 1800000,
            resalePrice: 2200000,
            qty: 1,
            taxableValue: 1607143,
            gstAmount: 192857,
            lineTotal: 1800000,
          },
        ],
        shippingAddress: {
          name: 'Customer Name',
          phone: '9876543210',
          line1: '123 Fashion Street',
          city: 'New Delhi',
          state: 'Delhi',
          pincode: '110001',
        },
        billingAddress: {
          name: 'Customer Name',
          phone: '9876543210',
          line1: '123 Fashion Street',
          city: 'New Delhi',
          state: 'Delhi',
          pincode: '110001',
        },
        pricing: {
          itemsTotal: 1800000,
          taxableAmount: 1607143,
          grandTotal: 1800000,
          prepaidDiscount: 50000,
          finalPrice: 2200000,
          payableNow: 1750000,
          codCollectAmount: 2200000,
        },
        payment: {
          method: 'ONLINE',
        },
      });

      expect(order.pricing.prepaidDiscount).toBe(50000);
      expect(order.pricing.finalPrice).toBe(2200000);
      expect(order.pricing.payableNow).toBe(1750000);
      expect(order.pricing.codCollectAmount).toBe(2200000);
      expect(order.items[0].resalePrice).toBe(2200000);
      expect(order.reselling.marginStatus).toBe('NONE');
    });
  });

  describe('5. Audit Redaction of Sensitive KYC and Payout Keys', () => {
    it('redacts pan, panNumber, accountNumber, and payoutDetails', () => {
      const raw = {
        name: 'Test Reseller',
        pan: 'ABCDE1234F',
        panNumber: 'ABCDE1234F',
        accountNumber: '123456789012',
        payoutDetails: {
          accountNumber: '123456789012',
          ifsc: 'HDFC0001234',
        },
        unrelated: 'safe-data',
      };

      const redacted = redactSensitiveData(raw);
      expect(redacted.pan).toBe('[REDACTED]');
      expect(redacted.panNumber).toBe('[REDACTED]');
      expect(redacted.accountNumber).toBe('[REDACTED]');
      expect(redacted.payoutDetails).toBe('[REDACTED]');
      expect(redacted.unrelated).toBe('safe-data');
    });
  });

  describe('6. Shared Constants Event Names & Payout Status', () => {
    it('exposes all reselling lifecycle events', () => {
      expect(EVENT_NAMES.RESELLER_ACTIVATED).toBe('reseller.activated');
      expect(EVENT_NAMES.RESELLER_MARGIN_PENDING).toBe('reseller.margin.pending');
      expect(EVENT_NAMES.RESELLER_MARGIN_REVERSED).toBe('reseller.margin.reversed');
      expect(EVENT_NAMES.PAYOUT_APPROVED).toBe('payout.approved');
      expect(EVENT_NAMES.PAYOUT_REJECTED).toBe('payout.rejected');
      expect(EVENT_NAMES.RESELLER_KYC_VERIFIED).toBe('reseller.kyc.verified');
      expect(EVENT_NAMES.RESELLER_KYC_REJECTED).toBe('reseller.kyc.rejected');
    });

    it('exposes PAYOUT_STATUS.APPROVED', () => {
      expect(PAYOUT_STATUS.APPROVED).toBe('APPROVED');
    });
  });
});

