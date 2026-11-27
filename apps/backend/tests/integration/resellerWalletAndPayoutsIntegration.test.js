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
const Order = require('../../src/modules/orders/models/order.model');
const Settings = require('../../src/modules/settings/models/settings.model');
const WalletTransaction = require('../../src/modules/reselling/models/walletTransaction.model');
const PayoutRequest = require('../../src/modules/reselling/models/payoutRequest.model');
const resellerService = require('../../src/modules/reselling/reseller.service');
const orderService = require('../../src/modules/orders/order.service');
const shippingService = require('../../src/modules/shipping/shipping.service');
const { releaseResellingHoldsHandler } = require('../../src/modules/reselling/jobs/releaseHolds.job');
const { encryptJson } = require('../../src/core/utils/crypto');
const {
  ROLES,
  TOKEN_AUDIENCE,
  PRODUCT_STATUS,
  BATCH_STATUS,
  ORDER_STATUS,
  PAYMENT_METHOD,
  PAYMENT_STATUS,
  WALLET_TRANSACTION_TYPE,
  WALLET_TRANSACTION_STATUS,
  PAYOUT_STATUS,
  PERMISSIONS,
} = require('@younora/shared-constants');

describe('Phase R5: Reseller Margin Lifecycle, Wallet & Payouts Integration', () => {
  let superAdmin;
  let _superAdminToken;
  let staffNoPayouts;
  let staffNoPayoutsToken;
  let staffWithPayouts;
  let staffWithPayoutsToken;

  let approvedReseller;
  let approvedResellerToken;
  let unverifiedReseller;
  let unverifiedResellerToken;
  let unapprovedCustomer;
  let unapprovedCustomerToken;

  let product;
  let variant;
  let batch;

  beforeAll(async () => {
    await startTestDb();

    // 1. Setup Admin Users
    const passwordHash = await bcrypt.hash('Password@123', 10);
    superAdmin = await AdminUser.create({
      name: 'Super Admin',
      email: 'superadmin_r5@younora.com',
      passwordHash,
      role: ROLES.SUPER_ADMIN,
      permissions: Object.values(PERMISSIONS),
    });
    _superAdminToken = jwt.sign(
      { sub: superAdmin._id.toString(), role: superAdmin.role, aud: TOKEN_AUDIENCE.ADMIN },
      env.JWT_ACCESS_SECRET,
      { expiresIn: '1h' }
    );

    staffWithPayouts = await AdminUser.create({
      name: 'Payouts Manager Staff',
      email: 'payouts_staff@younora.com',
      passwordHash,
      role: ROLES.STAFF,
      permissions: [PERMISSIONS.PAYOUTS_MANAGE, PERMISSIONS.RESELLERS_MANAGE],
    });
    staffWithPayoutsToken = jwt.sign(
      { sub: staffWithPayouts._id.toString(), role: staffWithPayouts.role, aud: TOKEN_AUDIENCE.ADMIN },
      env.JWT_ACCESS_SECRET,
      { expiresIn: '1h' }
    );

    staffNoPayouts = await AdminUser.create({
      name: 'Basic Staff',
      email: 'basic_staff@younora.com',
      passwordHash,
      role: ROLES.STAFF,
      permissions: [PERMISSIONS.ORDERS_READ],
    });
    staffNoPayoutsToken = jwt.sign(
      { sub: staffNoPayouts._id.toString(), role: staffNoPayouts.role, aud: TOKEN_AUDIENCE.ADMIN },
      env.JWT_ACCESS_SECRET,
      { expiresIn: '1h' }
    );

    // 2. Setup Customers
    approvedReseller = await Customer.create({
      name: 'Aanya Verma',
      email: 'aanya.reseller@example.com',
      phone: '9876543201',
      passwordHash,
      resellerStatus: 'APPROVED',
      resellerCode: 'RSL-R5-0001',
      resellerBusinessName: 'Aanya Haute Couture',
      payoutDetails: encryptJson({
        accountNumber: '123456789012',
        ifsc: 'HDFC0001234',
        beneficiaryName: 'Aanya Verma',
        upiId: 'aanya@okhdfcbank',
      }),
      kyc: {
        panNumber: 'ABCDE1234F',
        status: 'VERIFIED',
        verifiedAt: new Date(),
      },
    });
    approvedResellerToken = jwt.sign(
      { sub: approvedReseller._id.toString(), role: ROLES.CUSTOMER, aud: TOKEN_AUDIENCE.CUSTOMER },
      env.JWT_ACCESS_SECRET,
      { expiresIn: '1h' }
    );

    unverifiedReseller = await Customer.create({
      name: 'Neha Gupta',
      email: 'neha.unverified@example.com',
      phone: '9876543202',
      passwordHash,
      resellerStatus: 'APPROVED',
      resellerCode: 'RSL-R5-0002',
      payoutDetails: encryptJson({
        accountNumber: '987654321098',
        ifsc: 'ICIC0005678',
        beneficiaryName: 'Neha Gupta',
      }),
      kyc: {
        panNumber: 'FGHIJ5678K',
        status: 'PENDING', // Unverified KYC
      },
    });
    unverifiedResellerToken = jwt.sign(
      { sub: unverifiedReseller._id.toString(), role: ROLES.CUSTOMER, aud: TOKEN_AUDIENCE.CUSTOMER },
      env.JWT_ACCESS_SECRET,
      { expiresIn: '1h' }
    );

    unapprovedCustomer = await Customer.create({
      name: 'Rohan Sharma',
      email: 'rohan.customer@example.com',
      phone: '9876543203',
      passwordHash,
      resellerStatus: 'NONE',
    });
    unapprovedCustomerToken = jwt.sign(
      { sub: unapprovedCustomer._id.toString(), role: ROLES.CUSTOMER, aud: TOKEN_AUDIENCE.CUSTOMER },
      env.JWT_ACCESS_SECRET,
      { expiresIn: '1h' }
    );

    // 3. Setup Catalog & Inventory
    const audience = await Audience.create({ name: 'Women R5', slug: 'women-r5' });
    const category = await Category.create({ name: 'Ethnic R5', slug: 'ethnic-r5', audience: audience._id });
    const subcategory = await Subcategory.create({
      name: 'Lehengas R5',
      slug: 'lehengas-r5',
      category: category._id,
    });

    product = await Product.create({
      name: 'Embroidered Banarasi Lehenga R5',
      slug: 'banarasi-lehenga-r5',
      description: 'Handcrafted Banarasi silk lehenga with intricate gold foil embroidery.',
      brand: 'Younora Atelier',
      audience: audience._id,
      category: category._id,
      subcategory: subcategory._id,
      status: PRODUCT_STATUS.ACTIVE,
      resellingEnabled: true,
      gstPercent: 12,
      colors: [
        {
          name: 'Emerald Green',
          hex: '#004B23',
          images: [{ url: 'https://img.com/lehenga.jpg', publicId: 'a1' }],
        },
      ],
    });

    variant = await Variant.create({
      product: product._id,
      sku: 'YNR-LEH-R5-M',
      color: { name: 'Emerald Green', hex: '#004B23' },
      size: 'M',
      mrp: 60000, // ₹600.00
      sellingPrice: 36000, // ₹360.00 wholesale
      costPrice: 18000, // ₹180.00 supplier cost
      stock: 50,
    });

    batch = await Batch.create({
      batchNo: 'YNR-2611-R5-0001',
      product: product._id,
      supplier: 'Banaras Master Weavers',
      costPerUnit: 18000,
      receivedAt: new Date(),
      status: BATCH_STATUS.ACTIVE,
      items: [
        {
          variant: variant._id,
          sku: variant.sku,
          qtyReceived: 50,
          qtyAvailable: 50,
          qtyReserved: 0,
          qtySold: 0,
          costPrice: 18000,
        },
      ],
    });

    // Seed settings: holdDays = 10, minPayout = 50,000 paise (₹500.00)
    await Settings.findOneAndUpdate(
      {},
      {
        $set: {
          'reselling.enabled': true,
          'reselling.invoiceMode': 'FINAL_PRICE',
          'reselling.holdDays': 10,
          'reselling.minPayout': 50000,
        },
      },
      { upsert: true, new: true }
    );
  });

  afterAll(async () => {
    await clearTestDb();
    await stopTestDb();
  });

  // Helper to create order document
  async function seedResellerOrder({
    orderNo,
    isResellerOrder = true,
    reseller = approvedReseller._id,
    paymentMethod = PAYMENT_METHOD.COD,
    marginStatus = 'PENDING',
    baseAmount = 36000,
    marginTotal = 14000,
    finalPrice = 50000,
    status = ORDER_STATUS.CONFIRMED,
  }) {
    return Order.create({
      orderNo,
      customer: reseller,
      items: [
        {
          product: product._id,
          variant: variant._id,
          sku: variant.sku,
          name: product.name,
          color: variant.color,
          size: variant.size,
          batch: batch._id,
          batchNo: batch.batchNo,
          qty: 1,
          mrp: variant.mrp,
          baseSellingPrice: baseAmount,
          sellingPrice: baseAmount,
          resalePrice: finalPrice,
          marginPerUnit: marginTotal,
          lineTotal: baseAmount,
          taxableValue: 32143,
          gstAmount: 3857,
          discount: 0,
        },
      ],
      shippingAddress: {
        name: 'Sunita Reddy',
        phone: '9988776655',
        line1: 'Road No 10, Banjara Hills',
        city: 'Hyderabad',
        state: 'Telangana',
        pincode: '500034',
        country: 'IN',
      },
      billingAddress: {
        name: 'Sunita Reddy',
        phone: '9988776655',
        line1: 'Road No 10, Banjara Hills',
        city: 'Hyderabad',
        state: 'Telangana',
        pincode: '500034',
        country: 'IN',
      },
      pricing: {
        itemsTotal: baseAmount,
        discount: 0,
        taxableAmount: 32143,
        gstTotal: {
          cgst: 1928,
          sgst: 1929,
          igst: 0,
          total: 3857,
          isIntraState: true,
        },
        shippingFee: 0,
        codFee: 0,
        finalPrice,
        payableNow: paymentMethod === PAYMENT_METHOD.ONLINE ? baseAmount : 0,
        codCollectAmount: paymentMethod === PAYMENT_METHOD.COD ? finalPrice : 0,
        grandTotal: baseAmount,
      },
      payment: {
        method: paymentMethod,
        status: paymentMethod === PAYMENT_METHOD.ONLINE ? PAYMENT_STATUS.PAID : PAYMENT_STATUS.COD_PENDING,
        paidAt: paymentMethod === PAYMENT_METHOD.ONLINE ? new Date() : null,
      },
      reselling: {
        isResellerOrder,
        reseller: isResellerOrder ? reseller : null,
        baseAmount,
        marginTotal,
        buyerAmount: finalPrice,
        marginStatus,
        holdUntil: null,
      },
      status,
      statusHistory: [{ status, at: new Date() }],
    });
  }

  describe('1. COD Margin Creation on Delivery & Hold Release Job (§9.2, §9.5)', () => {
    let codOrder;

    it('creates an idempotent PENDING wallet earning upon COD delivery with hold period', async () => {
      codOrder = await seedResellerOrder({
        orderNo: 'YNR-R5-COD-001',
        paymentMethod: PAYMENT_METHOD.COD,
        marginTotal: 14000,
        status: ORDER_STATUS.CONFIRMED,
      });

      // Trigger delivery earnings
      const res1 = await resellerService.recordOrderDeliveryEarnings(codOrder._id);
      expect(res1).toHaveLength(1);
      expect(res1[0].status).toBe(WALLET_TRANSACTION_STATUS.PENDING);
      expect(res1[0].type).toBe(WALLET_TRANSACTION_TYPE.EARNING);
      expect(res1[0].amount).toBe(14000);

      const refreshedOrder = await Order.findById(codOrder._id);
      expect(refreshedOrder.reselling.marginStatus).toBe('PENDING');
      expect(refreshedOrder.reselling.holdUntil).toBeTruthy();

      // Idempotency: Calling recordOrderDeliveryEarnings a second time returns same tx and creates zero duplicates
      const res2 = await resellerService.recordOrderDeliveryEarnings(codOrder._id);
      expect(res2).toHaveLength(1);

      const allTx = await WalletTransaction.find({ order: codOrder._id });
      expect(allTx).toHaveLength(1);

      // Verify wallet balances: pending = 14000, available = 0, withdrawable = 0
      const balances = await resellerService.getWalletBalances(approvedReseller._id);
      expect(balances.pendingBalance).toBe(14000);
      expect(balances.availableBalance).toBe(0);
      expect(balances.withdrawableBalance).toBe(0);
      expect(balances.lifetimeEarnings).toBe(14000);
    });

    it('does not release earnings prematurely when cutoff is before hold expiration', async () => {
      // Cutoff is 5 days from now (hold is 10 days)
      const prematureCutoff = new Date(Date.now() + 5 * 86400000);
      const jobResult = await releaseResellingHoldsHandler({ cutoff: prematureCutoff });
      expect(jobResult.releasedCount).toBe(0);

      const balances = await resellerService.getWalletBalances(approvedReseller._id);
      expect(balances.pendingBalance).toBe(14000);
      expect(balances.availableBalance).toBe(0);
    });

    it('releases matured pending earnings to AVAILABLE and updates order marginStatus', async () => {
      // Cutoff is 11 days from now (hold has elapsed)
      const maturedCutoff = new Date(Date.now() + 11 * 86400000);
      const jobResult = await releaseResellingHoldsHandler({ cutoff: maturedCutoff });
      expect(jobResult.releasedCount).toBe(1);
      expect(jobResult.totalReleasedAmount).toBe(14000);

      const tx = await WalletTransaction.findOne({ order: codOrder._id });
      expect(tx.status).toBe(WALLET_TRANSACTION_STATUS.AVAILABLE);

      const orderAfterRelease = await Order.findById(codOrder._id);
      expect(orderAfterRelease.reselling.marginStatus).toBe('AVAILABLE');

      // Balances after hold release
      const balances = await resellerService.getWalletBalances(approvedReseller._id);
      expect(balances.pendingBalance).toBe(0);
      expect(balances.availableBalance).toBe(14000);
      expect(balances.withdrawableBalance).toBe(14000);
    });
  });

  describe('2. Prepaid Reseller Order Bypass (§9.2)', () => {
    it('sets marginStatus OFFLINE for prepaid orders and creates ZERO wallet ledger rows upon delivery', async () => {
      const prepaidOrder = await seedResellerOrder({
        orderNo: 'YNR-R5-PREPAID-001',
        paymentMethod: PAYMENT_METHOD.ONLINE,
        marginStatus: 'OFFLINE',
        marginTotal: 14000,
        status: ORDER_STATUS.CONFIRMED,
      });

      const res = await resellerService.recordOrderDeliveryEarnings(prepaidOrder._id);
      expect(res).toBeNull();

      const txCount = await WalletTransaction.countDocuments({ order: prepaidOrder._id });
      expect(txCount).toBe(0);

      // Balances remain completely unaffected
      const balances = await resellerService.getWalletBalances(approvedReseller._id);
      expect(balances.pendingBalance).toBe(0);
      expect(balances.availableBalance).toBe(14000); // Only earlier COD order
    });
  });

  describe('3. Cancellation & RTO Margin Reversal Protection (§9.5)', () => {
    it('reverses pending margin when an in-transit order is cancelled', async () => {
      const cancelOrder = await seedResellerOrder({
        orderNo: 'YNR-R5-CANCEL-001',
        paymentMethod: PAYMENT_METHOD.COD,
        marginTotal: 10000,
        status: ORDER_STATUS.SHIPPED,
      });

      // Record pending earning
      await resellerService.recordOrderDeliveryEarnings(cancelOrder._id);
      const initialTx = await WalletTransaction.findOne({ order: cancelOrder._id });
      expect(initialTx.status).toBe(WALLET_TRANSACTION_STATUS.PENDING);

      // Cancel the order via orderService._handleOrderCancellation
      await orderService._handleOrderCancellation(cancelOrder, superAdmin, 'Customer cancelled before delivery');

      const updatedTx = await WalletTransaction.findOne({ order: cancelOrder._id });
      expect(updatedTx.status).toBe(WALLET_TRANSACTION_STATUS.REVERSED);

      const updatedOrder = await Order.findById(cancelOrder._id);
      expect(updatedOrder.reselling.marginStatus).toBe('CANCELLED');

      // Zero credit awarded to wallet
      const balances = await resellerService.getWalletBalances(approvedReseller._id);
      expect(balances.pendingBalance).toBe(0);
      expect(balances.availableBalance).toBe(14000);
    });

    it('reverses pending margin when order returns to warehouse via RTO', async () => {
      const rtoOrder = await seedResellerOrder({
        orderNo: 'YNR-R5-RTO-001',
        paymentMethod: PAYMENT_METHOD.COD,
        marginTotal: 12000,
        status: ORDER_STATUS.SHIPPED,
      });

      await resellerService.recordOrderDeliveryEarnings(rtoOrder._id);
      const initialTx = await WalletTransaction.findOne({ order: rtoOrder._id });
      expect(initialTx.status).toBe(WALLET_TRANSACTION_STATUS.PENDING);

      // Mock shipment RTO delivery transition via shippingService
      const shipment = {
        order: rtoOrder._id,
        status: 'RTO_DELIVERED',
        awb: 'AWB-RTO-999',
        courier: 'Delhivery',
      };
      await shippingService.applyShipmentStatusToOrder(shipment, 'Customer unavailable, RTO completed');

      const updatedTx = await WalletTransaction.findOne({ order: rtoOrder._id });
      expect(updatedTx.status).toBe(WALLET_TRANSACTION_STATUS.REVERSED);

      const updatedOrder = await Order.findById(rtoOrder._id);
      expect(updatedOrder.reselling.marginStatus).toBe('CANCELLED');
    });
  });

  describe('4. Payout Request Guardrails & Lifecycle (§9.6)', () => {
    it('blocks unapproved customer from requesting a payout (403 Forbidden)', async () => {
      const res = await request(app)
        .post('/api/v1/reseller/payouts')
        .set('Authorization', `Bearer ${unapprovedCustomerToken}`)
        .send({ amount: 50000 });

      expect(res.status).toBe(403);
      expect(res.body.message).toMatch(/only approved resellers/i);
    });

    it('blocks approved reseller with unverified KYC from requesting a payout (400 Bad Request)', async () => {
      // Add balance to unverified reseller
      await WalletTransaction.create({
        reseller: unverifiedReseller._id,
        type: WALLET_TRANSACTION_TYPE.EARNING,
        amount: 80000,
        status: WALLET_TRANSACTION_STATUS.AVAILABLE,
        note: 'Credit for test',
      });

      const res = await request(app)
        .post('/api/v1/reseller/payouts')
        .set('Authorization', `Bearer ${unverifiedResellerToken}`)
        .send({ amount: 50000 });

      expect(res.status).toBe(400);
      expect(res.body.message).toMatch(/KYC verification/i);
    });

    it('blocks withdrawal below dynamic minPayout threshold (400 Bad Request)', async () => {
      // minPayout is 50,000 paise (₹500.00). Requesting 30,000 paise (₹300.00)
      const res = await request(app)
        .post('/api/v1/reseller/payouts')
        .set('Authorization', `Bearer ${approvedResellerToken}`)
        .send({ amount: 30000 });

      expect(res.status).toBe(400);
      expect(res.body.message).toMatch(/minimum payout withdrawal amount is ₹500\.00/i);
    });

    it('blocks withdrawal exceeding available balance (400 Bad Request)', async () => {
      // Available is 14,000 paise. Requesting 60,000 paise.
      const res = await request(app)
        .post('/api/v1/reseller/payouts')
        .set('Authorization', `Bearer ${approvedResellerToken}`)
        .send({ amount: 60000 });

      expect(res.status).toBe(400);
      expect(res.body.message).toMatch(/insufficient withdrawable balance/i);
    });

    it('successfully submits payout request and prevents duplicate open requests', async () => {
      // Add 50,000 paise credit to approvedReseller so available = 64,000 paise
      await WalletTransaction.create({
        reseller: approvedReseller._id,
        type: WALLET_TRANSACTION_TYPE.ADJUSTMENT_CREDIT,
        amount: 50000,
        status: WALLET_TRANSACTION_STATUS.AVAILABLE,
        note: 'Bonus credit for testing payout',
      });

      const res = await request(app)
        .post('/api/v1/reseller/payouts')
        .set('Authorization', `Bearer ${approvedResellerToken}`)
        .send({ amount: 50000, notes: 'Withdrawal for festival earnings' });

      expect(res.status).toBe(201);
      expect(res.body.data.payoutNo).toMatch(/^PAY-\d{4}-\d{4}$/);
      expect(res.body.data.amount).toBe(50000);
      expect(res.body.data.status).toBe(PAYOUT_STATUS.REQUESTED);

      // Duplicate guard: submitting another request while one is open is rejected
      const dupRes = await request(app)
        .post('/api/v1/reseller/payouts')
        .set('Authorization', `Bearer ${approvedResellerToken}`)
        .send({ amount: 10000 });

      expect(dupRes.status).toBe(400);
      expect(dupRes.body.message).toMatch(/already have an open payout request/i);

      // Balances during pending request: available = 64,000, withdrawable = 14,000
      const balances = await resellerService.getWalletBalances(approvedReseller._id);
      expect(balances.availableBalance).toBe(64000);
      expect(balances.withdrawableBalance).toBe(14000);
      expect(balances.requestedPayoutsBalance).toBe(50000);
    });
  });

  describe('5. Admin Payout Operations, UTR Settlement & CSV Export (§9.6, §9.8)', () => {
    let pendingPayout;

    beforeAll(async () => {
      pendingPayout = await PayoutRequest.findOne({
        reseller: approvedReseller._id,
        status: PAYOUT_STATUS.REQUESTED,
      });
    });

    it('blocks staff without payouts.manage permission from approving or paying payouts (403)', async () => {
      const res = await request(app)
        .post(`/api/v1/admin/payouts/${pendingPayout._id}/approve`)
        .set('Authorization', `Bearer ${staffNoPayoutsToken}`)
        .send({});

      expect(res.status).toBe(403);
    });

    it('allows staff with payouts.manage to approve the payout request', async () => {
      const res = await request(app)
        .post(`/api/v1/admin/payouts/${pendingPayout._id}/approve`)
        .set('Authorization', `Bearer ${staffWithPayoutsToken}`)
        .send({ adminNote: 'Bank account verified, approved for NEFT batch' });

      expect(res.status).toBe(200);
      expect(res.body.data.status).toBe(PAYOUT_STATUS.APPROVED);
    });

    it('exports approved and requested payouts to CSV for bank batch transfer', async () => {
      const res = await request(app)
        .get('/api/v1/admin/payouts/export')
        .set('Authorization', `Bearer ${staffWithPayoutsToken}`);

      expect(res.status).toBe(200);
      expect(res.headers['content-type']).toMatch(/text\/csv/);
      expect(res.text).toContain('Payout No,Reseller Code,Reseller Name');
      expect(res.text).toContain('Aanya Haute Couture');
      expect(res.text).toContain('500.00'); // ₹500.00
    });

    it('admin marks payout paid with bank UTR reference and writes debit ledger transaction', async () => {
      const res = await request(app)
        .post(`/api/v1/admin/payouts/${pendingPayout._id}/mark-paid`)
        .set('Authorization', `Bearer ${staffWithPayoutsToken}`)
        .send({
          utr: 'HDFCN26119988776',
          paymentMode: 'NEFT',
          adminNote: 'Processed via HDFC Corporate portal',
        });

      expect(res.status).toBe(200);
      expect(res.body.data.status).toBe(PAYOUT_STATUS.PAID);
      expect(res.body.data.utr).toBe('HDFCN26119988776');

      // Verify negative PAYOUT transaction created
      const payoutTx = await WalletTransaction.findOne({
        payoutRequest: pendingPayout._id,
        type: WALLET_TRANSACTION_TYPE.PAYOUT,
      });
      expect(payoutTx).toBeTruthy();
      expect(payoutTx.amount).toBe(50000);
      expect(payoutTx.status).toBe(WALLET_TRANSACTION_STATUS.PAID);

      // Balances after payout: available = 14,000, totalPaidOut = 50,000
      const balances = await resellerService.getWalletBalances(approvedReseller._id);
      expect(balances.availableBalance).toBe(14000);
      expect(balances.withdrawableBalance).toBe(14000);
      expect(balances.totalPaidOut).toBe(50000);
    });
  });

  describe('6. Proportional Margin Reversal & Negative Balance Policy (§9.5, §10)', () => {
    let orderForReturn;

    beforeAll(async () => {
      // Create delivered order where margin was released to AVAILABLE
      orderForReturn = await seedResellerOrder({
        orderNo: 'YNR-R5-RET-001',
        paymentMethod: PAYMENT_METHOD.COD,
        marginTotal: 14000,
        status: ORDER_STATUS.DELIVERED,
      });

      await WalletTransaction.create({
        reseller: approvedReseller._id,
        order: orderForReturn._id,
        type: WALLET_TRANSACTION_TYPE.EARNING,
        amount: 14000,
        status: WALLET_TRANSACTION_STATUS.AVAILABLE,
        note: 'Delivered and hold elapsed',
      });
    });

    it('executes proportional margin reversal creating an EARNING_RETURN debit transaction', async () => {
      const returnItems = [
        {
          orderItem: orderForReturn.items[0]._id,
          variantId: variant._id,
          returnQty: 1,
        },
      ];

      const reversalResult = await resellerService.reverseMargin(
        orderForReturn,
        returnItems,
        'RET-2611-0001',
        superAdmin
      );

      expect(reversalResult.isResellerOrder).toBe(true);
      expect(reversalResult.amountReversed).toBe(14000);

      const debitTx = await WalletTransaction.findById(reversalResult.transactionId);
      expect(debitTx.type).toBe(WALLET_TRANSACTION_TYPE.EARNING_RETURN);
      expect(debitTx.amount).toBe(14000);
      expect(debitTx.status).toBe(WALLET_TRANSACTION_STATUS.AVAILABLE);

      // Available balance is back to 14,000 (28,000 credits - 14,000 debit)
      const balances = await resellerService.getWalletBalances(approvedReseller._id);
      expect(balances.availableBalance).toBe(14000);
    });

    it('enforces negative balance policy: negative balance blocks future payout requests', async () => {
      // Artificially simulate another reversal of 20,000 paise so balance turns negative (14,000 - 20,000 = -6,000 paise)
      await WalletTransaction.create({
        reseller: approvedReseller._id,
        type: WALLET_TRANSACTION_TYPE.EARNING_RETURN,
        amount: 20000,
        status: WALLET_TRANSACTION_STATUS.AVAILABLE,
        note: 'Clawback on dispute',
      });

      const balances = await resellerService.getWalletBalances(approvedReseller._id);
      expect(balances.availableBalance).toBe(-6000); // Negative ₹60.00
      expect(balances.withdrawableBalance).toBe(0);

      // Payout request must be blocked
      const res = await request(app)
        .post('/api/v1/reseller/payouts')
        .set('Authorization', `Bearer ${approvedResellerToken}`)
        .send({ amount: 50000 });

      expect(res.status).toBe(400);
      expect(res.body.message).toMatch(/insufficient withdrawable balance/i);

      // Future earnings offset the deficit automatically: add 10,000 paise earning
      await WalletTransaction.create({
        reseller: approvedReseller._id,
        type: WALLET_TRANSACTION_TYPE.EARNING,
        amount: 10000,
        status: WALLET_TRANSACTION_STATUS.AVAILABLE,
        note: 'New matured earning offsets negative balance',
      });

      const offsetBalances = await resellerService.getWalletBalances(approvedReseller._id);
      expect(offsetBalances.availableBalance).toBe(4000); // -6000 + 10000 = +4000
    });
  });

  describe('7. Reseller Portal Endpoints & Privacy Enforcement (§9.7)', () => {
    it('GET /api/v1/reseller/wallet returns accurate dynamic balances and paginated transaction ledger', async () => {
      const res = await request(app)
        .get('/api/v1/reseller/wallet')
        .set('Authorization', `Bearer ${approvedResellerToken}`);

      expect(res.status).toBe(200);
      expect(res.body.data.balances).toHaveProperty('availableBalance');
      expect(res.body.data.balances).toHaveProperty('withdrawableBalance');
      expect(res.body.data.transactions).toBeInstanceOf(Array);
      expect(res.body.data.transactions.length).toBeGreaterThan(0);
    });

    it('GET /api/v1/reseller/orders serializes orders without supplier cost or internal batch leaks', async () => {
      const res = await request(app)
        .get('/api/v1/reseller/orders')
        .set('Authorization', `Bearer ${approvedResellerToken}`);

      expect(res.status).toBe(200);
      expect(res.body.data).toBeInstanceOf(Array);
      expect(res.body.data.length).toBeGreaterThan(0);

      const firstOrder = res.body.data[0];
      expect(firstOrder).toHaveProperty('orderNo');
      expect(firstOrder.items[0]).toHaveProperty('resalePrice');
      expect(firstOrder.items[0]).toHaveProperty('marginPerUnit');

      // Verify zero sensitive leaks
      const str = JSON.stringify(res.body.data);
      expect(str).not.toContain('Banaras Master Weavers'); // supplier name
      expect(str).not.toContain('18000'); // cost price
      expect(str).not.toContain('YNR-2611-R5-0001'); // internal batch number
    });

    it('GET /api/v1/reseller/payouts lists reseller own payout request history', async () => {
      const res = await request(app)
        .get('/api/v1/reseller/payouts')
        .set('Authorization', `Bearer ${approvedResellerToken}`);

      expect(res.status).toBe(200);
      expect(res.body.data).toBeInstanceOf(Array);
      expect(res.body.data.length).toBeGreaterThan(0);
      expect(res.body.data[0]).toHaveProperty('payoutNo');
      expect(res.body.data[0]).toHaveProperty('status');
      expect(res.body.data[0]).toHaveProperty('utr');
    });
  });

  describe('8. End-to-End ₹2,999 Wholesale / ₹3,999 Final / ₹1,000 Margin & CRM Sync', () => {
    let exampleOrder;

    beforeAll(async () => {
      exampleOrder = await Order.create({
        orderNo: 'YNR-2611-2999',
        customer: approvedReseller._id,
        items: [
          {
            product: product._id,
            variant: variant._id,
            name: product.name,
            sku: variant.sku,
            color: { name: 'Crimson' },
            size: 'M',
            batchNo: 'YNR-2611-R8-0001',
            mrp: 450000,
            qty: 1,
            baseSellingPrice: 299900,
            sellingPrice: 299900,
            resalePrice: 399900,
            marginPerUnit: 100000,
            taxableValue: 267768,
            gstAmount: 32132,
            lineTotal: 299900,
            itemStatus: 'ACTIVE',
          },
        ],
        shippingAddress: {
          name: 'Priya Client',
          phone: '9876543211',
          line1: '12 Park Street',
          city: 'Kolkata',
          state: 'West Bengal',
          stateCode: '19',
          pincode: '700016',
        },
        billingAddress: {
          name: 'Priya Client',
          phone: '9876543211',
          line1: '12 Park Street',
          city: 'Kolkata',
          state: 'West Bengal',
          stateCode: '19',
          pincode: '700016',
        },
        pricing: {
          itemsTotal: 299900,
          taxableAmount: 267768,
          grandTotal: 299900,
          finalPrice: 399900,
          payableNow: 399900,
        },
        payment: { method: 'ONLINE', status: 'PAID', paidAt: new Date() },
        status: ORDER_STATUS.DELIVERED,
        reselling: {
          isResellerOrder: true,
          reseller: approvedReseller._id,
          baseAmount: 299900,
          marginTotal: 100000,
          buyerAmount: 399900,
          marginStatus: 'PENDING',
        },
      });

      await resellerService.recordOrderDeliveryEarnings(exampleOrder._id);
      await resellerService.recordOrderDeliveryEarnings(exampleOrder._id); // Idempotency check
    });

    it('returns exact ₹2,999 wholesale, ₹3,999 final, and ₹1,000 margin in GET /api/v1/reseller/orders', async () => {
      const res = await request(app)
        .get('/api/v1/reseller/orders')
        .set('Authorization', `Bearer ${approvedResellerToken}`);

      expect(res.status).toBe(200);
      const found = res.body.data.find((o) => o.orderNo === 'YNR-2611-2999');
      expect(found).toBeDefined();
      expect(found.wholesaleTotal).toBe(299900);
      expect(found.wholesalePrice).toBe(299900);
      expect(found.finalPrice).toBe(399900);
      expect(found.resellerMargin).toBe(100000);
    });

    it('returns enriched wallet stats and balances in GET /api/v1/admin/resellers', async () => {
      const res = await request(app)
        .get('/api/v1/admin/resellers')
        .set('Authorization', `Bearer ${staffWithPayoutsToken}`);

      expect(res.status).toBe(200);
      expect(res.body.meta.stats).toBeDefined();
      expect(res.body.meta.stats.cumulativeMarginEarned).toBeGreaterThanOrEqual(100000);

      const partner = res.body.data.find((r) => r._id.toString() === approvedReseller._id.toString());
      expect(partner).toBeDefined();
      expect(partner.wallet).toBeDefined();
      expect(partner.wallet.lifetimeEarnings).toBeGreaterThanOrEqual(94000);
      expect(partner.wallet.pendingBalance).toBeGreaterThanOrEqual(100000);
    });

    it('returns wallet, ledger, orders, and payouts in GET /api/v1/admin/resellers/:id', async () => {
      const res = await request(app)
        .get(`/api/v1/admin/resellers/${approvedReseller._id}`)
        .set('Authorization', `Bearer ${staffWithPayoutsToken}`);

      expect(res.status).toBe(200);
      expect(res.body.data.wallet).toBeDefined();
      expect(res.body.data.wallet.pendingBalance).toBeGreaterThanOrEqual(100000);
      expect(res.body.data.ledger.length).toBeGreaterThan(0);
      expect(res.body.data.orders.some((o) => o.orderNo === 'YNR-2611-2999')).toBe(true);
      expect(res.body.data.payouts.length).toBeGreaterThan(0);

      const orderRow = res.body.data.orders.find((o) => o.orderNo === 'YNR-2611-2999');
      expect(orderRow.resellerMarginTotal).toBe(100000);
      expect(orderRow.wholesaleTotal).toBe(299900);
    });

    it('returns normalized margin and reseller info in GET /api/v1/admin/reselling/orders', async () => {
      const res = await request(app)
        .get('/api/v1/admin/reselling/orders')
        .set('Authorization', `Bearer ${staffWithPayoutsToken}`);

      expect(res.status).toBe(200);
      const orderRow = res.body.data.find((o) => o.orderNo === 'YNR-2611-2999');
      expect(orderRow).toBeDefined();
      expect(orderRow.resellerMarginTotal).toBe(100000);
      expect(orderRow.wholesaleTotal).toBe(299900);
      expect(orderRow.reseller).toBeDefined();
      expect(orderRow.reseller.resellerCode).toBe(approvedReseller.resellerCode);
    });

    it('tracks in-transit order (₹88,997 wholesale / ₹89,997 final / ₹1,000 margin) as expectedMargin without inflating withdrawableBalance', async () => {
      await Order.create({
        orderNo: 'YNR-2611-00059',
        customer: approvedReseller._id,
        items: [
          {
            product: product._id,
            variant: variant._id,
            name: product.name,
            sku: variant.sku,
            color: { name: 'Gold' },
            size: 'M',
            batchNo: 'YNR-2611-R8-0059',
            mrp: 9500000,
            qty: 1,
            baseSellingPrice: 8899700,
            sellingPrice: 8899700,
            resalePrice: 8999700,
            marginPerUnit: 100000,
            taxableValue: 7946161,
            gstAmount: 953539,
            lineTotal: 8899700,
            itemStatus: 'ACTIVE',
          },
        ],
        shippingAddress: {
          name: 'Gopal',
          phone: '8765432109',
          line1: '12 Park Street',
          city: 'Kolkata',
          state: 'West Bengal',
          stateCode: '19',
          pincode: '700016',
        },
        billingAddress: {
          name: 'Gopal',
          phone: '8765432109',
          line1: '12 Park Street',
          city: 'Kolkata',
          state: 'West Bengal',
          stateCode: '19',
          pincode: '700016',
        },
        pricing: {
          itemsTotal: 8899700,
          taxableAmount: 7946161,
          grandTotal: 8899700,
          finalPrice: 8999700,
          payableNow: 8999700,
        },
        payment: { method: 'ONLINE', status: 'PAID', paidAt: new Date() },
        status: ORDER_STATUS.CONFIRMED,
        reselling: {
          isResellerOrder: true,
          reseller: approvedReseller._id,
          baseAmount: 8899700,
          marginTotal: 100000,
          buyerAmount: 8999700,
          marginStatus: 'PENDING',
        },
      });

      const walletRes = await request(app)
        .get('/api/v1/reseller/wallet')
        .set('Authorization', `Bearer ${approvedResellerToken}`);

      expect(walletRes.status).toBe(200);
      expect(walletRes.body.data.balances.expectedMargin).toBe(100000);
      expect(walletRes.body.data.balances.withdrawableBalance).toBeLessThan(100000);

      const adminRes = await request(app)
        .get(`/api/v1/admin/resellers/${approvedReseller._id}`)
        .set('Authorization', `Bearer ${staffWithPayoutsToken}`);

      expect(adminRes.status).toBe(200);
      expect(adminRes.body.data.wallet.expectedMargin).toBe(100000);

      const orderService = require('../../src/modules/orders/order.service');
      const orderDetail = await orderService.getAdminOrderDetails('YNR-2611-00059');

      expect(orderDetail).toBeDefined();
      expect(orderDetail.reselling.reseller).toBeDefined();
      expect(orderDetail.reselling.resellerBusinessName).toBe(
        approvedReseller.resellerBusinessName || approvedReseller.name
      );
      expect(orderDetail.reselling.resellerCode).toBe(approvedReseller.resellerCode);
      expect(orderDetail.reselling.resellerMarginTotal).toBe(100000);
      expect(orderDetail.reselling.customerFinalPrice).toBe(8999700);
      expect(orderDetail.reselling.wholesaleTotal).toBe(8899700);

      const invoiceService = require('../../src/modules/orders/invoice.service');
      const { generateResellingInvoicePdf } = require('../../src/modules/orders/pdf/invoicePdf');
      const fullOrder = await Order.findOne({ orderNo: 'YNR-2611-00059' });
      const generatedInvoices = await invoiceService.generateInvoicesForOrder(fullOrder);
      expect(generatedInvoices.length).toBe(2);

      const resellingInv = generatedInvoices.find((inv) => inv.type === 'RESELLING');
      const internalInv = generatedInvoices.find((inv) => inv.type === 'INTERNAL');
      expect(internalInv.totals.grandTotal).toBe(8899700);
      expect(resellingInv.totals.grandTotal).toBe(8999700);
      expect(resellingInv.totals.taxableAmount + resellingInv.totals.totalGst).toBe(8999700);

      const listed = await resellerService.listResellingInvoices({ orderNo: 'YNR-2611-00059' });
      expect(listed.invoices.length).toBe(1);
      expect(listed.invoices[0].amount).toBe(8999700);
      expect(listed.invoices[0].resellerCode).toBe(approvedReseller.resellerCode);
      expect(listed.invoices[0].buyerName).toBe('Gopal');

      const pdfBuf = await generateResellingInvoicePdf(fullOrder.toObject(), resellingInv.toObject(), {});
      expect(Buffer.isBuffer(pdfBuf)).toBe(true);
      expect(pdfBuf.subarray(0, 5).toString('ascii')).toBe('%PDF-');
      expect(pdfBuf.length).toBeGreaterThan(1000);

      // Reconcile historical zero-total invoice without creating duplicates
      resellingInv.totals.grandTotal = 0;
      await resellingInv.save();
      const rec = await invoiceService.reconcileZeroResellingInvoices();
      expect(rec.reconciledCount).toBe(1);
      const refreshed = await resellerService.listResellingInvoices({ orderNo: 'YNR-2611-00059' });
      expect(refreshed.invoices.length).toBe(1);
      expect(refreshed.invoices[0].amount).toBe(8999700);
    });

    it('reconciles lifetimeEarnings = ₹3,750 on screenshot ledger (+2000, -1000 EARNING_RETURN, +2000, +600 REVERSED, +750 PENDING, -1000 PAID)', async () => {
      const regReseller = await Customer.create({
        name: 'Regression Reseller',
        email: 'reg.reseller@test.younora.com',
        phone: '9800009999',
        resellerStatus: 'APPROVED',
        resellerCode: 'RSL-REG-001',
      });
      const regToken = jwt.sign(
        { sub: regReseller._id.toString(), aud: TOKEN_AUDIENCE.CUSTOMER },
        env.JWT_ACCESS_SECRET,
        { expiresIn: '1h' }
      );

      await WalletTransaction.create([
        { reseller: regReseller._id, type: WALLET_TRANSACTION_TYPE.EARNING, amount: 200000, status: WALLET_TRANSACTION_STATUS.AVAILABLE, note: 'Order A' },
        { reseller: regReseller._id, type: WALLET_TRANSACTION_TYPE.EARNING_RETURN, amount: 100000, status: WALLET_TRANSACTION_STATUS.AVAILABLE, note: 'Partial return on Order A' },
        { reseller: regReseller._id, type: WALLET_TRANSACTION_TYPE.EARNING, amount: 200000, status: WALLET_TRANSACTION_STATUS.AVAILABLE, note: 'Order B' },
        { reseller: regReseller._id, type: WALLET_TRANSACTION_TYPE.EARNING, amount: 60000, status: WALLET_TRANSACTION_STATUS.REVERSED, note: 'RTO Order C' },
        { reseller: regReseller._id, type: WALLET_TRANSACTION_TYPE.EARNING, amount: 75000, status: WALLET_TRANSACTION_STATUS.PENDING, note: 'Hold Order D' },
        { reseller: regReseller._id, type: WALLET_TRANSACTION_TYPE.PAYOUT, amount: 100000, status: WALLET_TRANSACTION_STATUS.PAID, note: 'Settled payout' },
      ]);

      const [sfRes, crmRes] = await Promise.all([
        request(app).get('/api/v1/reseller/wallet').set('Authorization', `Bearer ${regToken}`),
        request(app).get(`/api/v1/admin/resellers/${regReseller._id}`).set('Authorization', `Bearer ${staffWithPayoutsToken}`),
      ]);

      expect(sfRes.status).toBe(200);
      expect(crmRes.status).toBe(200);

      const sfBal = sfRes.body.data.balances;
      const crmBal = crmRes.body.data.wallet;

      expect(sfBal).toEqual(crmBal);
      expect(sfBal.pendingBalance).toBe(75000);
      expect(sfBal.availableBalance).toBe(200000);
      expect(sfBal.withdrawableBalance).toBe(200000);
      expect(sfBal.lifetimeEarnings).toBe(375000);
      expect(sfBal.totalPaidOut).toBe(100000);
      expect(sfBal.reversedEarnings).toBe(160000);
    });
  });
});
