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
const { withTransaction } = require('../../core/db/transaction');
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

const BANK_ACCOUNT_REGEX = /^\d{9,18}$/;
const IFSC_REGEX = /^[A-Z]{4}0[A-Z0-9]{6}$/;
const UPI_REGEX = /^[a-zA-Z0-9._-]{2,256}@[a-zA-Z0-9.-]{2,64}$/;

/**
 * Validates, normalizes, and merges Bank / UPI payout details.
 * Allows saving Bank, UPI, or both; requires at least one valid method.
 */
function validateAndNormalizePayoutDetails(incoming, existing = {}) {
  if (!incoming || typeof incoming !== 'object') {
    throw AppError.badRequest('Payout details (bank or UPI) are required');
  }

  const base = existing && typeof existing === 'object' ? { ...existing } : {};
  const next = { ...base };

  // Bank fields: update if any bank field is supplied
  const hasBankInput =
    incoming.accountHolderName !== undefined ||
    incoming.accountNumber !== undefined ||
    incoming.confirmAccountNumber !== undefined ||
    incoming.ifsc !== undefined ||
    incoming.ifscCode !== undefined ||
    incoming.bankName !== undefined;

  if (hasBankInput) {
    const holder =
      incoming.accountHolderName !== undefined
        ? String(incoming.accountHolderName || '').trim()
        : String(base.accountHolderName || '').trim();
    const rawAcc =
      incoming.accountNumber !== undefined
        ? String(incoming.accountNumber || '').replace(/\s+/g, '')
        : String(base.accountNumber || '').replace(/\s+/g, '');
    const rawIfsc =
      incoming.ifsc !== undefined || incoming.ifscCode !== undefined
        ? String(incoming.ifsc ?? incoming.ifscCode ?? '').trim().toUpperCase()
        : String(base.ifsc || base.ifscCode || '').trim().toUpperCase();
    const bankName =
      incoming.bankName !== undefined
        ? String(incoming.bankName || '').trim()
        : String(base.bankName || '').trim();

    if (incoming.clearBank === true) {
      delete next.accountHolderName;
      delete next.accountNumber;
      delete next.ifsc;
      delete next.ifscCode;
      delete next.bankName;
    } else if (holder || rawAcc || rawIfsc) {
      if (!holder || holder.length < 2) {
        throw AppError.badRequest('Valid account holder name is required');
      }
      if (!BANK_ACCOUNT_REGEX.test(rawAcc)) {
        throw AppError.badRequest('Bank account number must be 9 to 18 digits');
      }
      if (
        incoming.confirmAccountNumber !== undefined &&
        String(incoming.confirmAccountNumber || '').replace(/\s+/g, '') !== rawAcc
      ) {
        throw AppError.badRequest('Account number and confirm account number do not match');
      }
      if (!IFSC_REGEX.test(rawIfsc)) {
        throw AppError.badRequest('Valid 11-character IFSC code is required (e.g., HDFC0001234)');
      }
      next.accountHolderName = holder;
      next.accountNumber = rawAcc;
      next.ifsc = rawIfsc;
      next.ifscCode = rawIfsc;
      if (bankName) {
        next.bankName = bankName;
      } else {
        delete next.bankName;
      }
    }
  }

  // UPI field
  if (incoming.clearUpi === true) {
    delete next.upiId;
  } else if (incoming.upiId !== undefined) {
    const upi = String(incoming.upiId || '').trim();
    if (upi) {
      if (!UPI_REGEX.test(upi)) {
        throw AppError.badRequest('Valid UPI ID is required (e.g., name@okhdfcbank)');
      }
      next.upiId = upi;
    } else {
      delete next.upiId;
    }
  }

  const hasBank = Boolean(next.accountNumber && (next.ifsc || next.ifscCode));
  const hasUpi = Boolean(next.upiId);
  if (!hasBank && !hasUpi) {
    throw AppError.badRequest('Please provide at least one valid payout method (Bank account or UPI ID)');
  }

  return next;
}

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
    const hasBankDetails = Boolean(decrypted?.accountNumber && (decrypted?.ifsc || decrypted?.ifscCode));
    const hasUpiDetails = Boolean(decrypted?.upiId);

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
      hasBankDetails,
      hasUpiDetails,
      hasPayoutDetails: hasBankDetails || hasUpiDetails,
      stats: {
        totalShares,
        activeShares,
      },
    };
  }

  /**
   * Update reseller profile details
   */
  async updateResellerProfile(customerId, { businessName, senderName, payoutDetails }) {
    const customer = await Customer.findById(customerId);
    if (!customer) {
      throw AppError.notFound('Customer not found');
    }

    if (businessName !== undefined && typeof businessName === 'string' && businessName.trim()) {
      customer.resellerBusinessName = businessName.trim();
    }

    if (senderName !== undefined && typeof senderName === 'string' && senderName.trim()) {
      customer.senderName = senderName.trim();
    }

    if (payoutDetails && typeof payoutDetails === 'object') {
      const existingDecrypted = decryptJson(customer.payoutDetails) || {};
      const normalized = validateAndNormalizePayoutDetails(payoutDetails, existingDecrypted);
      customer.payoutDetails = encryptJson(normalized);
    }

    await customer.save();

    const decrypted = decryptJson(customer.payoutDetails);
    const hasBankDetails = Boolean(decrypted?.accountNumber && (decrypted?.ifsc || decrypted?.ifscCode));
    const hasUpiDetails = Boolean(decrypted?.upiId);
    return {
      resellerStatus: customer.resellerStatus,
      resellerCode: customer.resellerCode,
      resellerBusinessName: customer.resellerBusinessName,
      senderName: customer.senderName || null,
      payoutDetails: maskPayoutDetails(decrypted),
      hasBankDetails,
      hasUpiDetails,
      hasPayoutDetails: hasBankDetails || hasUpiDetails,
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

    const baseResellerFilter = { resellerStatus: { $ne: RESELLER_STATUS.NONE } };

    const [customers, total, totalPartners, pendingCount, activeCount, suspendedCount, earningsAgg, earningReturnAgg, expectedOrdersAgg] = await Promise.all([
      Customer.find(filter)
        .select('name email phone resellerStatus resellerCode resellerBusinessName createdAt')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      Customer.countDocuments(filter),
      Customer.countDocuments(baseResellerFilter),
      Customer.countDocuments({ resellerStatus: RESELLER_STATUS.PENDING }),
      Customer.countDocuments({ resellerStatus: RESELLER_STATUS.APPROVED }),
      Customer.countDocuments({ resellerStatus: RESELLER_STATUS.SUSPENDED }),
      WalletTransaction.aggregate([
        {
          $match: {
            type: WALLET_TRANSACTION_TYPE.EARNING,
            status: {
              $in: [
                WALLET_TRANSACTION_STATUS.PENDING,
                WALLET_TRANSACTION_STATUS.AVAILABLE,
                WALLET_TRANSACTION_STATUS.PAID,
              ],
            },
          },
        },
        { $group: { _id: null, total: { $sum: '$amount' } } },
      ]),
      WalletTransaction.aggregate([
        {
          $match: {
            type: WALLET_TRANSACTION_TYPE.EARNING_RETURN,
            status: { $ne: WALLET_TRANSACTION_STATUS.REVERSED },
          },
        },
        { $group: { _id: null, total: { $sum: '$amount' } } },
      ]),
      Order.aggregate([
        {
          $match: {
            'reselling.reseller': { $ne: null },
            status: {
              $nin: [
                ORDER_STATUS.PENDING_PAYMENT,
                ORDER_STATUS.CANCELLED,
                ORDER_STATUS.RTO,
                ORDER_STATUS.RETURNED,
                ORDER_STATUS.DELIVERED,
                ORDER_STATUS.COMPLETED,
              ],
            },
            $nor: [
              {
                'payment.method': 'ONLINE',
                'payment.status': { $in: ['PENDING', 'FAILED'] },
              },
            ],
            'reselling.marginStatus': {
              $nin: ['AVAILABLE', 'PAID', 'REVERSED', 'CANCELLED', 'OFFLINE'],
            },
          },
        },
        { $group: { _id: null, total: { $sum: '$reselling.marginTotal' } } },
      ]),
    ]);

    const walletList = await Promise.all(
      customers.map((c) => this.getWalletBalances(c._id))
    );

    const enrichedResellers = customers.map((c, idx) => ({
      ...c,
      businessName: c.resellerBusinessName || c.name,
      wallet: walletList[idx],
    }));

    return {
      resellers: enrichedResellers,
      meta: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
        stats: {
          totalPartners,
          pendingCount,
          activeCount,
          suspendedCount,
          cumulativeMarginEarned: Math.max(
            0,
            (earningsAgg[0]?.total || 0) - (earningReturnAgg[0]?.total || 0)
          ),
          cumulativeExpectedMargin: expectedOrdersAgg[0]?.total || 0,
        },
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

    const [wallet, rawLedger, rawOrders, payouts] = await Promise.all([
      this.getWalletBalances(customer._id),
      WalletTransaction.find({ reseller: customer._id })
        .populate('order', 'orderNo')
        .sort({ createdAt: -1 })
        .limit(50)
        .lean(),
      Order.find({
        'reselling.reseller': customer._id,
        status: { $ne: 'PENDING_PAYMENT' },
        $nor: [
          {
            'payment.method': 'ONLINE',
            'payment.status': { $in: ['PENDING', 'FAILED'] },
          },
        ],
      })
        .sort({ createdAt: -1 })
        .limit(50)
        .lean(),
      PayoutRequest.find({ reseller: customer._id })
        .sort({ createdAt: -1 })
        .limit(50)
        .lean(),
    ]);

    const ledger = rawLedger.map((tx) => ({
      ...tx,
      orderNo: tx.order?.orderNo || null,
    }));

    const orders = rawOrders.map((ord) => ({
      ...ord,
      orderStatus: ord.status,
      wholesaleTotal: ord.pricing?.grandTotal || ord.reselling?.baseAmount || 0,
      resellerMarginTotal: ord.reselling?.marginTotal || 0,
      marginStatus: ord.reselling?.marginStatus || 'PENDING',
    }));

    return {
      _id: customer._id,
      name: customer.name,
      email: customer.email,
      phone: customer.phone,
      resellerStatus: customer.resellerStatus,
      resellerCode: customer.resellerCode,
      resellerBusinessName: customer.resellerBusinessName,
      businessName: customer.resellerBusinessName || customer.name,
      kyc: customer.kyc || { status: 'PENDING' },
      payoutDetails,
      createdAt: customer.createdAt,
      wallet,
      ledger,
      orders,
      payouts,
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
   * Idempotent reconciliation for eligible delivered reseller orders missing an EARNING wallet transaction
   */
  async reconcileMissingDeliveryEarnings(resellerId = null, actor = null) {
    const filter = {
      'reselling.isResellerOrder': true,
      'reselling.reseller': resellerId ? resellerId : { $ne: null },
      'reselling.marginTotal': { $gt: 0 },
      'reselling.marginStatus': { $nin: ['OFFLINE', 'REVERSED', 'CANCELLED'] },
      status: { $in: [ORDER_STATUS.DELIVERED, ORDER_STATUS.COMPLETED] },
    };

    const deliveredOrders = await Order.find(filter).select('_id orderNo reselling payment status').lean();
    let reconciledCount = 0;

    for (const ord of deliveredOrders) {
      const idempotencyKey = `earning-${ord._id}`;
      const exists = await WalletTransaction.exists({ idempotencyKey });
      if (exists) continue;

      if (ord.payment?.method === 'COD' && ord.payment?.status === 'COD_PENDING') {
        continue;
      }

      const created = await this.recordOrderDeliveryEarnings(ord._id);
      if (created && created.length > 0) {
        reconciledCount += 1;
        await AuditService.record({
          actor: actor?._id || null,
          action: 'RESELLER_EARNING_RECONCILED',
          entity: 'Order',
          entityId: ord._id,
          after: {
            orderNo: ord.orderNo,
            resellerId: ord.reselling.reseller,
            amount: ord.reselling.marginTotal,
          },
        }).catch(() => {});
      }
    }

    return { reconciledCount };
  }

  /**
   * Computes dynamic wallet balances for a reseller without any stored mutable balance fields
   */
  async getWalletBalances(resellerId, session = null) {
    const txQuery = WalletTransaction.find({ reseller: resellerId });
    const payoutQuery = PayoutRequest.find({
      reseller: resellerId,
      status: { $in: [PAYOUT_STATUS.REQUESTED, PAYOUT_STATUS.APPROVED] },
    });
    const expectedOrderQuery = Order.find({
      'reselling.reseller': resellerId,
      status: {
        $nin: [
          ORDER_STATUS.PENDING_PAYMENT,
          ORDER_STATUS.CANCELLED,
          ORDER_STATUS.RTO,
          ORDER_STATUS.RETURNED,
          ORDER_STATUS.DELIVERED,
          ORDER_STATUS.COMPLETED,
        ],
      },
      $nor: [
        {
          'payment.method': 'ONLINE',
          'payment.status': { $in: ['PENDING', 'FAILED'] },
        },
      ],
      'reselling.marginStatus': {
        $nin: ['AVAILABLE', 'PAID', 'REVERSED', 'CANCELLED', 'OFFLINE'],
      },
    }).select('reselling.marginTotal');

    if (session) {
      txQuery.session(session);
      payoutQuery.session(session);
      expectedOrderQuery.session(session);
    }
    const [transactions, pendingPayoutRequests, expectedOrders] = await Promise.all([
      txQuery.lean(),
      payoutQuery.lean(),
      expectedOrderQuery.lean(),
    ]);

    const earningOrderIds = new Set(
      transactions
        .filter((t) => t.type === WALLET_TRANSACTION_TYPE.EARNING && t.order)
        .map((t) => String(t.order))
    );

    const expectedMargin = expectedOrders.reduce((sum, ord) => {
      if (earningOrderIds.has(String(ord._id))) return sum;
      return sum + (ord.reselling?.marginTotal || 0);
    }, 0);

    let pendingBalance = 0;
    let availableCredits = 0;
    let settledDebits = 0;
    let lifetimeEarnings = 0;
    let totalPaidOut = 0;
    let reversedEarnings = 0;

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
        } else if (tx.status === WALLET_TRANSACTION_STATUS.REVERSED) {
          reversedEarnings += tx.amount;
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
      } else if (tx.type === WALLET_TRANSACTION_TYPE.ADJUSTMENT_DEBIT) {
        settledDebits += tx.amount;
      } else if (tx.type === WALLET_TRANSACTION_TYPE.EARNING_RETURN) {
        reversedEarnings += tx.amount;
        if (tx.status !== WALLET_TRANSACTION_STATUS.REVERSED) {
          settledDebits += tx.amount;
          lifetimeEarnings -= tx.amount;
        }
      }
    }

    lifetimeEarnings = Math.max(0, lifetimeEarnings);

    const availableBalance = availableCredits - settledDebits;
    const requestedPayoutsBalance = pendingPayoutRequests.reduce(
      (sum, p) => sum + (p.amount || 0),
      0
    );
    const withdrawableBalance = Math.max(0, availableBalance - requestedPayoutsBalance);

    return {
      expectedMargin,
      expectedBalance: expectedMargin,
      pendingBalance,
      availableBalance,
      reservedBalance: requestedPayoutsBalance,
      withdrawableBalance,
      requestedPayoutsBalance,
      lifetimeEarnings,
      totalPaidOut,
      reversedEarnings,
      totalEarned: lifetimeEarnings,
      totalWithdrawn: totalPaidOut,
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
   * Reseller creates a payout request (no KYC required; Bank or UPI required)
   */
  async requestPayout(resellerId, { amount, payoutMethod, notes }) {
    const customer = await Customer.findById(resellerId);
    if (!customer) {
      throw AppError.notFound('Customer not found');
    }

    if (customer.resellerStatus !== RESELLER_STATUS.APPROVED) {
      throw AppError.forbidden('Only approved resellers can request payouts');
    }

    const decryptedPayoutDetails = decryptJson(customer.payoutDetails);
    const hasBank = Boolean(
      decryptedPayoutDetails?.accountNumber &&
        (decryptedPayoutDetails?.ifsc || decryptedPayoutDetails?.ifscCode)
    );
    const hasUpi = Boolean(decryptedPayoutDetails?.upiId);

    if (!hasBank && !hasUpi) {
      throw AppError.badRequest('Please add bank account or UPI payout details before requesting a withdrawal');
    }

    let selectedMethod = payoutMethod ? String(payoutMethod).trim().toUpperCase() : null;
    if (selectedMethod) {
      if (selectedMethod !== 'BANK' && selectedMethod !== 'UPI') {
        throw AppError.badRequest('payoutMethod must be BANK or UPI');
      }
      if (selectedMethod === 'BANK' && !hasBank) {
        throw AppError.badRequest('Bank account details are not configured on your profile');
      }
      if (selectedMethod === 'UPI' && !hasUpi) {
        throw AppError.badRequest('UPI ID is not configured on your profile');
      }
    } else {
      selectedMethod = hasBank ? 'BANK' : 'UPI';
    }

    const selectedRawSnapshot =
      selectedMethod === 'BANK'
        ? {
            accountHolderName: decryptedPayoutDetails.accountHolderName || customer.name,
            accountNumber: decryptedPayoutDetails.accountNumber,
            ifsc: decryptedPayoutDetails.ifsc || decryptedPayoutDetails.ifscCode,
            ifscCode: decryptedPayoutDetails.ifsc || decryptedPayoutDetails.ifscCode,
            ...(decryptedPayoutDetails.bankName ? { bankName: decryptedPayoutDetails.bankName } : {}),
          }
        : {
            upiId: decryptedPayoutDetails.upiId,
          };

    const maskedDetails = maskPayoutDetails(selectedRawSnapshot);
    const encryptedSnapshot = encryptJson(selectedRawSnapshot);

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
      const amt = parseInt(amount, 10);
      if (!Number.isInteger(amt) || amt <= 0) {
        throw AppError.badRequest('Payout amount must be a positive integer in paise');
      }

      const settings = await Settings.getSettings();
      const minPayout = settings.reselling?.minPayout ?? 50000;
      if (amt < minPayout) {
        throw AppError.badRequest(`Minimum payout withdrawal amount is ₹${(minPayout / 100).toFixed(2)}`);
      }

      const payout = await withTransaction(async (session) => {
        const balances = await this.getWalletBalances(resellerId, session);
        if (balances.availableBalance <= 0 || balances.withdrawableBalance < amt) {
          throw AppError.badRequest(
            `Insufficient withdrawable balance (Available: ₹${(balances.withdrawableBalance / 100).toFixed(2)})`
          );
        }

        const payoutNo = await generatePayoutNo();
        const created = await PayoutRequest.create(
          [
            {
              payoutNo,
              reseller: customer._id,
              amount: amt,
              status: PAYOUT_STATUS.REQUESTED,
              payoutMethod: selectedMethod,
              accountSnapshot: maskedDetails,
              encryptedAccountSnapshot: encryptedSnapshot,
              resellerNote: notes ? String(notes).trim() : '',
              adminNote: '',
            },
          ],
          { session }
        );
        return created[0];
      });

      safeEventBus.publish(EVENT_NAMES.PAYOUT_REQUESTED, {
        payoutId: payout._id,
        payoutNo: payout.payoutNo,
        resellerId: customer._id,
        amount: amt,
        payoutMethod: selectedMethod,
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
   * Admin: get full payout request details with RBAC-gated destination snapshot & audit log
   */
  async getPayoutDetailsForAdmin(adminUser, payoutId, canViewSensitive = false) {
    const payout = await PayoutRequest.findById(payoutId)
      .select('+encryptedAccountSnapshot')
      .populate('reseller', 'name email phone resellerCode resellerBusinessName resellerStatus')
      .populate('processedBy', 'name email')
      .lean();

    if (!payout) {
      throw AppError.notFound('Payout request not found');
    }

    const resellerId = payout.reseller?._id || payout.reseller;
    let destinationDetails = payout.accountSnapshot || {};
    if (canViewSensitive && payout.encryptedAccountSnapshot) {
      const decrypted = decryptJson(payout.encryptedAccountSnapshot);
      if (decrypted) {
        destinationDetails = decrypted;
      }
    }

    const [balances, previousPayouts, recentTransactions] = await Promise.all([
      this.getWalletBalances(resellerId),
      PayoutRequest.find({ reseller: resellerId, _id: { $ne: payout._id } })
        .sort({ createdAt: -1 })
        .limit(10)
        .lean(),
      WalletTransaction.find({ reseller: resellerId })
        .populate('order', 'orderNo status')
        .populate('payoutRequest', 'payoutNo status')
        .sort({ createdAt: -1 })
        .limit(15)
        .lean(),
    ]);

    if (adminUser) {
      await AuditService.record({
        actor: adminUser,
        action: 'PAYOUT_DETAIL_VIEWED',
        entity: 'PayoutRequest',
        entityId: payout._id,
        after: {
          payoutNo: payout.payoutNo,
          resellerId,
          sensitiveViewed: Boolean(canViewSensitive),
        },
      });
    }

    const { encryptedAccountSnapshot: _enc, ...safePayout } = payout;
    return {
      payout: safePayout,
      destinationDetails,
      canViewSensitive: Boolean(canViewSensitive),
      balances,
      previousPayouts,
      recentTransactions,
    };
  }

  /**
   * Admin marks payout request as paid (settled offline)
   */
  async markPayoutPaid(
    adminUserId,
    payoutId,
    { utr, transactionId, utrNumber, paymentMode = 'IMPS', adminNote, adminComment, note }
  ) {
    const effectiveUtr = String(utr || transactionId || utrNumber || '').trim();
    if (!effectiveUtr) {
      throw AppError.badRequest('Transaction ID / UTR reference is required before marking payout as paid');
    }

    const normalizedMode = String(paymentMode || 'IMPS').trim().toUpperCase();
    const allowedModes = ['IMPS', 'NEFT', 'RTGS', 'UPI'];
    if (!allowedModes.includes(normalizedMode)) {
      throw AppError.badRequest(`Invalid paymentMode. Allowed values: ${allowedModes.join(', ')}`);
    }

    const effectiveNote = String(adminNote || adminComment || note || '').trim();

    const payout = await withTransaction(async (session) => {
      const doc = await PayoutRequest.findById(payoutId).session(session);
      if (!doc) {
        throw AppError.notFound('Payout request not found');
      }

      if (doc.status !== PAYOUT_STATUS.REQUESTED && doc.status !== PAYOUT_STATUS.APPROVED) {
        throw AppError.badRequest(`Payout request is already ${doc.status}`);
      }

      doc.status = PAYOUT_STATUS.PAID;
      doc.utr = effectiveUtr;
      doc.paymentMode = normalizedMode;
      doc.settledAt = new Date();
      doc.processedBy = adminUserId;
      if (effectiveNote) doc.adminNote = effectiveNote;
      await doc.save({ session });

      await WalletTransaction.findOneAndUpdate(
        { idempotencyKey: `payout-${doc._id}` },
        {
          $setOnInsert: {
            reseller: doc.reseller,
            type: WALLET_TRANSACTION_TYPE.PAYOUT,
            amount: doc.amount,
            status: WALLET_TRANSACTION_STATUS.PAID,
            payoutRequest: doc._id,
            note: `Payout settled ${doc.payoutNo} (${normalizedMode} UTR: ${effectiveUtr})`,
            idempotencyKey: `payout-${doc._id}`,
            actor: adminUserId,
          },
        },
        { upsert: true, new: true, session }
      );

      return doc;
    });

    safeEventBus.publish(EVENT_NAMES.PAYOUT_PAID, {
      payoutId: payout._id,
      payoutNo: payout.payoutNo,
      resellerId: payout.reseller,
      amount: payout.amount,
      utr: payout.utr,
      paymentMode: payout.paymentMode,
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
          paymentMode: payout.paymentMode,
          adminNote: payout.adminNote,
          status: payout.status,
        },
      });
    }

    return payout;
  }

  /**
   * Admin rejects payout request
   */
  async rejectPayout(adminUserId, payoutId, { reason, adminComment, adminNote, note } = {}) {
    const effectiveReason = String(reason || adminComment || adminNote || note || '').trim();
    if (!effectiveReason) {
      throw AppError.badRequest('A rejection reason is required');
    }

    const payout = await withTransaction(async (session) => {
      const doc = await PayoutRequest.findById(payoutId).session(session);
      if (!doc) {
        throw AppError.notFound('Payout request not found');
      }

      if (doc.status !== PAYOUT_STATUS.REQUESTED && doc.status !== PAYOUT_STATUS.APPROVED) {
        throw AppError.badRequest(`Payout request is already ${doc.status}`);
      }

      doc.status = PAYOUT_STATUS.REJECTED;
      doc.adminNote = effectiveReason;
      doc.processedBy = adminUserId;
      doc.settledAt = new Date();
      await doc.save({ session });
      return doc;
    });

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
      $or: [
        { 'reselling.isResellerOrder': true },
        { 'reselling.reseller': { $ne: null } },
      ],
      status: { $ne: 'PENDING_PAYMENT' },
      $nor: [
        {
          'payment.method': 'ONLINE',
          'payment.status': { $in: ['PENDING', 'FAILED'] },
        },
      ],
    };
    if (query.status) filter.status = query.status;
    if (query.marginStatus) filter['reselling.marginStatus'] = query.marginStatus;
    if (query.resellerId) filter['reselling.reseller'] = query.resellerId;
    if (query.search && String(query.search).trim()) {
      const regex = new RegExp(escapeRegex(String(query.search).trim()), 'i');
      filter.$and = [
        {
          $or: [
            { orderNo: regex },
            { 'shippingAddress.name': regex },
            { 'shippingAddress.city': regex },
          ],
        },
      ];
    }

    const [rawOrders, total] = await Promise.all([
      Order.find(filter)
        .populate('reselling.reseller', 'name email phone resellerCode resellerBusinessName')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      Order.countDocuments(filter),
    ]);

    const orders = rawOrders.map((ord) => ({
      ...ord,
      orderStatus: ord.status,
      reseller: ord.reselling?.reseller || null,
      wholesaleTotal: ord.pricing?.grandTotal || ord.reselling?.baseAmount || 0,
      resellerMarginTotal: ord.reselling?.marginTotal || 0,
      marginStatus: ord.reselling?.marginStatus || 'PENDING',
    }));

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
    if (query.search && String(query.search).trim()) {
      const regex = new RegExp(escapeRegex(String(query.search).trim()), 'i');
      filter.$or = [
        { number: regex },
        { orderNo: regex },
        { 'issuedTo.name': regex },
      ];
    }

    const [rawInvoices, total] = await Promise.all([
      Invoice.find(filter)
        .populate({
          path: 'order',
          select: 'orderNo status pricing shippingAddress reselling',
          populate: {
            path: 'reselling.reseller',
            select: 'name email phone resellerCode resellerBusinessName',
          },
        })
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      Invoice.countDocuments(filter),
    ]);

    const invoices = rawInvoices.map((inv) => {
      const resellerDoc =
        inv.order?.reselling?.reseller && typeof inv.order.reselling.reseller === 'object'
          ? inv.order.reselling.reseller
          : null;
      const amount =
        inv.totals?.grandTotal && inv.totals.grandTotal > 0
          ? inv.totals.grandTotal
          : inv.order?.pricing?.finalPrice ||
            inv.order?.reselling?.buyerAmount ||
            inv.order?.pricing?.grandTotal ||
            0;

      return {
        ...inv,
        amount,
        grandTotal: amount,
        reseller: resellerDoc
          ? {
              ...resellerDoc,
              businessName: resellerDoc.resellerBusinessName || resellerDoc.name,
            }
          : null,
        resellerName: resellerDoc?.resellerBusinessName || resellerDoc?.name || null,
        resellerCode: resellerDoc?.resellerCode || null,
        buyerName: inv.issuedTo?.name || inv.order?.shippingAddress?.name || 'Customer',
        buyer: inv.issuedTo || inv.order?.shippingAddress || null,
      };
    });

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
