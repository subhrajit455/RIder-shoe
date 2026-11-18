const request = require('supertest');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');

const app = require('../../src/app');
const { env } = require('../../src/config/env');
const { startTestDb, stopTestDb, clearTestDb } = require('../helpers/testDb');
const AdminUser = require('../../src/modules/users/models/adminUser.model');
const Customer = require('../../src/modules/users/models/customer.model');
const Audience = require('../../src/modules/catalog/models/audience.model');
const Category = require('../../src/modules/catalog/models/category.model');
const Subcategory = require('../../src/modules/catalog/models/subcategory.model');
const Product = require('../../src/modules/catalog/models/product.model');
const Variant = require('../../src/modules/catalog/models/variant.model');
const Order = require('../../src/modules/orders/models/order.model');
const Review = require('../../src/modules/reviews/models/review.model');
const Settings = require('../../src/modules/settings/models/settings.model');
const {
  ROLES,
  TOKEN_AUDIENCE,
  PERMISSIONS,
  PRODUCT_STATUS,
  ORDER_STATUS,
  ORDER_ITEM_STATUS,
  PAYMENT_METHOD,
  PAYMENT_STATUS,
  FIT_FEEDBACK,
  REVIEW_STATUS,
  MODERATION_MODE,
} = require('@younora/shared-constants');

jest.setTimeout(60000);

describe('Phase B11 Slice 4-5: Product Reviews, Verified Purchase, Moderation & Dynamic Ratings', () => {
  let unauthorizedStaffToken;
  let reviewsManagerToken;
  let verifiedCustomer;
  let verifiedCustomerToken;
  let otherCustomer;
  let otherCustomerToken;
  let product;
  let variant;
  let deliveredOrder;

  function createTestOrder(overrides = {}) {
    const itemsTotal = overrides.pricing?.itemsTotal ?? 280000;
    const grandTotal = overrides.pricing?.grandTotal ?? overrides.pricing?.total ?? itemsTotal;
    const taxableAmount = overrides.pricing?.taxableAmount ?? Math.round(grandTotal / 1.12);
    const totalGst = grandTotal - taxableAmount;
    const halfGst = Math.round(totalGst / 2);

    const baseOrder = {
      orderNo: 'YNR-2611-00010',
      customer: verifiedCustomer._id,
      status: ORDER_STATUS.DELIVERED,
      payment: {
        method: PAYMENT_METHOD.ONLINE,
        status: PAYMENT_STATUS.PAID,
        paidAt: new Date(),
        razorpayOrderId: 'order_test_rzp',
        razorpayPaymentId: 'pay_test_rzp',
      },
      shippingAddress: {
        name: 'Ananya Roy',
        phone: '9876543210',
        line1: '45 Lake View',
        city: 'Kolkata',
        state: 'West Bengal',
        pincode: '700029',
        country: 'IN',
      },
      billingAddress: {
        name: 'Ananya Roy',
        phone: '9876543210',
        line1: '45 Lake View',
        city: 'Kolkata',
        state: 'West Bengal',
        pincode: '700029',
        country: 'IN',
      },
      pricing: {
        itemsTotal,
        discount: 0,
        couponCode: null,
        couponDiscount: 0,
        taxableAmount,
        gstTotal: {
          cgst: halfGst,
          sgst: totalGst - halfGst,
          igst: 0,
          total: totalGst,
          isIntraState: true,
        },
        shippingFee: 0,
        codFee: 0,
        roundOff: 0,
        grandTotal,
        ...overrides.pricing,
      },
      items: [
        {
          product: product._id,
          variant: variant._id,
          name: 'Banarasi Brocade Lehenga - Gold / M',
          sku: variant.sku,
          color: { name: 'Gold', hex: '#FFD700' },
          size: 'M',
          batchNo: 'YNR-2611-WMN-0010',
          mrp: 350000,
          baseSellingPrice: 280000,
          sellingPrice: 280000,
          qty: 1,
          lineTotal: grandTotal,
          taxableValue: taxableAmount,
          gstAmount: totalGst,
          itemStatus: ORDER_ITEM_STATUS.ACTIVE,
        },
      ],
      ...overrides,
    };

    return Order.create(baseOrder);
  }

  beforeAll(async () => {
    await startTestDb();
  });

  afterAll(async () => {
    await stopTestDb();
  });

  beforeEach(async () => {
    await clearTestDb();

    // Reset settings with AUTO moderation mode
    await Settings.updateOne(
      {},
      {
        'reviews.moderationMode': MODERATION_MODE.AUTO,
        'reviews.bannedWords': ['scam', 'fraud', 'fake', 'cheat', 'horrible'],
      },
      { upsert: true }
    );

    const passwordHash = await bcrypt.hash('Admin@123', 10);

    // 1. Staff without reviews.manage
    const unauthorizedStaff = await AdminUser.create({
      name: 'Auditor',
      email: 'auditor@younora.com',
      passwordHash,
      role: ROLES.STAFF,
      permissions: [PERMISSIONS.ORDERS_READ],
      isActive: true,
    });
    unauthorizedStaffToken = jwt.sign(
      { sub: unauthorizedStaff._id.toString(), role: unauthorizedStaff.role },
      env.JWT_ACCESS_SECRET,
      { expiresIn: '1h', audience: TOKEN_AUDIENCE.ADMIN }
    );

    // 3. Staff with reviews.manage
    const reviewsManager = await AdminUser.create({
      name: 'Reviews Moderator',
      email: 'reviews.mod@younora.com',
      passwordHash,
      role: ROLES.STAFF,
      permissions: [PERMISSIONS.REVIEWS_MANAGE],
      isActive: true,
    });
    reviewsManagerToken = jwt.sign(
      { sub: reviewsManager._id.toString(), role: reviewsManager.role },
      env.JWT_ACCESS_SECRET,
      { expiresIn: '1h', audience: TOKEN_AUDIENCE.ADMIN }
    );

    // 4. Customers
    verifiedCustomer = await Customer.create({
      name: 'Ananya Roy',
      email: 'ananya@example.com',
      phone: '9876543210',
      passwordHash,
      isVerified: true,
    });
    verifiedCustomerToken = jwt.sign(
      { sub: verifiedCustomer._id.toString(), email: verifiedCustomer.email },
      env.JWT_ACCESS_SECRET,
      { expiresIn: '1h', audience: TOKEN_AUDIENCE.CUSTOMER }
    );

    otherCustomer = await Customer.create({
      name: 'Vikram Mehta',
      email: 'vikram@example.com',
      phone: '9123456789',
      passwordHash,
      isVerified: true,
    });
    otherCustomerToken = jwt.sign(
      { sub: otherCustomer._id.toString(), email: otherCustomer.email },
      env.JWT_ACCESS_SECRET,
      { expiresIn: '1h', audience: TOKEN_AUDIENCE.CUSTOMER }
    );

    // 5. Catalog
    const audience = await Audience.create({ name: 'Women', slug: 'women' });
    const category = await Category.create({
      name: 'Designer Wear',
      slug: 'designer-wear',
      audience: audience._id,
    });
    const subcategory = await Subcategory.create({
      name: 'Lehengas',
      slug: 'lehengas',
      category: category._id,
    });

    product = await Product.create({
      name: 'Banarasi Brocade Lehenga',
      slug: 'banarasi-brocade-lehenga',
      skuPrefix: 'BBL',
      audience: audience._id,
      category: category._id,
      subcategory: subcategory._id,
      description: 'Handwoven golden zari Banarasi brocade lehenga set.',
      status: PRODUCT_STATUS.ACTIVE,
      colors: [
        {
          name: 'Gold',
          hex: '#FFD700',
          images: [{ url: 'https://example.com/gold.jpg', publicId: 'gold_1' }],
        },
      ],
      rating: { avg: 0, count: 0, breakdown: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 } },
    });

    variant = await Variant.create({
      product: product._id,
      sku: 'BBL-GOLD-M',
      color: { name: 'Gold', hex: '#FFD700' },
      size: 'M',
      costPrice: 150000,
      mrp: 350000,
      sellingPrice: 280000,
      stock: 10,
      isActive: true,
    });

    // 6. Delivered order for verified customer
    deliveredOrder = await createTestOrder({
      orderNo: 'YNR-2611-00010',
      customer: verifiedCustomer._id,
      status: ORDER_STATUS.DELIVERED,
    });
  });

  describe('Verified Purchase Gate (§8.6)', () => {
    it('blocks a customer who has not purchased the product from reviewing', async () => {
      const res = await request(app)
        .post('/api/v1/reviews')
        .set('Authorization', `Bearer ${otherCustomerToken}`)
        .send({
          productId: product._id.toString(),
          orderId: deliveredOrder._id.toString(), // Belongs to verifiedCustomer, not otherCustomer
          rating: 5,
          comment: 'Looks amazing!',
        });

      expect(res.status).toBe(403);
      expect(res.body.message).toMatch(/only review products from your own orders/i);
    });

    it('blocks a review if the order status is not yet DELIVERED or COMPLETED', async () => {
      const pendingOrder = await createTestOrder({
        orderNo: 'YNR-2611-00011',
        customer: verifiedCustomer._id,
        status: ORDER_STATUS.SHIPPED, // Not delivered yet
      });

      const res = await request(app)
        .post('/api/v1/reviews')
        .set('Authorization', `Bearer ${verifiedCustomerToken}`)
        .send({
          productId: product._id.toString(),
          orderId: pendingOrder._id.toString(),
          rating: 5,
          comment: 'Can not wait to wear it!',
        });

      expect(res.status).toBe(400);
      expect(res.body.message).toMatch(/once the order has been delivered/i);
    });

    it('allows a verified purchaser to create a review successfully', async () => {
      const res = await request(app)
        .post('/api/v1/reviews')
        .set('Authorization', `Bearer ${verifiedCustomerToken}`)
        .send({
          productId: product._id.toString(),
          orderId: deliveredOrder._id.toString(),
          rating: 5,
          title: 'Exquisite Craftsmanhip',
          comment: 'The gold zari weave is breathtaking and the fit is true to size!',
          fitFeedback: FIT_FEEDBACK.TRUE_TO_SIZE,
        });

      expect(res.status).toBe(201);
      expect(res.body.data.isVerifiedPurchase).toBe(true);
      expect(res.body.data.status).toBe(REVIEW_STATUS.VISIBLE);
      expect(res.body.data.rating).toBe(5);

      // Verify product rating aggregates were updated
      const updatedProduct = await Product.findById(product._id);
      expect(updatedProduct.rating.avg).toBe(5);
      expect(updatedProduct.rating.count).toBe(1);
      expect(updatedProduct.rating.breakdown[5]).toBe(1);
    });

    it('blocks duplicate reviews for the same product on the same order (Rule 8.6)', async () => {
      // First review
      await request(app)
        .post('/api/v1/reviews')
        .set('Authorization', `Bearer ${verifiedCustomerToken}`)
        .send({
          productId: product._id.toString(),
          orderId: deliveredOrder._id.toString(),
          rating: 5,
          comment: 'First great review',
        });

      // Second review attempt
      const res = await request(app)
        .post('/api/v1/reviews')
        .set('Authorization', `Bearer ${verifiedCustomerToken}`)
        .send({
          productId: product._id.toString(),
          orderId: deliveredOrder._id.toString(),
          rating: 4,
          comment: 'Second review attempt',
        });

      expect(res.status).toBe(409);
      expect(res.body.message).toMatch(/already submitted a review for this product/i);
    });
  });

  describe('Banned Words Detection & Auto-Hold (§8.6)', () => {
    it('automatically holds review to PENDING if banned words are detected in title or comment', async () => {
      const res = await request(app)
        .post('/api/v1/reviews')
        .set('Authorization', `Bearer ${verifiedCustomerToken}`)
        .send({
          productId: product._id.toString(),
          orderId: deliveredOrder._id.toString(),
          rating: 1,
          title: 'Total scam product',
          comment: 'This is fake and horrible quality fabric!',
        });

      expect(res.status).toBe(201);
      expect(res.body.data.status).toBe(REVIEW_STATUS.PENDING);
      expect(res.body.data.bannedWordsDetected).toContain('scam');
      expect(res.body.data.bannedWordsDetected).toContain('fake');
      expect(res.body.data.bannedWordsDetected).toContain('horrible');

      // Product ratings must NOT count PENDING reviews
      const updatedProduct = await Product.findById(product._id);
      expect(updatedProduct.rating.count).toBe(0);
      expect(updatedProduct.rating.avg).toBe(0);
    });

    it('holds reviews to PENDING when settings.reviews.moderationMode is HOLD', async () => {
      await Settings.updateOne({}, { 'reviews.moderationMode': MODERATION_MODE.HOLD });

      const res = await request(app)
        .post('/api/v1/reviews')
        .set('Authorization', `Bearer ${verifiedCustomerToken}`)
        .send({
          productId: product._id.toString(),
          orderId: deliveredOrder._id.toString(),
          rating: 5,
          title: 'Perfect fit',
          comment: 'Really loved this luxury suit!',
        });

      expect(res.status).toBe(201);
      expect(res.body.data.status).toBe(REVIEW_STATUS.PENDING);

      // Product ratings still 0
      const updatedProduct = await Product.findById(product._id);
      expect(updatedProduct.rating.count).toBe(0);
    });
  });

  describe('Dynamic Rating Recalculation & Storefront API (§8.6, §11)', () => {
    beforeEach(async () => {
      // Create a second delivered order for otherCustomer
      const order2 = await createTestOrder({
        orderNo: 'YNR-2611-00012',
        customer: otherCustomer._id,
        status: ORDER_STATUS.DELIVERED,
      });

      // Review 1: 5 stars (verifiedCustomer)
      await Review.create({
        customer: verifiedCustomer._id,
        product: product._id,
        order: deliveredOrder._id,
        rating: 5,
        title: 'Outstanding quality',
        comment: 'Worth every rupee!',
        status: REVIEW_STATUS.VISIBLE,
        fitFeedback: FIT_FEEDBACK.TRUE_TO_SIZE,
      });

      // Review 2: 3 stars (otherCustomer)
      await Review.create({
        customer: otherCustomer._id,
        product: product._id,
        order: order2._id,
        rating: 3,
        title: 'Average stitch',
        comment: 'Stitching could be better for this price point.',
        status: REVIEW_STATUS.VISIBLE,
        fitFeedback: FIT_FEEDBACK.RUNS_SMALL,
      });

      // Trigger recalculation
      const reviewService = require('../../src/modules/reviews/review.service');
      await reviewService.recalculateProductRatings(product._id);
    });

    it('computes correct average rating, count, breakdown and fit percentages', async () => {
      const updatedProduct = await Product.findById(product._id);
      expect(updatedProduct.rating.count).toBe(2);
      expect(updatedProduct.rating.avg).toBe(4.0); // (5 + 3) / 2 = 4.0
      expect(updatedProduct.rating.breakdown[5]).toBe(1);
      expect(updatedProduct.rating.breakdown[3]).toBe(1);
      expect(updatedProduct.rating.breakdown[1]).toBe(0);

      // Public Storefront reviews endpoint
      const res = await request(app).get(`/api/v1/store/products/${product.slug}/reviews`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.product.rating.avg).toBe(4.0);
      expect(res.body.data.reviews.length).toBe(2);
      expect(res.body.data.fitSummary.runsSmallPercent).toBe(50);
      expect(res.body.data.fitSummary.trueToSizePercent).toBe(50);

      // Verify customer names are sanitized/masked for privacy
      expect(res.body.data.reviews[0].reviewerName).not.toBe('ananya@example.com');
      expect(res.body.data.reviews[0].reviewerName).toMatch(/Ananya|Vikram/);
    });
  });

  describe('Customer Review Upvotes & Reports', () => {
    let review;

    beforeEach(async () => {
      review = await Review.create({
        customer: verifiedCustomer._id,
        product: product._id,
        order: deliveredOrder._id,
        rating: 5,
        comment: 'Super fast delivery and elegant packaging.',
        status: REVIEW_STATUS.VISIBLE,
      });
    });

    it('allows a customer to upvote a review as helpful', async () => {
      const res = await request(app)
        .post(`/api/v1/reviews/${review._id}/helpful`)
        .set('Authorization', `Bearer ${otherCustomerToken}`);

      expect(res.status).toBe(200);
      expect(res.body.data.helpfulCount).toBe(1);

      // Second call from same customer is idempotent
      const res2 = await request(app)
        .post(`/api/v1/reviews/${review._id}/helpful`)
        .set('Authorization', `Bearer ${otherCustomerToken}`);

      expect(res2.status).toBe(200);
      expect(res2.body.data.helpfulCount).toBe(1);
    });

    it('allows a customer to report a review', async () => {
      const res = await request(app)
        .post(`/api/v1/reviews/${review._id}/report`)
        .set('Authorization', `Bearer ${otherCustomerToken}`);

      expect(res.status).toBe(200);
      expect(res.body.data.reportedCount).toBe(1);
    });
  });

  describe('Admin Reviews Moderation CRM (§16.7)', () => {
    let review;

    beforeEach(async () => {
      review = await Review.create({
        customer: verifiedCustomer._id,
        product: product._id,
        order: deliveredOrder._id,
        rating: 5,
        comment: 'Luxury at its finest.',
        status: REVIEW_STATUS.VISIBLE,
      });
      const reviewService = require('../../src/modules/reviews/review.service');
      await reviewService.recalculateProductRatings(product._id);
    });

    it('blocks staff without reviews.manage permission', async () => {
      const res = await request(app)
        .get('/api/v1/admin/reviews')
        .set('Authorization', `Bearer ${unauthorizedStaffToken}`);

      expect(res.status).toBe(403);
    });

    it('allows moderator to list and filter reviews', async () => {
      const res = await request(app)
        .get('/api/v1/admin/reviews')
        .set('Authorization', `Bearer ${reviewsManagerToken}`)
        .query({ status: REVIEW_STATUS.VISIBLE });

      expect(res.status).toBe(200);
      expect(res.body.data.length).toBeGreaterThan(0);
      expect(res.body.data[0].customer.name).toBe('Ananya Roy');
    });

    it('hides a review and automatically recalculates product rating aggregates', async () => {
      const res = await request(app)
        .patch(`/api/v1/admin/reviews/${review._id}/status`)
        .set('Authorization', `Bearer ${reviewsManagerToken}`)
        .send({
          status: REVIEW_STATUS.HIDDEN,
          hiddenReason: 'Customer requested takedown',
        });

      expect(res.status).toBe(200);
      expect(res.body.data.status).toBe(REVIEW_STATUS.HIDDEN);

      // Product aggregates must drop to 0
      const updatedProduct = await Product.findById(product._id);
      expect(updatedProduct.rating.count).toBe(0);
      expect(updatedProduct.rating.avg).toBe(0);
    });

    it('allows admin to reply to a review', async () => {
      const res = await request(app)
        .post(`/api/v1/admin/reviews/${review._id}/reply`)
        .set('Authorization', `Bearer ${reviewsManagerToken}`)
        .send({
          text: 'Thank you for choosing Younora Luxury! We are delighted to serve you.',
        });

      expect(res.status).toBe(200);
      expect(res.body.data.adminReply.text).toMatch(/delighted to serve you/i);
      expect(res.body.data.adminReply.by.name).toBe('Reviews Moderator');
    });

    it('allows admin to delete a review and recalculates aggregates', async () => {
      const res = await request(app)
        .delete(`/api/v1/admin/reviews/${review._id}`)
        .set('Authorization', `Bearer ${reviewsManagerToken}`);

      expect(res.status).toBe(200);

      const check = await Review.findById(review._id);
      expect(check).toBeNull();

      const updatedProduct = await Product.findById(product._id);
      expect(updatedProduct.rating.count).toBe(0);
    });

    it('allows bulk status update across multiple reviews', async () => {
      const review2 = await Review.create({
        customer: otherCustomer._id,
        product: product._id,
        order: deliveredOrder._id,
        rating: 4,
        comment: 'Nice fabric.',
        status: REVIEW_STATUS.PENDING,
      });

      const res = await request(app)
        .post('/api/v1/admin/reviews/bulk-status')
        .set('Authorization', `Bearer ${reviewsManagerToken}`)
        .send({
          reviewIds: [review._id.toString(), review2._id.toString()],
          status: REVIEW_STATUS.VISIBLE,
        });

      expect(res.status).toBe(200);
      expect(res.body.data.updatedCount).toBe(2);

      const updatedProduct = await Product.findById(product._id);
      expect(updatedProduct.rating.count).toBe(2);
      expect(updatedProduct.rating.avg).toBe(4.5); // (5 + 4) / 2 = 4.5
    });
  });
});
