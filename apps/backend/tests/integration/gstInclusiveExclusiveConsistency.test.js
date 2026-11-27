const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const { startTestDb, stopTestDb, clearTestDb } = require('../helpers/testDb');
const Customer = require('../../src/modules/users/models/customer.model');
const Product = require('../../src/modules/catalog/models/product.model');
const Variant = require('../../src/modules/catalog/models/variant.model');
const Batch = require('../../src/modules/inventory/models/batch.model');
const Cart = require('../../src/modules/cart/models/cart.model');
const Invoice = require('../../src/modules/orders/models/invoice.model');
const Settings = require('../../src/modules/settings/models/settings.model');
const cartService = require('../../src/modules/cart/cart.service');
const checkoutService = require('../../src/modules/checkout/checkout.service');
const paymentService = require('../../src/modules/payments/payment.service');
const {
  PRODUCT_STATUS,
  BATCH_STATUS,
  PAYMENT_METHOD,
  INVOICE_TYPE,
} = require('@younora/shared-constants');

describe('GST Inclusive vs Exclusive Consistency Across Cart, Checkout, Razorpay & Invoice', () => {
  let customer;
  let product;
  let variant;

  beforeAll(async () => {
    await startTestDb();
  });

  afterAll(async () => {
    await stopTestDb();
  });

  beforeEach(async () => {
    await clearTestDb();
    const settings = await Settings.getSettings();
    settings.shipping.freeShippingAbove = 500000; // ₹5,000
    settings.shipping.flatFee = 25000; // ₹250
    await settings.save();

    const passwordHash = await bcrypt.hash('Secret@123', 10);
    customer = await Customer.create({
      name: 'Sakirul Islam',
      email: 'sakirul@example.com',
      phone: '9876543210',
      passwordHash,
      isVerified: true,
    });

    product = await Product.create({
      name: 'Bridal Lehenga',
      slug: 'bridal-lehenga',
      description: 'Handcrafted silk bridal lehenga.',
      colors: [
        {
          name: 'Crimson',
          hex: '#990000',
          images: [{ url: 'https://example.com/lehenga.jpg', publicId: 'leh-1' }],
        },
      ],
      status: PRODUCT_STATUS.ACTIVE,
      gstPercent: 12,
      hsnCode: '6204',
      category: new mongoose.Types.ObjectId(),
      audience: new mongoose.Types.ObjectId(),
    });

    variant = await Variant.create({
      product: product._id,
      sku: 'YNR-LEH-01',
      size: 'M',
      color: { name: 'Crimson', hex: '#990000' },
      mrp: 7999900,
      sellingPrice: 6999900, // ₹69,999.00
      costPrice: 4000000,
      stock: 10,
      isActive: true,
    });

    await Batch.create({
      batchNo: 'YNR-2611-LEH-001',
      product: product._id,
      receivedOn: new Date('2026-11-01'),
      status: BATCH_STATUS.ACTIVE,
      items: [
        {
          variant: variant._id,
          qtyReceived: 10,
          qtyAvailable: 10,
          qtyReserved: 0,
          qtySold: 0,
        },
      ],
    });

    await Cart.create({
      customer: customer._id,
      items: [{ product: product._id, variant: variant._id, qty: 1 }],
    });
  });

  const shippingAddress = {
    name: 'Sakirul Islam',
    phone: '9876543210',
    line1: '12 Park Street',
    city: 'Kolkata',
    state: 'West Bengal',
    stateCode: '19',
    pincode: '700016',
    country: 'IN',
  };

  it('reconciles GST-inclusive pricing (₹69,999 @ 12% -> GST ₹7,499.89, Total ₹69,999) across Cart, Checkout, Razorpay & Invoice', async () => {
    const settings = await Settings.getSettings();
    settings.tax.pricesInclusiveOfTax = true;
    await settings.save();

    const cartData = await cartService.getCartDetails({ customerId: customer._id });
    expect(cartData.pricing.pricesInclusiveOfTax).toBe(true);
    expect(cartData.pricing.itemsTotal).toBe(6999900);
    expect(cartData.pricing.taxableAmount).toBe(6249911);
    expect(cartData.pricing.gstTotal.total).toBe(749989); // ₹7,499.89
    expect(cartData.pricing.shippingFee).toBe(0);
    expect(cartData.pricing.grandTotal).toBe(6999900); // ₹69,999.00 (no double-add)

    const previewRes = await checkoutService.previewCheckout({
      customer,
      body: {
        items: [{ variantId: variant._id.toString(), qty: 1 }],
        shippingAddress,
        paymentMethod: PAYMENT_METHOD.ONLINE,
      },
    });
    expect(previewRes.pricing.grandTotal).toBe(6999900);
    expect(previewRes.pricing.gstTotal.total).toBe(749989);
    expect(previewRes.pricing.payableNow).toBe(6999900);

    const placed = await checkoutService.placeOrder({
      customer,
      body: {
        items: [{ variantId: variant._id.toString(), qty: 1 }],
        shippingAddress,
        paymentMethod: PAYMENT_METHOD.ONLINE,
        idempotencyKey: 'idem-gst-incl-1',
      },
    });
    expect(placed.payment.amount).toBe(6999900);
    expect(placed.order.pricing.grandTotal).toBe(6999900);

    await paymentService.verifyPayment({
      customerId: customer._id,
      orderNo: placed.order.orderNo,
      razorpayOrderId: placed.order.payment.razorpayOrderId,
      razorpayPaymentId: 'pay_incl_1',
      razorpaySignature: 'sig_incl_1',
    });

    const invoice = await Invoice.findOne({ order: placed.order._id, type: INVOICE_TYPE.INTERNAL });
    expect(invoice.totals.taxableAmount).toBe(6249911);
    expect(invoice.totals.totalGst).toBe(749989);
    expect(invoice.totals.grandTotal).toBe(6999900);
  });

  it('reconciles GST-exclusive pricing (₹69,999 @ 12% -> GST +₹8,399.88, Total ₹78,398.88) across Cart, Checkout, Razorpay & Invoice', async () => {
    const settings = await Settings.getSettings();
    settings.tax.pricesInclusiveOfTax = false;
    await settings.save();

    const cartData = await cartService.getCartDetails({ customerId: customer._id });
    expect(cartData.pricing.pricesInclusiveOfTax).toBe(false);
    expect(cartData.pricing.itemsTotal).toBe(6999900);
    expect(cartData.pricing.taxableAmount).toBe(6999900);
    expect(cartData.pricing.gstTotal.total).toBe(839988); // ₹8,399.88
    expect(cartData.pricing.grandTotal).toBe(7839888); // ₹78,398.88

    const previewRes = await checkoutService.previewCheckout({
      customer,
      body: {
        items: [{ variantId: variant._id.toString(), qty: 1 }],
        shippingAddress,
        paymentMethod: PAYMENT_METHOD.ONLINE,
      },
    });
    expect(previewRes.pricing.grandTotal).toBe(7839888);
    expect(previewRes.pricing.gstTotal.total).toBe(839988);
    expect(previewRes.pricing.payableNow).toBe(7839888);

    const placed = await checkoutService.placeOrder({
      customer,
      body: {
        items: [{ variantId: variant._id.toString(), qty: 1 }],
        shippingAddress,
        paymentMethod: PAYMENT_METHOD.ONLINE,
        idempotencyKey: 'idem-gst-excl-1',
      },
    });
    expect(placed.payment.amount).toBe(7839888);
    expect(placed.order.pricing.grandTotal).toBe(7839888);

    await paymentService.verifyPayment({
      customerId: customer._id,
      orderNo: placed.order.orderNo,
      razorpayOrderId: placed.order.payment.razorpayOrderId,
      razorpayPaymentId: 'pay_excl_1',
      razorpaySignature: 'sig_excl_1',
    });

    const invoice = await Invoice.findOne({ order: placed.order._id, type: INVOICE_TYPE.INTERNAL });
    expect(invoice.totals.taxableAmount).toBe(6999900);
    expect(invoice.totals.totalGst).toBe(839988);
    expect(invoice.totals.grandTotal).toBe(7839888);
  });
});
