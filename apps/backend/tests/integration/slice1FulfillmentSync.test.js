const crypto = require('crypto');
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const { env } = require('../../src/config/env');
const { startTestDb, stopTestDb, clearTestDb } = require('../helpers/testDb');
const Customer = require('../../src/modules/users/models/customer.model');
const Product = require('../../src/modules/catalog/models/product.model');
const Variant = require('../../src/modules/catalog/models/variant.model');
const Batch = require('../../src/modules/inventory/models/batch.model');
const Cart = require('../../src/modules/cart/models/cart.model');
const Order = require('../../src/modules/orders/models/order.model');
const Payment = require('../../src/modules/payments/models/payment.model');
const Shipment = require('../../src/modules/shipping/models/shipment.model');
const Settings = require('../../src/modules/settings/models/settings.model');
const Job = require('../../src/core/jobs/job.model');
const checkoutService = require('../../src/modules/checkout/checkout.service');
const paymentService = require('../../src/modules/payments/payment.service');
const shippingService = require('../../src/modules/shipping/shipping.service');
const {
  ORDER_STATUS,
  PAYMENT_METHOD,
  PAYMENT_STATUS,
  SHIPMENT_STATUS,
  SHIPMENT_PROVIDER,
  PRODUCT_STATUS,
  BATCH_STATUS,
  RESELLER_STATUS,
} = require('@younora/shared-constants');

function signRazorpayWebhook(eventObj) {
  const rawBody = JSON.stringify(eventObj);
  const signature = crypto
    .createHmac('sha256', env.RAZORPAY_WEBHOOK_SECRET)
    .update(rawBody)
    .digest('hex');
  return { rawBody, signature, event: eventObj };
}

describe('Slice 1: Fulfillment & Payment Sync Integration Tests', () => {
  let customerA;
  let customerB;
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
    settings.payments.codEnabled = true;
    settings.payments.codAdvanceRequired = false;
    settings.reselling.enabled = true;
    await settings.save();

    const passwordHash = await bcrypt.hash('Secret@123', 10);
    customerA = await Customer.create({
      name: 'Aarav Mehta',
      email: 'aarav@example.com',
      phone: '9876543211',
      passwordHash,
      resellerStatus: RESELLER_STATUS.APPROVED,
      resellerCode: 'YNR-AARAV',
      isVerified: true,
    });

    customerB = await Customer.create({
      name: 'Neha Kapoor',
      email: 'neha@example.com',
      phone: '9876543212',
      passwordHash,
      isVerified: true,
    });

    product = await Product.create({
      name: 'Handloom Silk Kurta',
      slug: 'handloom-silk-kurta',
      description: 'Handwoven luxury silk kurta.',
      colors: [
        {
          name: 'Ivory',
          hex: '#FFFFF0',
          images: [{ url: 'https://example.com/kurta.jpg', publicId: 'kurta-ivory-1' }],
        },
      ],
      status: PRODUCT_STATUS.ACTIVE,
      resellingEnabled: true,
      gstPercent: 12,
      hsnCode: '6205',
      category: new mongoose.Types.ObjectId(),
      audience: new mongoose.Types.ObjectId(),
    });

    variant = await Variant.create({
      product: product._id,
      sku: 'YNR-SLK-M',
      size: 'M',
      color: { name: 'Ivory', hex: '#FFFFF0' },
      mrp: 300000,
      sellingPrice: 200000,
      costPrice: 100000,
      stock: 20,
      isActive: true,
    });

    await Batch.create({
      batchNo: 'YNR-2611-SLK-001',
      product: product._id,
      receivedOn: new Date('2026-11-01'),
      status: BATCH_STATUS.ACTIVE,
      items: [
        {
          variant: variant._id,
          qtyReceived: 20,
          qtyAvailable: 20,
          qtyReserved: 0,
          qtySold: 0,
        },
      ],
    });
  });

  const baseShipping = {
    name: 'Aarav Mehta',
    phone: '9876543211',
    line1: '12 Park Street',
    city: 'Kolkata',
    state: 'West Bengal',
    stateCode: '19',
    pincode: '700016',
    country: 'IN',
  };

  describe('Premature Shipment Prevention & Webhook Cart Cleanup', () => {
    it('does not enqueue shipment on online placeOrder; enqueues and clears cart only on verifyPayment', async () => {
      await Cart.create({
        customer: customerA._id,
        items: [{ product: product._id, variant: variant._id, qty: 1 }],
        couponCode: 'FESTIVE10',
        shareToken: 'share-tok-1',
      });
      await Cart.create({
        customer: customerB._id,
        items: [{ product: product._id, variant: variant._id, qty: 1 }],
      });

      const placed = await checkoutService.placeOrder({
        customer: customerA,
        body: {
          items: [{ variantId: variant._id.toString(), qty: 1 }],
          shippingAddress: baseShipping,
          paymentMethod: PAYMENT_METHOD.ONLINE,
          idempotencyKey: 'idem-online-1',
        },
      });

      expect(placed.order.status).toBe(ORDER_STATUS.PENDING_PAYMENT);
      const jobsBefore = await Job.find({ type: 'CREATE_FORWARD_SHIPMENT' });
      expect(jobsBefore).toHaveLength(0);

      await paymentService.verifyPayment({
        customerId: customerA._id,
        orderNo: placed.order.orderNo,
        razorpayOrderId: placed.order.payment.razorpayOrderId,
        razorpayPaymentId: 'pay_test_verify_1',
        razorpaySignature: 'test_sig',
      });

      const jobsAfter = await Job.find({ type: 'CREATE_FORWARD_SHIPMENT' });
      expect(jobsAfter).toHaveLength(1);

      const cartA = await Cart.findOne({ customer: customerA._id });
      expect(cartA.items).toHaveLength(0);
      expect(cartA.couponCode).toBeNull();
      expect(cartA.shareToken).toBeNull();

      const cartB = await Cart.findOne({ customer: customerB._id });
      expect(cartB.items).toHaveLength(1);
    });

    it('enqueues shipment and clears cart on payment.captured webhook, and ignores duplicate/failed/unmatched webhooks', async () => {
      await Cart.create({
        customer: customerA._id,
        items: [{ product: product._id, variant: variant._id, qty: 1 }],
        couponCode: 'WELCOME',
        shareToken: 'share-tok-2',
      });

      const placed = await checkoutService.placeOrder({
        customer: customerA,
        body: {
          items: [{ variantId: variant._id.toString(), qty: 1 }],
          shippingAddress: baseShipping,
          paymentMethod: PAYMENT_METHOD.ONLINE,
          idempotencyKey: 'idem-webhook-1',
        },
      });

      // Unmatched payment webhook -> no cart clear
      await paymentService.handleWebhook(
        signRazorpayWebhook({
          id: 'evt_unmatched',
          event: 'payment.captured',
          payload: { payment: { entity: { id: 'pay_x', order_id: 'order_unknown' } } },
        })
      );
      expect((await Cart.findOne({ customer: customerA._id })).items).toHaveLength(1);

      // Failed payment webhook -> no shipment job, no cart clear
      await paymentService.handleWebhook(
        signRazorpayWebhook({
          id: 'evt_failed',
          event: 'payment.failed',
          payload: {
            payment: {
              entity: {
                id: 'pay_fail_1',
                order_id: placed.order.payment.razorpayOrderId,
                error_description: 'Insufficient funds',
              },
            },
          },
        })
      );
      expect(await Job.find({ type: 'CREATE_FORWARD_SHIPMENT' })).toHaveLength(0);
      expect((await Cart.findOne({ customer: customerA._id })).items).toHaveLength(1);

      // Captured payment webhook -> confirms order, enqueues 1 shipment job, clears cart
      await paymentService.handleWebhook(
        signRazorpayWebhook({
          id: 'evt_captured_1',
          event: 'payment.captured',
          payload: {
            payment: {
              entity: {
                id: 'pay_ok_1',
                order_id: placed.order.payment.razorpayOrderId,
                notes: { orderNo: placed.order.orderNo },
              },
            },
          },
        })
      );
      expect(await Job.find({ type: 'CREATE_FORWARD_SHIPMENT' })).toHaveLength(1);
      const cartA = await Cart.findOne({ customer: customerA._id });
      expect(cartA.items).toHaveLength(0);
      expect(cartA.couponCode).toBeNull();
      expect(cartA.shareToken).toBeNull();

      // Re-add item and fire duplicate webhook -> safe idempotency (no duplicate job, cart untouched)
      cartA.items.push({ product: product._id, variant: variant._id, qty: 1 });
      await cartA.save();

      const dupRes = await paymentService.handleWebhook(
        signRazorpayWebhook({
          id: 'evt_captured_1',
          event: 'payment.captured',
          payload: {
            payment: {
              entity: {
                id: 'pay_ok_1',
                order_id: placed.order.payment.razorpayOrderId,
              },
            },
          },
        })
      );
      expect(dupRes.duplicate).toBe(true);
      expect(await Job.find({ type: 'CREATE_FORWARD_SHIPMENT' })).toHaveLength(1);
      expect((await Cart.findOne({ customer: customerA._id })).items).toHaveLength(1);
    });

    it('enqueues shipment immediately for pure COD order', async () => {
      const placed = await checkoutService.placeOrder({
        customer: customerA,
        body: {
          items: [{ variantId: variant._id.toString(), qty: 1 }],
          shippingAddress: baseShipping,
          paymentMethod: PAYMENT_METHOD.COD,
          idempotencyKey: 'idem-pure-cod',
        },
      });

      expect(placed.order.status).toBe(ORDER_STATUS.CONFIRMED);
      expect(await Job.find({ type: 'CREATE_FORWARD_SHIPMENT' })).toHaveLength(1);
    });
  });

  describe('COD Delivery Payment Synchronization', () => {
    async function createDeliveredScenario({
      method = PAYMENT_METHOD.COD,
      paymentStatus = PAYMENT_STATUS.COD_PENDING,
      grandTotal = 215000,
      finalPrice = null,
      codCollectAmount = 215000,
      paidAmount = 0,
      dueAmount = 215000,
      isResellerOrder = false,
      awb = 'AWB-TEST-1',
    }) {
      const order = await Order.create({
        orderNo: `YNR-COD-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        customer: customerA._id,
        items: [
          {
            product: product._id,
            variant: variant._id,
            name: product.name,
            sku: variant.sku,
            size: 'M',
            color: { name: 'Ivory', hex: '#FFFFF0' },
            batchNo: 'YNR-2611-SLK-001',
            mrp: 300000,
            sellingPrice: 200000,
            baseSellingPrice: 200000,
            resalePrice: finalPrice ? 250000 : null,
            marginPerUnit: finalPrice ? 35000 : 0,
            qty: 1,
            taxableValue: 178571,
            gstAmount: 21429,
            lineTotal: 200000,
          },
        ],
        shippingAddress: baseShipping,
        billingAddress: baseShipping,
        pricing: {
          itemsTotal: 200000,
          taxableAmount: 178571,
          gstTotal: { cgst: 10715, sgst: 10714, igst: 0, total: 21429, isIntraState: true },
          shippingFee: 15000,
          grandTotal,
          finalPrice,
          codCollectAmount,
        },
        payment: { method, status: paymentStatus },
        paidAmount,
        dueAmount,
        status: ORDER_STATUS.OUT_FOR_DELIVERY,
        reselling: {
          isResellerOrder,
          reseller: isResellerOrder ? customerA._id : null,
          marginTotal: isResellerOrder ? 35000 : 0,
          marginStatus: isResellerOrder ? 'PENDING' : 'NONE',
        },
      });

      await Payment.create({
        order: order._id,
        orderNo: order.orderNo,
        method,
        provider: 'COD',
        amount: codCollectAmount,
        status: 'CREATED',
      });

      const shipment = await Shipment.create({
        order: order._id,
        orderNo: order.orderNo,
        provider: SHIPMENT_PROVIDER.BIGSHIP,
        awb,
        status: SHIPMENT_STATUS.OUT_FOR_DELIVERY,
      });

      return { order, shipment };
    }

    it('reconciles standard COD, COD-advance, reseller COD, and remains idempotent on duplicate delivery webhooks', async () => {
      // 1. Standard COD + duplicate webhook
      const std = await createDeliveredScenario({ awb: 'AWB-STD-1' });
      await shippingService.handleWebhook({
        data: { awb_number: 'AWB-STD-1', current_status: 'DELIVERED' },
      });
      await shippingService.handleWebhook({
        data: { awb_number: 'AWB-STD-1', current_status: 'DELIVERED' },
      });

      const stdOrder = await Order.findById(std.order._id);
      expect(stdOrder.payment.status).toBe(PAYMENT_STATUS.COD_COLLECTED);
      expect(stdOrder.paidAmount).toBe(215000);
      expect(stdOrder.dueAmount).toBe(0);
      expect(stdOrder.payments).toHaveLength(1);
      expect(stdOrder.payments[0].reference).toBe('COD-AWB-STD-1');

      // 2. COD 20% advance order (43000 paid online, 172000 collected on delivery)
      const adv = await createDeliveredScenario({
        paymentStatus: PAYMENT_STATUS.PARTIALLY_PAID,
        grandTotal: 215000,
        codCollectAmount: 172000,
        paidAmount: 43000,
        dueAmount: 172000,
        awb: 'AWB-ADV-1',
      });
      await shippingService.handleWebhook({
        data: { awb_number: 'AWB-ADV-1', current_status: 'DELIVERED' },
      });
      const advOrder = await Order.findById(adv.order._id);
      expect(advOrder.payment.status).toBe(PAYMENT_STATUS.COD_COLLECTED);
      expect(advOrder.paidAmount).toBe(215000);
      expect(advOrder.dueAmount).toBe(0);

      // 3. Reseller COD order with advance (43000 paid, 207000 collected on 250000 finalPrice)
      const res = await createDeliveredScenario({
        paymentStatus: PAYMENT_STATUS.PARTIALLY_PAID,
        grandTotal: 215000,
        finalPrice: 250000,
        codCollectAmount: 207000,
        paidAmount: 43000,
        dueAmount: 207000,
        isResellerOrder: true,
        awb: 'AWB-RES-1',
      });
      await shippingService.handleWebhook({
        data: { awb_number: 'AWB-RES-1', current_status: 'DELIVERED' },
      });
      const resOrder = await Order.findById(res.order._id);
      expect(resOrder.payment.status).toBe(PAYMENT_STATUS.COD_COLLECTED);
      expect(resOrder.paidAmount).toBe(250000);
      expect(resOrder.dueAmount).toBe(0);
    });

    it('does not mark COD_COLLECTED when cod_collected is false, and marks PARTIALLY_PAID on short collection', async () => {
      const unconfirmed = await createDeliveredScenario({ awb: 'AWB-UNCONF-1' });
      await shippingService.handleWebhook({
        data: { awb_number: 'AWB-UNCONF-1', current_status: 'DELIVERED', cod_collected: false },
      });
      const unconfOrder = await Order.findById(unconfirmed.order._id);
      expect(unconfOrder.status).toBe(ORDER_STATUS.DELIVERED);
      expect(unconfOrder.payment.status).toBe(PAYMENT_STATUS.COD_PENDING);
      expect(unconfOrder.paidAmount).toBe(0);
      expect(unconfOrder.dueAmount).toBe(215000);

      const shortCollected = await createDeliveredScenario({ awb: 'AWB-SHORT-1' });
      await shippingService.handleWebhook({
        data: {
          awb_number: 'AWB-SHORT-1',
          current_status: 'DELIVERED',
          cod_collected: true,
          cod_collected_amount: 1500, // ₹1,500 out of ₹2,150
        },
      });
      const shortOrder = await Order.findById(shortCollected.order._id);
      expect(shortOrder.payment.status).toBe(PAYMENT_STATUS.PARTIALLY_PAID);
      expect(shortOrder.paidAmount).toBe(150000);
      expect(shortOrder.dueAmount).toBe(65000);
    });
  });
});
