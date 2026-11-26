const Customer = require('../users/models/customer.model');
const ResellerShare = require('../pricing/models/resellerShare.model');
const WalletTransaction = require('./models/walletTransaction.model');
const PayoutRequest = require('./models/payoutRequest.model');
const Product = require('../catalog/models/product.model');
const Variant = require('../catalog/models/variant.model');
const Order = require('../orders/models/order.model');
const Invoice = require('../orders/models/invoice.model');
const Settings = require('../settings/models/settings.model');
const AppError = require('../../core/errors/appError');
const { generateResellerCode, generatePayoutNo } = require('../../core/utils/counters');
const { escapeRegex } = require('../../core/utils/regex');
const {
  encryptJson,
  decryptJson,
  maskPayoutDetails,
  generateRandomToken,
} = require('../../core/utils/crypto');
const {
  serializeResellingProductView,
  serializeOrderForReseller,
} = require('./resellingView');
const safeEventBus = require('../../core/events/eventBus');
const AuditService = require('../audit/audit.service');
const {
  RESELLER_STATUS,
  PRODUCT_STATUS,
  EVENT_NAMES,
  WALLET_TRANSACTION_TYPE,
  WALLET_TRANSACTION_STATUS,
  PAYOUT_STATUS,
  ORDER_STATUS,
  INVOICE_TYPE,
} = require('@younora/shared-constants');

class ResellerService {
  /**
   * Submit reseller onboarding application
   */
  async applyForReseller(customerId, { businessName, payoutDetails }) {
    const customer = await Customer.findById(customerId);
    if (!customer) {
      throw AppError.notFound('Customer not found');
    }

    if (customer.resellerStatus === RESELLER_STATUS.APPROVED) {
      throw AppError.badRequest('Customer is already an approved reseller');
    }

    if (customer.resellerStatus === RESELLER_STATUS.PENDING) {
      throw AppError.badRequest('Your reseller application is already pending review');
    }

    if (!businessName || typeof businessName !== 'string') {
      throw AppError.badRequest('Business name is required');
    }

    if (!payoutDetails || typeof payoutDetails !== 'object') {
      throw AppError.badRequest('Payout details (bank / UPI) are required');
    }

    // Encrypt sensitive banking and tax data at rest
    const encryptedPayoutDetails = encryptJson(payoutDetails);

    customer.resellerStatus = RESELLER_STATUS.PENDING;
    customer.resellerBusinessName = businessName.trim();
    customer.payoutDetails = encryptedPayoutDetails;
    await customer.save();

    safeEventBus.publish(EVENT_NAMES.RESELLER_APPLIED, {
      customerId: customer._id,
      name: customer.name,
      email: customer.email,
      phone: customer.phone,
      businessName: customer.resellerBusinessName,
    });

    return {
      resellerStatus: customer.resellerStatus,
      resellerBusinessName: customer.resellerBusinessName,
      message: 'Reseller application submitted successfully. We will notify you once approved.',
    };
  }

  /**
   * Customer-initiated reseller activation (Meesho model)
   */
  async activateReseller(customerId, { senderName } = {}) {
    const customer = await Customer.findById(customerId);
    if (!customer) {
      throw AppError.notFound('Customer not found');
    }

    if (customer.resellerStatus === RESELLER_STATUS.SUSPENDED) {
      throw AppError.forbidden('Your reseller account has been suspended. Please contact support.');
    }

    if (!customer.resellerCode) {
      customer.resellerCode = await generateResellerCode();
    }

    if (senderName && typeof senderName === 'string' && senderName.trim().length > 0) {
      customer.senderName = senderName.trim();
    }

    const wasAlreadyApproved = customer.resellerStatus === RESELLER_STATUS.APPROVED;
    customer.resellerStatus = RESELLER_STATUS.APPROVED;
    await customer.save();

    if (!wasAlreadyApproved) {
      safeEventBus.publish(EVENT_NAMES.RESELLER_ACTIVATED, {
        customerId: customer._id,
        resellerCode: customer.resellerCode,
        name: customer.name,
        email: customer.email,
        phone: customer.phone,
      });
    }

    return {
      resellerStatus: customer.resellerStatus,
      resellerCode: customer.resellerCode,
      senderName: customer.senderName || null,
      message: wasAlreadyApproved
        ? 'Reseller account is already active'
        : 'Reseller account activated successfully',
    };
  }

  /**
   * Public reselling configuration
   */
  async getPublicResellingSettings() {
    const settings = await Settings.getSettings();
    return {
      enabled: settings.reselling?.enabled ?? false,
      invoiceMode: settings.reselling?.invoiceMode ?? 'FINAL_PRICE',
      senderNameEnabled: settings.reselling?.senderNameEnabled ?? false,
      dailyOrderCap: settings.reselling?.dailyOrderCap ?? 30,
      holdDays: settings.reselling?.holdDays ?? 10,
      minPayout: settings.reselling?.minPayout ?? 50000,
      defaultMaxMarginPercent: settings.reselling?.defaultMaxMarginPercent ?? 40,
      prepaidDiscount: {
        enabled: settings.payments?.prepaidDiscount?.enabled ?? false,
        percent: settings.payments?.prepaidDiscount?.percent ?? 0,
        maxPaise: settings.payments?.prepaidDiscount?.maxPaise ?? null,
      },
    };
  }

  /**
   * Get reseller profile for the authenticated customer
   */
  async getResellerProfile(customerId) {
    const customer = await Customer.findById(customerId);
    if (!customer) {
      throw AppError.notFound('Customer not found');
    }

    const decrypted = decryptJson(customer.payoutDetails);
    const masked = maskPayoutDetails(decrypted);

    // Compute basic share stats
    const [totalShares, activeShares] = await Promise.all([
      ResellerShare.countDocuments({ reseller: customer._id }),
      ResellerShare.countDocuments({ reseller: customer._id, isActive: true }),
    ]);

    return {
      customerId: customer._id,
      name: customer.name,
      email: customer.email,
      phone: customer.phone,
      resellerStatus: customer.resellerStatus,
      isReseller: customer.isReseller,
      resellerCode: customer.resellerCode || null,
      resellerBusinessName: customer.resellerBusinessName || null,
      payoutDetails: masked,
      stats: {
        totalShares,
        activeShares,
      },
    };
  }

  /**
   * Update reseller profile details
   */
  async updateResellerProfile(customerId, { businessName, payoutDetails }) {
    const customer = await Customer.findById(customerId);
    if (!customer) {
      throw AppError.notFound('Customer not found');
    }

    if (businessName) {
      customer.resellerBusinessName = businessName.trim();
    }

    if (payoutDetails && typeof payoutDetails === 'object') {
      customer.payoutDetails = encryptJson(payoutDetails);
    }

    await customer.save();

    const decrypted = decryptJson(customer.payoutDetails);
    return {
      resellerStatus: customer.resellerStatus,
      resellerCode: customer.resellerCode,
      resellerBusinessName: customer.resellerBusinessName,
      payoutDetails: maskPayoutDetails(decrypted),
    };
  }

  /**
   * Admin: list resellers with filtering, search and pagination
   */
  async listResellers(query = {}) {
    const page = Math.max(1, parseInt(query.page || 1, 10));
    const limit = Math.min(100, Math.max(1, parseInt(query.limit || 20, 10)));
    const skip = (page - 1) * limit;

    const filter = {
      resellerStatus: { $ne: RESELLER_STATUS.NONE },
    };

    if (query.status) {
      filter.resellerStatus = query.status;
    }

    if (query.search) {
      const regex = new RegExp(escapeRegex(query.search.trim()), 'i');
      filter.$or = [
        { name: regex },
        { email: regex },
        { phone: regex },
        { resellerCode: regex },
        { resellerBusinessName: regex },
      ];
    }

    const [customers, total] = await Promise.all([
      Customer.find(filter)
        .select('name email phone resellerStatus resellerCode resellerBusinessName createdAt')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      Customer.countDocuments(filter),
    ]);

    return {
      resellers: customers,
      meta: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  /**
   * Admin: get reseller details with permission-based payout exposure
   */
  async getResellerDetails(resellerId, canViewSensitive = false) {
    const customer = await Customer.findById(resellerId);
    if (!customer) {
      throw AppError.notFound('Reseller not found');
    }

    const decrypted = decryptJson(customer.payoutDetails);
    const payoutDetails = canViewSensitive ? decrypted : maskPayoutDetails(decrypted);

    return {
      _id: customer._id,
      name: customer.name,
      email: customer.email,
      phone: customer.phone,
      resellerStatus: customer.resellerStatus,
      resellerCode: customer.resellerCode,
      resellerBusinessName: customer.resellerBusinessName,
      payoutDetails,
      createdAt: customer.createdAt,
    };
  }

  /**
   * Admin: approve reseller application
   */
  async approveReseller(resellerId, adminUser = null) {
    const customer = await Customer.findById(resellerId);
    if (!customer) {
      throw AppError.notFound('Reseller not found');
    }

    if (customer.resellerStatus === RESELLER_STATUS.APPROVED) {
      return customer;
    }

    const before = { resellerStatus: customer.resellerStatus, resellerCode: customer.resellerCode };

    if (!customer.resellerCode) {
      customer.resellerCode = await generateResellerCode();
    }

    customer.resellerStatus = RESELLER_STATUS.APPROVED;
    await customer.save();

    safeEventBus.publish(EVENT_NAMES.RESELLER_APPROVED, {
      customerId: customer._id,
      resellerCode: customer.resellerCode,
      name: customer.name,
      email: customer.email,
    });

    if (adminUser) {
      await AuditService.record({
        actor: adminUser,
        action: 'RESELLER_APPROVED',
        entity: 'Customer',
        entityId: customer._id,
        before,
        after: { resellerStatus: customer.resellerStatus, resellerCode: customer.resellerCode },
      });
    }

    return customer;
  }

  /**
   * Admin: reject reseller application
   */
  async rejectReseller(resellerId, reason = '', adminUser = null) {
    const customer = await Customer.findById(resellerId);
    if (!customer) {
      throw AppError.notFound('Reseller not found');
    }

    const before = { resellerStatus: customer.resellerStatus };
    customer.resellerStatus = RESELLER_STATUS.REJECTED;
    await customer.save();

    if (adminUser) {
      await AuditService.record({
        actor: adminUser,
        action: 'RESELLER_REJECTED',
        entity: 'Customer',
        entityId: customer._id,
        before,
        after: { resellerStatus: customer.resellerStatus, reason },
      });
    }

    return { success: true, resellerStatus: customer.resellerStatus, reason };
  }

  /**
   * Admin: suspend reseller account
   */
  async suspendReseller(resellerId, reason = '', adminUser = null) {
    const customer = await Customer.findById(resellerId);
    if (!customer) {
      throw AppError.notFound('Reseller not found');
    }

    const before = { resellerStatus: customer.resellerStatus };
    customer.resellerStatus = RESELLER_STATUS.SUSPENDED;
    await customer.save();

    // Deactivate all their active share links
    await ResellerShare.updateMany({ reseller: customer._id }, { isActive: false });

    if (adminUser) {
      await AuditService.record({
        actor: adminUser,
        action: 'RESELLER_SUSPENDED',
        entity: 'Customer',
        entityId: customer._id,
        before,
        after: { resellerStatus: customer.resellerStatus, reason },
      });
    }

    return { success: true, resellerStatus: customer.resellerStatus, reason };
  }

  /**
   * Admin: reactivate suspended reseller account
   */
  async reactivateReseller(resellerId, adminUser = null) {
    const customer = await Customer.findById(resellerId);
    if (!customer) {
      throw AppError.notFound('Reseller not found');
    }

    const before = { resellerStatus: customer.resellerStatus };
    customer.resellerStatus = RESELLER_STATUS.APPROVED;
    await customer.save();

    // Re-enable share links
    await ResellerShare.updateMany({ reseller: customer._id }, { isActive: true });

    if (adminUser) {
      await AuditService.record({
        actor: adminUser,
        action: 'RESELLER_REACTIVATED',
        entity: 'Customer',
        entityId: customer._id,
        before,
        after: { resellerStatus: customer.resellerStatus },
      });
    }

    return customer;
  }

  /**
   * Admin: verify or reject reseller KYC (PAN + Bank/UPI)
   */
  async updateResellerKyc(adminUser, resellerId, { status, reason = '' }) {
    if (status !== 'VERIFIED' && status !== 'REJECTED') {
      throw AppError.badRequest("KYC status must be either 'VERIFIED' or 'REJECTED'");
    }

    const customer = await Customer.findById(resellerId);
    if (!customer) {
      throw AppError.notFound('Reseller not found');
    }

    const before = {
      kycStatus: customer.kyc?.status,
      verifiedAt: customer.kyc?.verifiedAt,
      rejectedReason: customer.kyc?.rejectedReason,
    };

    if (!customer.kyc) {
      customer.kyc = {};
    }

    if (status === 'VERIFIED') {
      customer.kyc.status = 'VERIFIED';
      customer.kyc.verifiedAt = new Date();
      customer.kyc.rejectedReason = null;
    } else {
      customer.kyc.status = 'REJECTED';
      customer.kyc.rejectedReason = reason || 'KYC verification rejected';
    }

    await customer.save();

    const eventName =
      status === 'VERIFIED'
        ? EVENT_NAMES.RESELLER_KYC_VERIFIED
        : EVENT_NAMES.RESELLER_KYC_REJECTED;

    safeEventBus.publish(eventName, {
      customerId: customer._id,
      name: customer.name,
      email: customer.email,
      reason: customer.kyc.rejectedReason,
    });

    if (adminUser) {
      await AuditService.record({
        actor: adminUser,
        action: 'RESELLER_KYC_UPDATE',
        entity: 'Customer',
        entityId: customer._id,
        before,
        after: {
          kycStatus: customer.kyc.status,
          verifiedAt: customer.kyc.verifiedAt,
          rejectedReason: customer.kyc.rejectedReason,
        },
      });
    }

    return customer;
  }

  /**
   * Create or update personal reseller share link
   */
  async createShareLink(customerId, { productId, marginPerUnit }) {
    const customer = await Customer.findById(customerId);
    if (!customer) {
      throw AppError.notFound('Customer not found');
    }

    if (customer.resellerStatus !== RESELLER_STATUS.APPROVED) {
      throw AppError.forbidden('Only approved resellers can create share links');
    }

    const margin = parseInt(marginPerUnit, 10);
    if (!Number.isInteger(margin) || margin < 0) {
      throw AppError.badRequest('Margin per unit must be a positive integer in paise');
    }

    const product = await Product.findById(productId);
    if (!product || product.isDeleted || product.status !== PRODUCT_STATUS.ACTIVE) {
      throw AppError.badRequest('Product not found or not active');
    }

    if (product.resellingEnabled === false) {
      throw AppError.badRequest('Reselling is not enabled for this product');
    }

    const variants = await Variant.find({ product: productId, isActive: true });
    if (!variants || variants.length === 0) {
      throw AppError.badRequest('Product has no active variants');
    }

    const Category = require('../catalog/models/category.model');
    const settings = await Settings.getSettings();
    let maxPercent = settings.reselling?.defaultMaxMarginPercent || 40;

    if (product.category) {
      const category = await Category.findById(product.category).lean();
      if (category && typeof category.maxResellerMarginPercent === 'number') {
        maxPercent = category.maxResellerMarginPercent;
      }
    }
    if (typeof product.maxResellerMarginPercent === 'number') {
      maxPercent = product.maxResellerMarginPercent;
    }

    // Validate margin against all variants
    for (const v of variants) {
      const maxAllowedMargin = Math.floor(v.sellingPrice * (maxPercent / 100));
      if (margin > maxAllowedMargin) {
        throw AppError.badRequest(
          `Margin per unit exceeds the maximum allowed ${maxPercent}% limit on variant ${v.sku}`
        );
      }

      if (!settings.reselling?.priceMayExceedMrp) {
        if (v.sellingPrice + margin > v.mrp) {
          throw AppError.badRequest(
            `Selling price with margin exceeds MRP on variant ${v.sku}`
          );
        }
      }
    }

    let share = await ResellerShare.findOne({ reseller: customer._id, product: product._id });
    if (share) {
      share.marginPerUnit = margin;
      share.isActive = true;
      await share.save();
    } else {
      const token = generateRandomToken(8);
      share = await ResellerShare.create({
        reseller: customer._id,
        product: product._id,
        token,
        marginPerUnit: margin,
        isActive: true,
      });
    }

    return {
      shareId: share._id,
      shareUrl: `/s/${share.token}`,
      token: share.token,
      marginPerUnit: share.marginPerUnit,
      isActive: share.isActive,
      productId: product._id,
      productName: product.name,
    };
  }

  /**
   * List reseller's share links
   */
  async listShares(customerId, query = {}) {
    const page = Math.max(1, parseInt(query.page || 1, 10));
    const limit = Math.min(50, Math.max(1, parseInt(query.limit || 20, 10)));
    const skip = (page - 1) * limit;

    const filter = { reseller: customerId };
    if (query.active !== undefined) {
      filter.isActive = query.active === 'true';
    }

    const [shares, total] = await Promise.all([
      ResellerShare.find(filter)
        .populate('product', 'name slug colors priceRange status')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      ResellerShare.countDocuments(filter),
    ]);

    return {
      shares: shares.map((s) => ({
        _id: s._id,
        token: s.token,
        shareUrl: `/s/${s.token}`,
        marginPerUnit: s.marginPerUnit,
        isActive: s.isActive,
        clicks: s.clicks,
        ordersCount: s.ordersCount,
        product: s.product,
        createdAt: s.createdAt,
      })),
      meta: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  /**
   * Update margin or active status of a share link
   */
  async updateShare(customerId, shareId, { marginPerUnit, isActive }) {
    const share = await ResellerShare.findOne({ _id: shareId, reseller: customerId });
    if (!share) {
      throw AppError.notFound('Share link not found');
    }

    if (marginPerUnit !== undefined) {
      const margin = parseInt(marginPerUnit, 10);
      if (!Number.isInteger(margin) || margin < 0) {
        throw AppError.badRequest('Margin per unit must be a positive integer in paise');
      }

      const variants = await Variant.find({ product: share.product, isActive: true });
      const product = await Product.findById(share.product).lean();
      const Category = require('../catalog/models/category.model');
      const settings = await Settings.getSettings();
      let maxPercent = settings.reselling?.defaultMaxMarginPercent || 40;

      if (product?.category) {
        const category = await Category.findById(product.category).lean();
        if (category && typeof category.maxResellerMarginPercent === 'number') {
          maxPercent = category.maxResellerMarginPercent;
        }
      }
      if (product && typeof product.maxResellerMarginPercent === 'number') {
        maxPercent = product.maxResellerMarginPercent;
      }

      for (const v of variants) {
        const maxAllowed = Math.floor(v.sellingPrice * (maxPercent / 100));
        if (margin > maxAllowed) {
          throw AppError.badRequest(`Margin exceeds maximum allowed ${maxPercent}% limit`);
        }
        if (!settings.reselling?.priceMayExceedMrp && v.sellingPrice + margin > v.mrp) {
          throw AppError.badRequest('Selling price with margin cannot exceed MRP');
        }
      }

      share.marginPerUnit = margin;
    }

    if (isActive !== undefined) {
      share.isActive = Boolean(isActive);
    }

    await share.save();
    return share;
  }

  /**
   * Public buyer retrieval of a shared product link
   */
  async getPublicShare(token) {
    const share = await ResellerShare.findOne({ token: String(token).trim(), isActive: true })
      .populate('product')
      .populate('reseller');

    if (!share) {
      throw AppError.notFound('Shared product link not found or inactive');
    }

    if (share.reseller?.resellerStatus !== RESELLER_STATUS.APPROVED) {
      throw AppError.notFound('This shared link is no longer available');
    }

    const product = share.product;
    if (!product || product.isDeleted || product.status !== PRODUCT_STATUS.ACTIVE) {
      throw AppError.notFound('Product is currently unavailable');
    }

    // Increment click counter asynchronously
    share.clicks = (share.clicks || 0) + 1;
    await share.save().catch(() => {});

    const variants = await Variant.find({ product: product._id, isActive: true }).lean();

    const buyerView = serializeResellingProductView(
      product,
      variants,
      share.marginPerUnit,
      share.reseller
    );

    return {
      product: buyerView,
      shareToken: share.token,
    };
  }

  /**
   * Automatically records pending reseller earnings when a COD reselling order is delivered
   */
  async recordOrderDeliveryEarnings(orderId) {
    const order = await Order.findById(orderId);
    if (!order) return null;

    if (!order.reselling?.isResellerOrder || !order.reselling?.reseller) {
      return null;
    }

    // For prepaid reseller orders, marginStatus is OFFLINE -> zero wallet ledger rows
    if (order.reselling.marginStatus === 'OFFLINE') {
      return null;
    }

    if (order.status === ORDER_STATUS.CANCELLED || order.status === ORDER_STATUS.RTO) {
      return null;
    }

    const marginTotal =
      order.reselling.marginTotal ||
      (order.items || []).reduce(
        (sum, it) => sum + (it.marginPerUnit || 0) * (it.qty || 1),
        0
      );

    if (marginTotal <= 0) {
      return null;
    }

    const settings = await Settings.getSettings();
    const holdDays = settings.reselling?.holdDays ?? 10;
    const availableOn = new Date(Date.now() + holdDays * 86400000);

    const idempotencyKey = `earning-${order._id}`;

    const tx = await WalletTransaction.findOneAndUpdate(
      { idempotencyKey },
      {
        $setOnInsert: {
          reseller: order.reselling.reseller,
          type: WALLET_TRANSACTION_TYPE.EARNING,
          amount: marginTotal,
          status: WALLET_TRANSACTION_STATUS.PENDING,
          order: order._id,
          availableOn,
          note: `Commission for reselling order ${order.orderNo}`,
          idempotencyKey,
        },
      },
      { upsert: true, new: true }
    );

    order.reselling.marginStatus = 'PENDING';
    order.reselling.holdUntil = availableOn;
    await order.save();

    safeEventBus.publish(EVENT_NAMES.RESELLER_MARGIN_PENDING, {
      resellerId: order.reselling.reseller,
      orderId: order._id,
      orderNo: order.orderNo,
      amount: marginTotal,
      holdDays,
      availableOn,
      transactionId: tx._id,
    });

    if (order.reselling.share) {
      await ResellerShare.findByIdAndUpdate(order.reselling.share, {
        $inc: { ordersCount: 1 },
      }).catch(() => {});
    }

    return [tx];
  }

  /**
   * Computes dynamic wallet balances for a reseller without any stored mutable balance fields
   */
  async getWalletBalances(resellerId) {
    const transactions = await WalletTransaction.find({ reseller: resellerId }).lean();
    const pendingPayoutRequests = await PayoutRequest.find({
      reseller: resellerId,
      status: { $in: [PAYOUT_STATUS.REQUESTED, PAYOUT_STATUS.APPROVED] },
    }).lean();

    let pendingBalance = 0;
    let availableCredits = 0;
    let settledDebits = 0;
    let lifetimeEarnings = 0;
    let totalPaidOut = 0;

    for (const tx of transactions) {
      if (tx.type === WALLET_TRANSACTION_TYPE.EARNING) {
        if (tx.status === WALLET_TRANSACTION_STATUS.PENDING) {
          pendingBalance += tx.amount;
          lifetimeEarnings += tx.amount;
        } else if (tx.status === WALLET_TRANSACTION_STATUS.AVAILABLE) {
          availableCredits += tx.amount;
          lifetimeEarnings += tx.amount;
        } else if (tx.status === WALLET_TRANSACTION_STATUS.PAID) {
          lifetimeEarnings += tx.amount;
        }
      } else if (tx.type === WALLET_TRANSACTION_TYPE.ADJUSTMENT_CREDIT) {
        if (tx.status === WALLET_TRANSACTION_STATUS.AVAILABLE) {
          availableCredits += tx.amount;
        }
      } else if (tx.type === WALLET_TRANSACTION_TYPE.PAYOUT) {
        if (tx.status === WALLET_TRANSACTION_STATUS.PAID) {
          settledDebits += tx.amount;
          totalPaidOut += tx.amount;
        }
      } else if (
        tx.type === WALLET_TRANSACTION_TYPE.ADJUSTMENT_DEBIT ||
        (tx.type === WALLET_TRANSACTION_TYPE.EARNING_RETURN &&
          tx.status !== WALLET_TRANSACTION_STATUS.REVERSED)
      ) {
        settledDebits += tx.amount;
      }
    }

    const availableBalance = availableCredits - settledDebits;
    const requestedPayoutsBalance = pendingPayoutRequests.reduce(
      (sum, p) => sum + (p.amount || 0),
      0
    );
    const withdrawableBalance = Math.max(0, availableBalance - requestedPayoutsBalance);

    return {
      pendingBalance,
      availableBalance,
      withdrawableBalance,
      requestedPayoutsBalance,
      lifetimeEarnings,
      totalPaidOut,
    };
  }

  /**
   * Retrieves wallet transaction ledger with pagination
   */
  async getWalletLedger(resellerId, query = {}) {
    const page = Math.max(1, parseInt(query.page, 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(query.limit, 10) || 20));
    const skip = (page - 1) * limit;

    const filter = { reseller: resellerId };
    if (query.type) filter.type = query.type;
    if (query.status) filter.status = query.status;

    const [transactions, total, balances] = await Promise.all([
      WalletTransaction.find(filter)
        .populate('order', 'orderNo status createdAt')
        .populate('payoutRequest', 'payoutNo status')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      WalletTransaction.countDocuments(filter),
      this.getWalletBalances(resellerId),
    ]);

    return {
      balances,
      transactions,
      meta: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  /**
   * Admin: manual adjustment of reseller wallet (credit or debit)
   */
  async adjustWallet(adminUserId, resellerId, { type, amount, note }) {
    if (
      type !== WALLET_TRANSACTION_TYPE.ADJUSTMENT_CREDIT &&
      type !== WALLET_TRANSACTION_TYPE.ADJUSTMENT_DEBIT
    ) {
      throw AppError.badRequest('Invalid adjustment type. Must be ADJUSTMENT_CREDIT or ADJUSTMENT_DEBIT');
    }

    const amt = parseInt(amount, 10);
    if (!Number.isInteger(amt) || amt <= 0) {
      throw AppError.badRequest('Amount must be a positive integer in paise');
    }

    const customer = await Customer.findById(resellerId);
    if (!customer) {
      throw AppError.notFound('Reseller not found');
    }

    if (type === WALLET_TRANSACTION_TYPE.ADJUSTMENT_DEBIT) {
      const balances = await this.getWalletBalances(resellerId);
      if (balances.withdrawableBalance < amt) {
        throw AppError.badRequest('Reseller has insufficient withdrawable balance for this debit adjustment');
      }
    }

    const transaction = await WalletTransaction.create({
      reseller: resellerId,
      type,
      amount: amt,
      status: WALLET_TRANSACTION_STATUS.AVAILABLE,
      note: note || `Admin manual ${type.toLowerCase()}`,
      actor: adminUserId,
    });

    if (adminUserId) {
      await AuditService.record({
        actor: adminUserId,
        action: 'RESELLER_WALLET_ADJUSTED',
        entity: 'WalletTransaction',
        entityId: transaction._id,
        after: {
          resellerId,
          type,
          amount: amt,
          note: transaction.note,
        },
      });
    }

    const updatedBalances = await this.getWalletBalances(resellerId);
    return {
      transaction,
      balances: updatedBalances,
    };
  }

  /**
   * Reseller creates a payout request
   */
  async requestPayout(resellerId, { amount, notes }) {
    const customer = await Customer.findById(resellerId);
    if (!customer) {
      throw AppError.notFound('Customer not found');
    }

    if (customer.resellerStatus !== RESELLER_STATUS.APPROVED) {
      throw AppError.forbidden('Only approved resellers can request payouts');
    }

    // KYC check (PAN + Bank/UPI verified)
    if (customer.kyc?.status !== 'VERIFIED') {
      throw AppError.badRequest('KYC verification (PAN + Bank/UPI) is required before requesting a payout');
    }

    if (!customer.payoutDetails || Object.keys(customer.payoutDetails).length === 0) {
      throw AppError.badRequest('Please add and verify payout details before requesting a withdrawal');
    }

    // Atomic per-reseller lock to prevent concurrent TOCTOU payout requests
    const lockStaleBefore = new Date(Date.now() - 30000);
    const lockedCustomer = await Customer.findOneAndUpdate(
      {
        _id: customer._id,
        $or: [{ _payoutLockAt: null }, { _payoutLockAt: { $exists: false } }, { _payoutLockAt: { $lt: lockStaleBefore } }],
      },
      { $set: { _payoutLockAt: new Date() } },
      { new: true }
    );
    if (!lockedCustomer) {
      throw AppError.conflict('A payout request is already being processed. Please try again.');
    }

    try {
      // Guard: reject if open payout already exists
      const existingOpen = await PayoutRequest.findOne({
        reseller: customer._id,
        status: { $in: [PAYOUT_STATUS.REQUESTED, PAYOUT_STATUS.APPROVED] },
      });
      if (existingOpen) {
        throw AppError.badRequest(`You already have an open payout request (${existingOpen.payoutNo}) in ${existingOpen.status} status`);
      }

      const amt = parseInt(amount, 10);
      if (!Number.isInteger(amt) || amt <= 0) {
        throw AppError.badRequest('Payout amount must be a positive integer in paise');
      }

      const settings = await Settings.getSettings();
      const minPayout = settings.reselling?.minPayout ?? 50000;
      if (amt < minPayout) {
        throw AppError.badRequest(`Minimum payout withdrawal amount is ₹${(minPayout / 100).toFixed(2)}`);
      }

      const balances = await this.getWalletBalances(resellerId);
      if (balances.availableBalance <= 0 || balances.withdrawableBalance < amt) {
        throw AppError.badRequest(`Insufficient withdrawable balance (Available: ₹${(balances.withdrawableBalance / 100).toFixed(2)})`);
      }

      const decryptedPayoutDetails = decryptJson(customer.payoutDetails);
      const maskedDetails = maskPayoutDetails(decryptedPayoutDetails);

      const payoutNo = await generatePayoutNo();
      const payout = await PayoutRequest.create({
        payoutNo,
        reseller: customer._id,
        amount: amt,
        status: PAYOUT_STATUS.REQUESTED,
        accountSnapshot: maskedDetails,
        adminNote: notes || '',
      });

      safeEventBus.publish(EVENT_NAMES.PAYOUT_REQUESTED, {
        payoutId: payout._id,
        payoutNo: payout.payoutNo,
        resellerId: customer._id,
        amount: amt,
      });

      return payout;
    } finally {
      await Customer.updateOne({ _id: customer._id }, { $unset: { _payoutLockAt: 1 } }).catch(() => {});
    }
  }

  /**
   * Admin approves a payout request
   */
  async approvePayout(adminUserId, payoutId, { adminNote } = {}) {
    const payout = await PayoutRequest.findById(payoutId);
    if (!payout) {
      throw AppError.notFound('Payout request not found');
    }

    if (payout.status !== PAYOUT_STATUS.REQUESTED) {
      throw AppError.badRequest(`Payout request cannot be approved from ${payout.status} status`);
    }

    payout.status = PAYOUT_STATUS.APPROVED;
    payout.processedBy = adminUserId;
    if (adminNote) payout.adminNote = adminNote;
    await payout.save();

    safeEventBus.publish(EVENT_NAMES.PAYOUT_APPROVED, {
      payoutId: payout._id,
      payoutNo: payout.payoutNo,
      resellerId: payout.reseller,
      amount: payout.amount,
    });

    if (adminUserId) {
      await AuditService.record({
        actor: adminUserId,
        action: 'PAYOUT_APPROVED',
        entity: 'PayoutRequest',
        entityId: payout._id,
        after: {
          payoutNo: payout.payoutNo,
          resellerId: payout.reseller,
          amount: payout.amount,
          status: payout.status,
        },
      });
    }

    return payout;
  }

  /**
   * Export payout requests to CSV for bank batch transfer
   */
  async exportPayoutsCsv(query = {}) {
    const filter = {};
    if (query.status) filter.status = query.status;
    const payouts = await PayoutRequest.find(filter)
      .populate('reseller', 'name email phone resellerCode resellerBusinessName')
      .sort({ createdAt: -1 })
      .lean();

    const headers = [
      'Payout No',
      'Reseller Code',
      'Reseller Name',
      'Phone',
      'Email',
      'Amount (Rupees)',
      'Status',
      'Payment Mode',
      'UTR',
      'Bank / UPI Details',
      'Requested At',
      'Settled At',
    ];

    const rows = payouts.map((p) => {
      const snap = p.accountSnapshot || {};
      const bankDetails = snap.accountNumber
        ? `A/C: ${snap.accountNumber}, IFSC: ${snap.ifsc || ''}`
        : snap.upiId
        ? `UPI: ${snap.upiId}`
        : 'N/A';

      const resellerDisplayName =
        p.reseller?.resellerBusinessName || p.reseller?.name || '';

      const safeCsvCell = (raw) => {
        let s = String(raw ?? '');
        if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
        return `"${s.replace(/"/g, '""')}"`;
      };

      return [
        safeCsvCell(p.payoutNo),
        safeCsvCell(p.reseller?.resellerCode || ''),
        safeCsvCell(resellerDisplayName),
        safeCsvCell(p.reseller?.phone || ''),
        safeCsvCell(p.reseller?.email || ''),
        (p.amount / 100).toFixed(2),
        safeCsvCell(p.status),
        safeCsvCell(p.paymentMode || 'IMPS'),
        safeCsvCell(p.utr || ''),
        safeCsvCell(bankDetails),
        p.createdAt ? new Date(p.createdAt).toISOString() : '',
        p.settledAt ? new Date(p.settledAt).toISOString() : '',
      ].join(',');
    });

    return [headers.join(','), ...rows].join('\n');
  }

  /**
   * Reverse reseller margin on manual return / refund
   */
  async reverseMargin(order, returnedItems, returnNo, adminUser) {
    if (!order.reselling?.isResellerOrder || !order.reselling?.reseller) {
      return { isResellerOrder: false, amountReversed: 0 };
    }

    if (order.reselling.marginStatus === 'OFFLINE') {
      return { isResellerOrder: true, amountReversed: 0, note: 'Prepaid order margin was offline' };
    }

    let totalMarginToReverse = 0;
    for (const ret of returnedItems) {
      const orderItem = (order.items || []).find(
        (it) =>
          it._id?.toString() === ret.orderItem?.toString() ||
          it._id?.toString() === ret.orderItemId?.toString() ||
          it.variant?.toString() === ret.variantId?.toString()
      );
      if (orderItem && (orderItem.marginPerUnit || 0) > 0) {
        totalMarginToReverse += orderItem.marginPerUnit * (ret.returnQty || ret.qty || 1);
      }
    }

    const resellerReversalDoc = {
      isResellerOrder: true,
      reseller: order.reselling.reseller,
      amountReversed: 0,
      transactionId: null,
    };

    if (totalMarginToReverse <= 0) {
      return resellerReversalDoc;
    }

    const resellerId = order.reselling.reseller;

    const pendingEarning = await WalletTransaction.findOne({
      reseller: resellerId,
      order: order._id,
      type: WALLET_TRANSACTION_TYPE.EARNING,
      status: WALLET_TRANSACTION_STATUS.PENDING,
    });

    if (pendingEarning) {
      if (pendingEarning.amount <= totalMarginToReverse) {
        pendingEarning.status = WALLET_TRANSACTION_STATUS.REVERSED;
        pendingEarning.note += ` (Reversed via return ${returnNo})`;
        await pendingEarning.save();
        resellerReversalDoc.transactionId = pendingEarning._id;
        resellerReversalDoc.amountReversed = pendingEarning.amount;
        order.reselling.marginStatus = 'REVERSED';
        await order.save();
      } else {
        pendingEarning.amount -= totalMarginToReverse;
        pendingEarning.note += ` (Adjusted for return ${returnNo} -₹${totalMarginToReverse / 100})`;
        await pendingEarning.save();

        const revTx = await WalletTransaction.create({
          reseller: resellerId,
          type: WALLET_TRANSACTION_TYPE.EARNING_RETURN,
          amount: totalMarginToReverse,
          status: WALLET_TRANSACTION_STATUS.REVERSED,
          order: order._id,
          note: `Partial pending commission reversal (${returnNo})`,
          idempotencyKey: `return-rev-${returnNo}`,
          actor: adminUser?._id,
        });
        resellerReversalDoc.transactionId = revTx._id;
        resellerReversalDoc.amountReversed = totalMarginToReverse;
      }
    } else {
      const revTx = await WalletTransaction.create({
        reseller: resellerId,
        type: WALLET_TRANSACTION_TYPE.EARNING_RETURN,
        amount: totalMarginToReverse,
        status: WALLET_TRANSACTION_STATUS.AVAILABLE,
        order: order._id,
        note: `Commission reversed for return ${returnNo} (${order.orderNo})`,
        idempotencyKey: `return-rev-${returnNo}`,
        actor: adminUser?._id,
      });
      resellerReversalDoc.transactionId = revTx._id;
      resellerReversalDoc.amountReversed = totalMarginToReverse;
    }

    safeEventBus.publish(EVENT_NAMES.RESELLER_MARGIN_REVERSED, {
      resellerId,
      orderId: order._id,
      orderNo: order.orderNo,
      amountReversed: resellerReversalDoc.amountReversed,
      returnNo,
    });

    return resellerReversalDoc;
  }

  /**
   * List payout requests (supports both reseller self-view and admin view)
   */
  async listPayoutRequests(query = {}, resellerId = null) {
    const page = Math.max(1, parseInt(query.page, 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(query.limit, 10) || 20));
    const skip = (page - 1) * limit;

    const filter = {};
    if (resellerId) {
      filter.reseller = resellerId;
    } else if (query.resellerId) {
      filter.reseller = query.resellerId;
    }
    if (query.status) {
      filter.status = query.status;
    }

    const [payouts, total] = await Promise.all([
      PayoutRequest.find(filter)
        .populate('reseller', 'name email phone resellerCode resellerBusinessName')
        .populate('processedBy', 'name email')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      PayoutRequest.countDocuments(filter),
    ]);

    return {
      payouts,
      meta: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  /**
   * Admin marks payout request as paid (settled offline)
   */
  async markPayoutPaid(adminUserId, payoutId, { utr, paymentMode = 'IMPS', adminNote }) {
    const payout = await PayoutRequest.findById(payoutId);
    if (!payout) {
      throw AppError.notFound('Payout request not found');
    }

    if (payout.status !== PAYOUT_STATUS.REQUESTED && payout.status !== PAYOUT_STATUS.APPROVED) {
      throw AppError.badRequest(`Payout request is already ${payout.status}`);
    }

    payout.status = PAYOUT_STATUS.PAID;
    payout.utr = utr ? String(utr).trim() : null;
    payout.paymentMode = paymentMode || 'IMPS';
    payout.settledAt = new Date();
    payout.processedBy = adminUserId;
    if (adminNote) payout.adminNote = adminNote;
    await payout.save();

    // Write negative payout ledger entry
    await WalletTransaction.create({
      reseller: payout.reseller,
      type: WALLET_TRANSACTION_TYPE.PAYOUT,
      amount: payout.amount,
      status: WALLET_TRANSACTION_STATUS.PAID,
      payoutRequest: payout._id,
      note: `Payout settled ${payout.payoutNo} (UTR: ${payout.utr || 'OFFLINE'})`,
      actor: adminUserId,
    });

    safeEventBus.publish(EVENT_NAMES.PAYOUT_PAID, {
      payoutId: payout._id,
      payoutNo: payout.payoutNo,
      resellerId: payout.reseller,
      amount: payout.amount,
      utr: payout.utr,
    });

    if (adminUserId) {
      await AuditService.record({
        actor: adminUserId,
        action: 'PAYOUT_PAID',
        entity: 'PayoutRequest',
        entityId: payout._id,
        after: {
          payoutNo: payout.payoutNo,
          resellerId: payout.reseller,
          amount: payout.amount,
          utr: payout.utr,
          status: payout.status,
        },
      });
    }

    return payout;
  }

  /**
   * Admin rejects payout request
   */
  async rejectPayout(adminUserId, payoutId, { reason }) {
    const payout = await PayoutRequest.findById(payoutId);
    if (!payout) {
      throw AppError.notFound('Payout request not found');
    }

    if (payout.status !== PAYOUT_STATUS.REQUESTED && payout.status !== PAYOUT_STATUS.APPROVED) {
      throw AppError.badRequest(`Payout request is already ${payout.status}`);
    }

    payout.status = PAYOUT_STATUS.REJECTED;
    payout.adminNote = reason || 'Rejected by administrator';
    payout.processedBy = adminUserId;
    payout.settledAt = new Date();
    await payout.save();

    safeEventBus.publish(EVENT_NAMES.PAYOUT_REJECTED, {
      payoutId: payout._id,
      payoutNo: payout.payoutNo,
      resellerId: payout.reseller,
      amount: payout.amount,
      reason: payout.adminNote,
    });

    if (adminUserId) {
      await AuditService.record({
        actor: adminUserId,
        action: 'PAYOUT_REJECTED',
        entity: 'PayoutRequest',
        entityId: payout._id,
        after: {
          payoutNo: payout.payoutNo,
          resellerId: payout.reseller,
          amount: payout.amount,
          reason: payout.adminNote,
          status: payout.status,
        },
      });
    }

    return payout;
  }

  /**
   * Reseller orders view with masked buyer data and privacy leak protection (§9.7)
   */
  async getResellerOrders(resellerId, query = {}) {
    const page = Math.max(1, parseInt(query.page, 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(query.limit, 10) || 20));
    const skip = (page - 1) * limit;

    const filter = {
      'reselling.reseller': resellerId,
      status: { $ne: 'PENDING_PAYMENT' },
      $nor: [
        {
          'payment.method': 'ONLINE',
          'payment.status': { $in: ['PENDING', 'FAILED'] },
        },
      ],
    };
    if (query.status) filter.status = query.status;

    const [orders, total] = await Promise.all([
      Order.find(filter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      Order.countDocuments(filter),
    ]);

    const serializedOrders = orders.map((o) => serializeOrderForReseller(o));

    return {
      orders: serializedOrders,
      meta: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  /**
   * Admin CRM view for all reselling orders
   */
  async getAdminResellingOrders(query = {}) {
    const page = Math.max(1, parseInt(query.page, 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(query.limit, 10) || 20));
    const skip = (page - 1) * limit;

    const filter = {
      'reselling.isResellerOrder': true,
      status: { $ne: 'PENDING_PAYMENT' },
      $nor: [
        {
          'payment.method': 'ONLINE',
          'payment.status': { $in: ['PENDING', 'FAILED'] },
        },
      ],
    };
    if (query.status) filter.status = query.status;
    if (query.resellerId) filter['reselling.reseller'] = query.resellerId;

    const [orders, total] = await Promise.all([
      Order.find(filter)
        .populate('reselling.reseller', 'name email phone resellerCode resellerBusinessName')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      Order.countDocuments(filter),
    ]);

    return {
      orders,
      meta: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  /**
   * Admin CRM view for all reselling invoices
   */
  async listResellingInvoices(query = {}) {
    const page = Math.max(1, parseInt(query.page, 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(query.limit, 10) || 20));
    const skip = (page - 1) * limit;

    const filter = { type: INVOICE_TYPE.RESELLING };
    if (query.orderNo) filter.orderNo = query.orderNo;

    const [invoices, total] = await Promise.all([
      Invoice.find(filter)
        .populate('order', 'orderNo status reselling')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      Invoice.countDocuments(filter),
    ]);

    return {
      invoices,
      meta: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    };
  }
}

module.exports = new ResellerService();
module.exports.ResellerService = ResellerService;
