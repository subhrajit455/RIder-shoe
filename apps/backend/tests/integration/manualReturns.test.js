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
const Batch = require('../../src/modules/inventory/models/batch.model');
const StockMovement = require('../../src/modules/inventory/models/stockMovement.model');
const Order = require('../../src/modules/orders/models/order.model');
const Payment = require('../../src/modules/payments/models/payment.model');
const WalletTransaction = require('../../src/modules/reselling/models/walletTransaction.model');
const AuditLog = require('../../src/modules/audit/models/auditLog.model');
const resellerService = require('../../src/modules/reselling/reseller.service');
const {
  ROLES,
  TOKEN_AUDIENCE,
  PERMISSIONS,
  PRODUCT_STATUS,
  BATCH_STATUS,
  ORDER_STATUS,
  ORDER_ITEM_STATUS,
  PAYMENT_METHOD,
  PAYMENT_STATUS,
  CONDITION,
  RETURN_REFUND_MODE,
  RETURN_REASONS,
  STOCK_MOVEMENT_TYPE,
  STOCK_MOVEMENT_REF_TYPE,
  WALLET_TRANSACTION_TYPE,
  WALLET_TRANSACTION_STATUS,
  RESELLER_STATUS,
} = require('@younora/shared-constants');

jest.setTimeout(60000);

describe('Phase B11 Slice 1-3: Manual Returns Register & Inventory / Wallet Reversals', () => {
  let superAdminToken;
  let unauthorizedStaffToken;
  let staffWithPermissionToken;
  let customer;
  let reseller;
  let product;
  let variant1;
  let variant2;
  let batch1;
  let batch2;

  function createTestOrder(overrides = {}) {
    const { pricing: pricingOverrides, ...otherOverrides } = overrides;
    const itemsTotal = pricingOverrides?.itemsTotal ?? 100000;
    const grandTotal = pricingOverrides?.grandTotal ?? pricingOverrides?.total ?? itemsTotal;
    const taxableAmount = pricingOverrides?.taxableAmount ?? Math.round(grandTotal / 1.12);
    const totalGst = grandTotal - taxableAmount;
    const halfGst = Math.round(totalGst / 2);

    const baseOrder = {
      orderNo: 'YNR-2611-00001',
      customer: customer._id,
      status: ORDER_STATUS.DELIVERED,
      payment: {
        method: PAYMENT_METHOD.ONLINE,
        status: PAYMENT_STATUS.PAID,
        paidAt: new Date(),
        razorpayOrderId: 'order_mock_test_123',
        razorpayPaymentId: 'pay_mock_test_123',
      },
      shippingAddress: {
        name: 'Priya Sharma',
        phone: '9876543210',
        line1: '123 Fashion Street',
        city: 'Jaipur',
        state: 'Rajasthan',
        pincode: '302001',
        country: 'IN',
      },
      billingAddress: {
        name: 'Priya Sharma',
        phone: '9876543210',
        line1: '123 Fashion Street',
        city: 'Jaipur',
        state: 'Rajasthan',
        pincode: '302001',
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
        ...pricingOverrides,
      },
      items: [
        {
          product: product._id,
          variant: variant1._id,
          name: 'Royal Silk Anarkali - Red / M',
          sku: variant1.sku,
          color: { name: 'Red', hex: '#FF0000' },
          size: 'M',
          batchNo: batch1.batchNo,
          batch: batch1._id,
          mrp: 150000,
          baseSellingPrice: 100000,
          marginPerUnit: 0,
          sellingPrice: 100000,
          qty: 1,
          discount: 0,
          taxableValue: taxableAmount,
          gstAmount: totalGst,
          lineTotal: grandTotal,
          itemStatus: ORDER_ITEM_STATUS.ACTIVE,
        },
      ],
      ...otherOverrides,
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

    // 2. Staff without manual-returns.manage
    const unauthorizedStaff = await AdminUser.create({
      name: 'Unauthorized Staff',
      email: 'staff.orders@younora.com',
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

    // 3. Staff with manual-returns.manage
    const staffWithPermission = await AdminUser.create({
      name: 'Returns Manager',
      email: 'returns.manager@younora.com',
      passwordHash,
      role: ROLES.STAFF,
      permissions: [PERMISSIONS.MANUAL_RETURNS_MANAGE, PERMISSIONS.ORDERS_READ],
      isActive: true,
    });
    staffWithPermissionToken = jwt.sign(
      { sub: staffWithPermission._id.toString(), role: staffWithPermission.role },
      env.JWT_ACCESS_SECRET,
      { expiresIn: '1h', audience: TOKEN_AUDIENCE.ADMIN }
    );

    // 4. Customers (regular and reseller)
    customer = await Customer.create({
      name: 'Priya Sharma',
      email: 'priya@example.com',
      phone: '9876543210',
      passwordHash,
      isVerified: true,
    });

    reseller = await Customer.create({
      name: 'Rahul Reseller',
      email: 'rahul@reseller.com',
      phone: '9123456789',
      passwordHash,
      isVerified: true,
      resellerStatus: RESELLER_STATUS.APPROVED,
      resellerCode: 'RSL-2611-0001',
    });

    // 5. Taxonomy & Catalog
    const audience = await Audience.create({ name: 'Women', slug: 'women' });
    const category = await Category.create({
      name: 'Festive Wear',
      slug: 'festive-wear',
      audience: audience._id,
    });
    const subcategory = await Subcategory.create({
      name: 'Anarkalis',
      slug: 'anarkalis',
      category: category._id,
    });

    product = await Product.create({
      name: 'Royal Silk Anarkali',
      slug: 'royal-silk-anarkali',
      skuPrefix: 'RSA',
      audience: audience._id,
      category: category._id,
      subcategory: subcategory._id,
      description: 'Luxury handcrafted festive silk suit.',
      status: PRODUCT_STATUS.ACTIVE,
      colors: [
        {
          name: 'Red',
          hex: '#FF0000',
          images: [{ url: 'https://example.com/red.jpg', publicId: 'red_1' }],
        },
      ],
      totalStock: 50,
      priceRange: { min: 100000, max: 120000 },
    });

    variant1 = await Variant.create({
      product: product._id,
      sku: 'RSA-RED-M',
      color: { name: 'Red', hex: '#FF0000' },
      size: 'M',
      costPrice: 50000,
      mrp: 150000, // ₹1,500
      sellingPrice: 100000, // ₹1,000
      stock: 30,
      isActive: true,
    });

    variant2 = await Variant.create({
      product: product._id,
      sku: 'RSA-RED-L',
      color: { name: 'Red', hex: '#FF0000' },
      size: 'L',
      costPrice: 60000,
      mrp: 180000, // ₹1,800
      sellingPrice: 120000, // ₹1,200
      stock: 20,
      isActive: true,
    });

    // 6. Batches
    batch1 = await Batch.create({
      batchNo: 'YNR-2611-WMN-0001',
      product: product._id,
      supplier: 'Silk Mills Jaipur',
      receivedOn: new Date(),
      status: BATCH_STATUS.ACTIVE,
      items: [
        {
          variant: variant1._id,
          qtyReceived: 50,
          qtyAvailable: 30,
          qtyReserved: 0,
          qtySold: 20,
          qtyReturned: 0,
          qtyDamaged: 0,
        },
      ],
    });

    batch2 = await Batch.create({
      batchNo: 'YNR-2611-WMN-0002',
      product: product._id,
      supplier: 'Silk Mills Jaipur',
      receivedOn: new Date(),
      status: BATCH_STATUS.ACTIVE,
      items: [
        {
          variant: variant2._id,
          qtyReceived: 30,
          qtyAvailable: 20,
          qtyReserved: 0,
          qtySold: 10,
          qtyReturned: 0,
          qtyDamaged: 0,
        },
      ],
    });
  });

  describe('Scenario 1: Resellable Restock Flow (§10, §6.5)', () => {
    it('restocks resellable items to the original batch, increments variant stock, and logs RETURN_RESTOCK', async () => {
      const order = await createTestOrder({
        orderNo: 'YNR-2611-00001',
      });

      const initialVariantStock = variant1.stock; // 30
      const initialProductStock = product.totalStock; // 50

      const res = await request(app)
        .post('/api/v1/admin/manual-returns')
        .set('Authorization', `Bearer ${staffWithPermissionToken}`)
        .send({
          orderId: order._id.toString(),
          items: [
            {
              variantId: variant1._id.toString(),
              qty: 1,
              condition: CONDITION.RESELLABLE,
              reason: RETURN_REASONS.WRONG_SIZE,
              reasonDetails: 'Customer requested exchange for size L offline',
            },
          ],
          refund: {
            mode: RETURN_REFUND_MODE.NONE,
          },
          notes: 'Customer agreed to exchange voucher offline',
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.returnNo).toMatch(/^RET-\d{4}-\d{4}$/);
      expect(res.body.data.items[0].restocked).toBe(true);

      // Verify original Batch quantities
      const updatedBatch = await Batch.findById(batch1._id);
      const batchItem = updatedBatch.items.find((i) => i.variant.toString() === variant1._id.toString());
      expect(batchItem.qtyAvailable).toBe(31); // 30 + 1
      expect(batchItem.qtySold).toBe(19); // 20 - 1
      expect(batchItem.qtyReturned).toBe(1);

      // Verify Variant stock increment
      const updatedVariant = await Variant.findById(variant1._id);
      expect(updatedVariant.stock).toBe(initialVariantStock + 1);

      // Verify Product totalStock increment
      const updatedProduct = await Product.findById(product._id);
      expect(updatedProduct.totalStock).toBe(initialProductStock + 1);

      // Verify StockMovement ledger entry
      const movement = await StockMovement.findOne({
        refType: STOCK_MOVEMENT_REF_TYPE.MANUAL_RETURN,
        refId: res.body.data.returnNo,
      });
      expect(movement).toBeTruthy();
      expect(movement.type).toBe(STOCK_MOVEMENT_TYPE.RETURN_RESTOCK);
      expect(movement.qty).toBe(1);
      expect(movement.balanceAfter).toBe(updatedVariant.stock);

      // Verify Order Item status updated to RETURNED
      const updatedOrder = await Order.findById(order._id);
      expect(updatedOrder.items[0].itemStatus).toBe(ORDER_ITEM_STATUS.RETURNED);
    });
  });

  describe('Scenario 2: Damaged Write-Off Flow (§10, §6.5)', () => {
    it('records damaged items to batch qtyDamaged and logs DAMAGE without restoring variant active stock', async () => {
      const order = await createTestOrder({
        orderNo: 'YNR-2611-00002',
        pricing: {
          itemsTotal: 120000,
          grandTotal: 120000,
        },
        items: [
          {
            product: product._id,
            variant: variant2._id,
            name: 'Royal Silk Anarkali - Red / L',
            sku: variant2.sku,
            color: { name: 'Red', hex: '#FF0000' },
            size: 'L',
            batchNo: batch2.batchNo,
            batch: batch2._id,
            mrp: 180000,
            baseSellingPrice: 120000,
            marginPerUnit: 0,
            sellingPrice: 120000,
            qty: 1,
            taxableValue: 107143,
            gstAmount: 12857,
            lineTotal: 120000,
            itemStatus: ORDER_ITEM_STATUS.ACTIVE,
          },
        ],
      });

      const initialVariantStock = variant2.stock; // 20
      const initialProductStock = product.totalStock; // 50

      const res = await request(app)
        .post('/api/v1/admin/manual-returns')
        .set('Authorization', `Bearer ${superAdminToken}`)
        .send({
          orderId: order._id.toString(),
          items: [
            {
              variantId: variant2._id.toString(),
              qty: 1,
              condition: CONDITION.DAMAGED,
              reason: RETURN_REASONS.DEFECTIVE,
              reasonDetails: 'Fabric torn on hem during transit',
            },
          ],
          refund: {
            mode: RETURN_REFUND_MODE.UPI,
            reference: 'UPI/REF/9988776655',
          },
          notes: 'Customer refunded via UPI by owner',
        });

      expect(res.status).toBe(201);
      expect(res.body.data.items[0].restocked).toBe(false);
      expect(res.body.data.items[0].condition).toBe(CONDITION.DAMAGED);

      // Verify original Batch quantities: qtyDamaged raised, qtySold reduced
      const updatedBatch = await Batch.findById(batch2._id);
      const batchItem = updatedBatch.items.find((i) => i.variant.toString() === variant2._id.toString());
      expect(batchItem.qtyDamaged).toBe(1);
      expect(batchItem.qtySold).toBe(9); // 10 - 1
      expect(batchItem.qtyAvailable).toBe(20); // Unchanged

      // Verify Variant stock NOT increased (since damaged item is written off)
      const updatedVariant = await Variant.findById(variant2._id);
      expect(updatedVariant.stock).toBe(initialVariantStock);

      // Verify Product totalStock NOT increased
      const updatedProduct = await Product.findById(product._id);
      expect(updatedProduct.totalStock).toBe(initialProductStock);

      // Verify StockMovement ledger entry type is DAMAGE
      const movement = await StockMovement.findOne({
        refType: STOCK_MOVEMENT_REF_TYPE.MANUAL_RETURN,
        refId: res.body.data.returnNo,
      });
      expect(movement).toBeTruthy();
      expect(movement.type).toBe(STOCK_MOVEMENT_TYPE.DAMAGE);
      expect(movement.qty).toBe(-1); // negative write-off
    });
  });

  describe('Scenario 3: Partial Refund Proration & Razorpay Refund (§10, §6.5)', () => {
    it('prorates coupon discount accurately and executes Razorpay refund with status update', async () => {
      const order = await createTestOrder({
        orderNo: 'YNR-2611-00003',
        pricing: {
          itemsTotal: 220000,
          couponDiscount: 20000,
          taxableAmount: 178571,
          grandTotal: 200000,
        },
        items: [
          {
            product: product._id,
            variant: variant1._id,
            name: 'Royal Silk Anarkali - Red / M',
            sku: variant1.sku,
            color: { name: 'Red', hex: '#FF0000' },
            size: 'M',
            batchNo: batch1.batchNo,
            batch: batch1._id,
            mrp: 150000,
            baseSellingPrice: 100000,
            marginPerUnit: 0,
            sellingPrice: 100000,
            qty: 1,
            discount: 9091,
            taxableValue: 81169,
            gstAmount: 9740,
            lineTotal: 90909,
            itemStatus: ORDER_ITEM_STATUS.ACTIVE,
          },
          {
            product: product._id,
            variant: variant2._id,
            name: 'Royal Silk Anarkali - Red / L',
            sku: variant2.sku,
            color: { name: 'Red', hex: '#FF0000' },
            size: 'L',
            batchNo: batch2.batchNo,
            batch: batch2._id,
            mrp: 180000,
            baseSellingPrice: 120000,
            marginPerUnit: 0,
            sellingPrice: 120000,
            qty: 1,
            discount: 10909,
            taxableValue: 97402,
            gstAmount: 11689,
            lineTotal: 109091,
            itemStatus: ORDER_ITEM_STATUS.ACTIVE,
          },
        ],
      });

      // Captured Payment document
      const payment = await Payment.create({
        order: order._id,
        orderNo: order.orderNo,
        method: PAYMENT_METHOD.ONLINE,
        provider: 'RAZORPAY',
        amount: 200000,
        razorpayPaymentId: 'pay_mock_test_12345',
        status: 'CAPTURED',
        paidAt: new Date(),
      });

      // Return only item 1 (variant1): prorated refund should be lineTotal (90909 paise)
      const res = await request(app)
        .post('/api/v1/admin/manual-returns')
        .set('Authorization', `Bearer ${superAdminToken}`)
        .send({
          orderId: order._id.toString(),
          items: [
            {
              variantId: variant1._id.toString(),
              qty: 1,
              condition: CONDITION.RESELLABLE,
              reason: RETURN_REASONS.WRONG_SIZE,
            },
          ],
          refund: {
            mode: RETURN_REFUND_MODE.RAZORPAY,
          },
        });

      expect(res.status).toBe(201);
      expect(res.body.data.refund.mode).toBe('RAZORPAY');
      expect(res.body.data.refund.amount).toBe(90909);
      expect(res.body.data.refund.status).toBe('PROCESSED');
      expect(res.body.data.refund.razorpayRefundId).toBeTruthy();

      // Check payment status updated to PARTIAL_REFUND
      const updatedPayment = await Payment.findById(payment._id);
      expect(updatedPayment.status).toBe('PARTIAL_REFUND');
      expect(updatedPayment.refunds.length).toBe(1);
      expect(updatedPayment.refunds[0].amount).toBe(90909);

      // Check order status
      const updatedOrder = await Order.findById(order._id);
      expect(updatedOrder.payment.status).toBe(PAYMENT_STATUS.PARTIAL_REFUND);

      // Attempting to refund more than remaining paid amount is blocked
      const overRefundRes = await request(app)
        .post('/api/v1/admin/manual-returns')
        .set('Authorization', `Bearer ${superAdminToken}`)
        .send({
          orderId: order._id.toString(),
          items: [
            {
              variantId: variant2._id.toString(),
              qty: 1,
              condition: CONDITION.RESELLABLE,
              reason: RETURN_REASONS.OTHER,
            },
          ],
          refund: {
            mode: RETURN_REFUND_MODE.RAZORPAY,
            amount: 500000, // exceeds remaining
          },
        });

      expect(overRefundRes.status).toBe(400);
      expect(overRefundRes.body.message).toMatch(/exceeds remaining paid order amount/i);
    });
  });

  describe('Scenario 4: Reseller Order Commission Reversal (§9.4, §10)', () => {
    it('reverses pending commission on return and debits available commission if hold already elapsed', async () => {
      const order = await createTestOrder({
        orderNo: 'YNR-2611-00004',
        reselling: {
          isResellerOrder: true,
          reseller: reseller._id,
        },
        pricing: {
          itemsTotal: 120000,
          grandTotal: 120000,
        },
        items: [
          {
            product: product._id,
            variant: variant1._id,
            name: 'Royal Silk Anarkali - Red / M',
            sku: variant1.sku,
            color: { name: 'Red', hex: '#FF0000' },
            size: 'M',
            batchNo: batch1.batchNo,
            batch: batch1._id,
            mrp: 150000,
            baseSellingPrice: 100000,
            marginPerUnit: 20000, // ₹200 margin
            sellingPrice: 120000,
            qty: 1,
            taxableValue: 107143,
            gstAmount: 12857,
            lineTotal: 120000,
            itemStatus: ORDER_ITEM_STATUS.ACTIVE,
          },
        ],
      });

      // Record pending earning via reseller service
      await resellerService.recordOrderDeliveryEarnings(order._id);

      const initialBalances = await resellerService.getWalletBalances(reseller._id);
      expect(initialBalances.pendingBalance).toBe(20000);

      // Return item: pending commission must be reversed
      const res = await request(app)
        .post('/api/v1/admin/manual-returns')
        .set('Authorization', `Bearer ${superAdminToken}`)
        .send({
          orderId: order._id.toString(),
          items: [
            {
              variantId: variant1._id.toString(),
              qty: 1,
              condition: CONDITION.RESELLABLE,
              reason: RETURN_REASONS.WRONG_ITEM,
            },
          ],
          refund: {
            mode: RETURN_REFUND_MODE.NONE,
          },
        });

      expect(res.status).toBe(201);
      expect(res.body.data.resellerReversal.isResellerOrder).toBe(true);
      expect(res.body.data.resellerReversal.amountReversed).toBe(20000);

      // Verify wallet transaction marked REVERSED
      const updatedTx = await WalletTransaction.findById(
        res.body.data.resellerReversal.transactionId
      );
      expect(updatedTx.status).toBe(WALLET_TRANSACTION_STATUS.REVERSED);

      // Verify dynamic balance after reversal: pending balance becomes 0
      const balancesAfterReturn = await resellerService.getWalletBalances(reseller._id);
      expect(balancesAfterReturn.pendingBalance).toBe(0);
    });

    it('creates an EARNING_RETURN debit transaction if reseller earning was already AVAILABLE', async () => {
      const order = await createTestOrder({
        orderNo: 'YNR-2611-00005',
        reselling: {
          isResellerOrder: true,
          reseller: reseller._id,
        },
        pricing: {
          itemsTotal: 120000,
          grandTotal: 120000,
        },
        items: [
          {
            product: product._id,
            variant: variant1._id,
            name: 'Royal Silk Anarkali - Red / M',
            sku: variant1.sku,
            color: { name: 'Red', hex: '#FF0000' },
            size: 'M',
            batchNo: batch1.batchNo,
            batch: batch1._id,
            mrp: 150000,
            baseSellingPrice: 100000,
            marginPerUnit: 20000,
            sellingPrice: 120000,
            qty: 1,
            taxableValue: 107143,
            gstAmount: 12857,
            lineTotal: 120000,
            itemStatus: ORDER_ITEM_STATUS.ACTIVE,
          },
        ],
      });

      // Earning was already released to AVAILABLE
      await WalletTransaction.create({
        reseller: reseller._id,
        type: WALLET_TRANSACTION_TYPE.EARNING,
        amount: 20000,
        status: WALLET_TRANSACTION_STATUS.AVAILABLE,
        order: order._id,
        note: 'Commission available',
      });

      const initialBalances = await resellerService.getWalletBalances(reseller._id);
      expect(initialBalances.availableBalance).toBe(20000);

      // Record manual return
      const res = await request(app)
        .post('/api/v1/admin/manual-returns')
        .set('Authorization', `Bearer ${superAdminToken}`)
        .send({
          orderId: order._id.toString(),
          items: [
            {
              variantId: variant1._id.toString(),
              qty: 1,
              condition: CONDITION.RESELLABLE,
              reason: RETURN_REASONS.WRONG_SIZE,
            },
          ],
          refund: {
            mode: RETURN_REFUND_MODE.NONE,
          },
        });

      expect(res.status).toBe(201);
      expect(res.body.data.resellerReversal.amountReversed).toBe(20000);

      // Verify EARNING_RETURN debit transaction created
      const debitTx = await WalletTransaction.findOne({
        type: WALLET_TRANSACTION_TYPE.EARNING_RETURN,
        order: order._id,
      });
      expect(debitTx).toBeTruthy();
      expect(debitTx.amount).toBe(20000);

      // Dynamic balance after return: available balance reduced from 20000 to 0
      const balancesAfterReturn = await resellerService.getWalletBalances(reseller._id);
      expect(balancesAfterReturn.availableBalance).toBe(0);
    });
  });

  describe('Scenario 5: Audit Log & Event Publishing (§10)', () => {
    it('creates an AuditLog record for the manual return', async () => {
      const order = await createTestOrder({
        orderNo: 'YNR-2611-00006',
      });

      const res = await request(app)
        .post('/api/v1/admin/manual-returns')
        .set('Authorization', `Bearer ${staffWithPermissionToken}`)
        .send({
          orderId: order._id.toString(),
          items: [
            {
              variantId: variant1._id.toString(),
              qty: 1,
              condition: CONDITION.RESELLABLE,
              reason: RETURN_REASONS.OTHER,
            },
          ],
          refund: { mode: RETURN_REFUND_MODE.NONE },
        });

      expect(res.status).toBe(201);

      const audit = await AuditLog.findOne({
        action: 'MANUAL_RETURN_RECORDED',
        entityId: res.body.data._id,
      });
      expect(audit).toBeTruthy();
      expect(audit.actorEmail).toBe('returns.manager@younora.com');
    });
  });

  describe('Scenario 6: Staff Permissions & List/Detail Endpoints', () => {
    it('blocks staff without manual-returns.manage permission', async () => {
      const res = await request(app)
        .post('/api/v1/admin/manual-returns')
        .set('Authorization', `Bearer ${unauthorizedStaffToken}`)
        .send({
          orderId: '66a000000000000000000001',
          items: [],
          refund: { mode: RETURN_REFUND_MODE.NONE },
        });

      expect(res.status).toBe(403);
    });

    it('lists and retrieves manual returns with search and pagination', async () => {
      const order = await createTestOrder({
        orderNo: 'YNR-2611-00007',
      });

      const createRes = await request(app)
        .post('/api/v1/admin/manual-returns')
        .set('Authorization', `Bearer ${superAdminToken}`)
        .send({
          orderId: order._id.toString(),
          items: [
            {
              variantId: variant1._id.toString(),
              qty: 1,
              condition: CONDITION.RESELLABLE,
              reason: RETURN_REASONS.WRONG_SIZE,
            },
          ],
          refund: { mode: RETURN_REFUND_MODE.NONE },
        });

      const returnNo = createRes.body.data.returnNo;

      // List returns
      const listRes = await request(app)
        .get('/api/v1/admin/manual-returns')
        .set('Authorization', `Bearer ${staffWithPermissionToken}`);

      expect(listRes.status).toBe(200);
      expect(listRes.body.data.length).toBeGreaterThan(0);

      // Get return detail
      const detailRes = await request(app)
        .get(`/api/v1/admin/manual-returns/${returnNo}`)
        .set('Authorization', `Bearer ${staffWithPermissionToken}`);

      expect(detailRes.status).toBe(200);
      expect(detailRes.body.data.returnNo).toBe(returnNo);
      expect(detailRes.body.data.items[0].sku).toBe(variant1.sku);
    });
  });
});
