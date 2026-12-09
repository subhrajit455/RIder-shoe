const mongoose = require('mongoose');
const Order = require('../orders/models/order.model');
const Payment = require('../payments/models/payment.model');
const Cart = require('../cart/models/cart.model');
const Product = require('../catalog/models/product.model');
const Variant = require('../catalog/models/variant.model');
const ResellerShare = require('../pricing/models/resellerShare.model');
const Settings = require('../settings/models/settings.model');
const couponService = require('../pricing/coupon.service');
const { calculatePriceBreakup } = require('../pricing/pricing.engine');
const fifoService = require('../inventory/fifo.service');
const razorpayService = require('../payments/razorpay.service');
const invoiceService = require('../orders/invoice.service');
const jobRunner = require('../../core/jobs');
const { generateOrderNo } = require('../../core/utils/counters');
const { escapeRegex } = require('../../core/utils/regex');
const { env, isThirdPartyShippingEnabled } = require('../../config/env');
const eventBus = require('../../core/events/eventBus');
const AppError = require('../../core/errors/appError');
const logger = require('../../core/logger');
const {
  ORDER_STATUS,
  PAYMENT_METHOD,
  PAYMENT_STATUS,
  ORDER_SOURCE,
  ORDER_ITEM_STATUS,
  PRODUCT_STATUS,
  EVENT_NAMES,
} = require('@younora/shared-constants');

class CheckoutService {
  /**
   * Robust variant resolver: resolves by ObjectId, SKU, ProductId, or product slug
   */
  async resolveVariant(variantIdentifier) {
    if (!variantIdentifier) return null;
    const strId = String(variantIdentifier).trim();
    const isObjectId = mongoose.Types.ObjectId.isValid(strId);

    // 1. Direct lookup by _id or sku
    let variant = await Variant.findOne({
      $or: [
        ...(isObjectId ? [{ _id: strId }] : []),
        { sku: strId },
      ],
      isActive: true,
    })
      .populate('product')
      .lean();

    if (variant) return variant;

    // 2. Lookup by product _id
    if (isObjectId) {
      variant = await Variant.findOne({ product: strId, isActive: true })
        .populate('product')
        .lean();
      if (variant) return variant;
    }

    // 3. Lookup by product slug
    const matchedProd = await Product.findOne({
      $or: [
        { slug: strId.toLowerCase() },
        { name: new RegExp(`^${escapeRegex(strId)}$`, 'i') },
      ],
      status: 'ACTIVE',
      isDeleted: false,
    }).lean();

    if (matchedProd) {
      variant = await Variant.findOne({ product: matchedProd._id, isActive: true })
        .populate('product')
        .lean();
      if (variant) return variant;
    }

    // 4. Fallback: partial SKU match
    const cleanAlpha = strId.replace(/[^a-zA-Z0-9_-]/g, '');
    if (cleanAlpha.length >= 3) {
      variant = await Variant.findOne({
        sku: new RegExp(cleanAlpha, 'i'),
        isActive: true,
      })
        .populate('product')
        .lean();
      if (variant) return variant;
    }

    return null;
  }

  /**
   * Previews checkout calculations and validates stock without committing any reservations.
   */
  async previewCheckout({ customer = null, _guestToken = null, body = {} }) {
    const customerId = customer?._id || null;
    if (!customerId) {
      throw AppError.unauthorized('Customer authentication is required to preview checkout');
    }
    const paymentMethod = body.paymentMethod || PAYMENT_METHOD.ONLINE;
    const settings = await Settings.getSettings();

    // 1. Resolve line items: from body or from cart
    let lineItems = [];
    let shareToken = body.shareToken || null;
    let couponCode = body.couponCode || null;

    if (body.items && Array.isArray(body.items) && body.items.length > 0) {
      lineItems = body.items;
    } else {
      // Guest lookup disabled:
      // const cart = await Cart.findOne(
      //   customerId ? { customer: customerId } : { guestToken }
      // ).lean();
      const cart = await Cart.findOne({ customer: customerId }).lean();

      if (!cart || !cart.items || cart.items.length === 0) {
        throw AppError.badRequest('Your cart is empty');
      }
      lineItems = cart.items.map((i) => ({ variantId: i.variant, qty: i.qty }));
      if (!shareToken && cart.shareToken) shareToken = cart.shareToken;
      if (!couponCode && cart.couponCode) couponCode = cart.couponCode;
    }

    const variantIds = lineItems.map((i) => i.variantId).filter(Boolean);
    const objectIds = variantIds.filter((id) => mongoose.Types.ObjectId.isValid(String(id)));
    const skuList = variantIds.map((id) => String(id));

    const variants = await Variant.find({
      $or: [
        ...(objectIds.length ? [{ _id: { $in: objectIds } }] : []),
        { sku: { $in: skuList } },
      ],
      isActive: true,
    })
      .populate('product')
      .lean();

    const variantMap = new Map();
    variants.forEach((v) => {
      variantMap.set(v._id.toString(), v);
      if (v.sku) variantMap.set(v.sku, v);
    });

    const pricingEngineItems = [];
    const populatedItems = [];
    const warnings = [];

    for (const item of lineItems) {
      let variant = variantMap.get(item.variantId.toString());
      if (!variant) {
        variant = await this.resolveVariant(item.variantId);
      }
      if (!variant) {
        throw AppError.badRequest(`Variant ${item.variantId} not found`);
      }

      const product = variant.product;
      if (!product || product.isDeleted || product.status !== PRODUCT_STATUS.ACTIVE) {
        throw AppError.badRequest(`Product '${product ? product.name : item.variantId}' is not active`);
      }

      const availableStock = Math.max(0, variant.stock || 0);
      if (availableStock <= 0) {
        warnings.push(`'${product.name} (${variant.color?.name || ''} - ${variant.size})' is currently out of stock.`);
      } else if (item.qty > availableStock) {
        warnings.push(`Only ${availableStock} units of '${product.name} (${variant.color?.name || ''} - ${variant.size})' remain in stock.`);
      }

      populatedItems.push({
        variant: {
          _id: variant._id,
          sku: variant.sku,
          color: variant.color,
          size: variant.size,
          mrp: variant.mrp,
          sellingPrice: variant.sellingPrice,
        },
        product: {
          _id: product._id,
          name: product.name,
          slug: product.slug,
          brand: product.brand,
          category: product.category,
        },
        qty: item.qty,
        availableStock,
        isAvailable: availableStock > 0 && availableStock >= item.qty,
        isOutOfStock: availableStock <= 0,
      });

      pricingEngineItems.push({
        variantId: variant._id,
        productId: product._id,
        categoryId: product.category,
        qty: item.qty,
        baseSellingPrice: variant.sellingPrice,
        mrp: variant.mrp,
        gstPercent: product.gstPercent ?? 0,
        resellingEnabled: product.resellingEnabled !== false,
      });
    }

    // 2. Validate reseller (Meesho-style or legacy share)
    let resellerInput = null;
    if (body.reseller && body.reseller.enabled === true) {
      if (!customerId) {
        throw AppError.badRequest('Must be a registered customer to preview a reselling order');
      }
      if (customer?.resellerStatus !== 'APPROVED') {
        throw AppError.badRequest('Reseller account is not active or approved');
      }
      resellerInput = {
        enabled: true,
        finalPrice: body.reseller.finalPrice,
        resellerId: customerId.toString(),
        resellerStatus: customer.resellerStatus,
      };
    }

    let resellerShareData = null;
    if (shareToken) {
      const share = await ResellerShare.findOne({ token: shareToken, isActive: true })
        .populate('reseller')
        .lean();
      if (share && share.reseller) {
        const resellerId = share.reseller._id?.toString() || share.reseller.toString();
        const resellerPhone = share.reseller.phone ? String(share.reseller.phone).trim() : null;
        const resellerEmail = share.reseller.email ? String(share.reseller.email).trim().toLowerCase() : null;

        const buyerId = customerId ? customerId.toString() : null;
        const buyerPhone = customer?.phone ? String(customer.phone).trim() : null;
        const buyerEmail = customer?.email ? String(customer.email).trim().toLowerCase() : null;

        const isSelfPurchase =
          (buyerId && buyerId === resellerId) ||
          (buyerPhone && resellerPhone && buyerPhone === resellerPhone) ||
          (buyerEmail && resellerEmail && buyerEmail === resellerEmail);

        if (isSelfPurchase) {
          warnings.push('Resellers cannot purchase through their own share links; commission ignored.');
        } else {
          resellerShareData = {
            token: share.token,
            resellerStatus: share.reseller?.resellerStatus || 'PENDING',
            isActive: share.isActive,
            marginPerUnit: share.marginPerUnit,
            productId: share.product?.toString(),
          };
        }
      }
    }

    // 3. Validate coupon
    let validatedCoupon = null;
    if (couponCode) {
      try {
        validatedCoupon = await couponService.validateCouponForCart(couponCode, {
          customerId,
          paymentMethod,
        });
      } catch (couponErr) {
        warnings.push(`Coupon '${couponCode}' cannot be applied: ${couponErr.message}`);
      }
    }

    // 4. Calculate price breakup
    const deliveryAddress = body.shippingAddress || {};
    let customShippingRate = null;
    if (deliveryAddress.pincode) {
      try {
        const ShippingPrice = require('../shipping/models/shippingPrice.model');
        const pinRate = await ShippingPrice.findOne({
          pincode: String(deliveryAddress.pincode).trim(),
          isActive: true,
        }).lean();
        if (pinRate && typeof pinRate.price === 'number') {
          customShippingRate = pinRate.price;
        }
      } catch {
        // Fallback silently to settings default flatFee
      }
    }

    const isCodAdvanceRequired = settings.payments?.codAdvanceRequired !== false;
    const effectiveCodAdvancePercent = isCodAdvanceRequired ? body.codAdvancePercent : null;

    const pricing = calculatePriceBreakup({
      items: pricingEngineItems,
      reseller: resellerInput,
      resellerShare: resellerShareData,
      coupon: validatedCoupon,
      deliveryAddress: {
        stateCode: deliveryAddress.stateCode || settings.store?.stateCode || '07',
        pincode: deliveryAddress.pincode,
      },
      paymentMethod,
      codAdvancePercent: effectiveCodAdvancePercent,
      shippingFeeOverride: customShippingRate,
      settings,
    });

    if (pricing.warnings && pricing.warnings.length > 0) {
      warnings.push(...pricing.warnings);
    }

    return {
      items: populatedItems,
      pricing,
      shippingAddress: body.shippingAddress || null,
      paymentMethod,
      warnings: Array.from(new Set(warnings)),
    };
  }

  /**
   * Places an order atomically, reserves inventory via FIFO batches, and creates payment intent
   */
  async placeOrder({ customer = null, _guestToken = null, body = {} }) {
    const customerId = customer?._id || null;
    const { idempotencyKey } = body;

    // 1. Check idempotency: deduplicate existing order
    if (idempotencyKey) {
      const existingOrder = await Order.findOne({ idempotencyKey })
        .populate('invoices')
        .lean();
      if (existingOrder) {
        logger.info({ orderNo: existingOrder.orderNo, idempotencyKey }, 'Returning existing idempotent order');
        return {
          order: existingOrder,
          isDuplicate: true,
        };
      }
    }

    // 2. Customer authentication check: mandatory account creation/registration before checkout
    if (!customerId) {
      throw AppError.unauthorized('Customer authentication required to place an order. Please log in or register.');
    }
    const guestInfo = null;

    const shippingAddress = body.shippingAddress;
    if (!shippingAddress || !shippingAddress.name || !shippingAddress.line1 || !shippingAddress.pincode) {
      throw AppError.badRequest('Valid shipping address is required');
    }
    const billingAddress = body.billingAddress || shippingAddress;
    const paymentMethod = body.paymentMethod || PAYMENT_METHOD.ONLINE;
    const settings = await Settings.getSettings();

    // Validate COD availability against store settings
    if (paymentMethod === PAYMENT_METHOD.COD && settings.payments?.codEnabled === false) {
      throw AppError.badRequest('Cash on Delivery is currently disabled by store settings');
    }

    // 3. Resolve line items
    let lineItems = [];
    let shareToken = body.shareToken || null;
    let couponCode = body.couponCode || null;

    let cartDoc = null;
    if (body.items && Array.isArray(body.items) && body.items.length > 0) {
      lineItems = body.items;
    } else {
      // Guest lookup disabled:
      // cartDoc = await Cart.findOne(
      //   customerId ? { customer: customerId } : { guestToken }
      // );
      cartDoc = await Cart.findOne({ customer: customerId });
      if (!cartDoc || !cartDoc.items || cartDoc.items.length === 0) {
        throw AppError.badRequest('Your cart is empty');
      }
      lineItems = cartDoc.items.map((i) => ({ variantId: i.variant, qty: i.qty }));
      if (!shareToken && cartDoc.shareToken) shareToken = cartDoc.shareToken;
      if (!couponCode && cartDoc.couponCode) couponCode = cartDoc.couponCode;
    }

    // 4. Load all variants and products
    const variantIds = lineItems.map((i) => i.variantId).filter(Boolean);
    const objectIds = variantIds.filter((id) => mongoose.Types.ObjectId.isValid(String(id)));
    const skuList = variantIds.map((id) => String(id));

    const variants = await Variant.find({
      $or: [
        ...(objectIds.length ? [{ _id: { $in: objectIds } }] : []),
        { sku: { $in: skuList } },
      ],
      isActive: true,
    })
      .populate('product')
      .lean();

    const variantMap = new Map();
    variants.forEach((v) => {
      variantMap.set(v._id.toString(), v);
      if (v.sku) variantMap.set(v.sku, v);
    });

    const pricingEngineItems = [];
    for (const item of lineItems) {
      let variant = variantMap.get(item.variantId.toString());
      if (!variant) {
        variant = await this.resolveVariant(item.variantId);
      }
      if (!variant) throw AppError.badRequest(`Variant ${item.variantId} not found`);
      const product = variant.product;
      if (!product || product.isDeleted || product.status !== PRODUCT_STATUS.ACTIVE) {
        throw AppError.badRequest(`Product '${product ? product.name : item.variantId}' is not active`);
      }

      const availableStock = Math.max(0, variant.stock || 0);
      if (availableStock <= 0) {
        throw AppError.conflict(
          `Stock reservation failed: insufficient stock. '${product.name} (${variant.color?.name || ''} - ${variant.size})' is currently out of stock`
        );
      }
      if (item.qty > availableStock) {
        throw AppError.conflict(
          `Stock reservation failed: insufficient stock. Only ${availableStock} ${availableStock === 1 ? 'unit is' : 'units are'} available in stock for '${product.name} (${variant.color?.name || ''} - ${variant.size})'`
        );
      }

      pricingEngineItems.push({
        variantId: variant._id,
        productId: product._id,
        categoryId: product.category,
        qty: item.qty,
        baseSellingPrice: variant.sellingPrice,
        mrp: variant.mrp,
        gstPercent: product.gstPercent ?? 0,
        resellingEnabled: product.resellingEnabled !== false,
      });
    }

    // 5. Validate reseller (Meesho-style or legacy share)
    let resellerInput = null;
    if (body.reseller && body.reseller.enabled === true) {
      if (!customerId) {
        throw AppError.badRequest('Must be a registered customer to place a reselling order');
      }
      if (customer?.resellerStatus !== 'APPROVED') {
        throw AppError.badRequest('Reseller account is not active or approved');
      }

      // Check daily order cap (IST boundary)
      const dailyCap = settings.reselling?.dailyOrderCap || 30;
      const now = new Date();
      const istOffsetMs = 5.5 * 60 * 60 * 1000;
      const istTime = new Date(now.getTime() + istOffsetMs);
      istTime.setUTCHours(0, 0, 0, 0);
      const startOfTodayUtc = new Date(istTime.getTime() - istOffsetMs);

      const ordersToday = await Order.countDocuments({
        'reselling.reseller': customerId,
        createdAt: { $gte: startOfTodayUtc },
      });
      if (ordersToday >= dailyCap) {
        throw AppError.tooManyRequests(`Daily reselling order limit (${dailyCap}) reached for today`);
      }

      resellerInput = {
        enabled: true,
        finalPrice: body.reseller.finalPrice,
        resellerId: customerId.toString(),
        resellerStatus: customer.resellerStatus,
      };
    }

    let resellerShareData = null;
    let resellerShareDoc = null;
    if (shareToken) {
      resellerShareDoc = await ResellerShare.findOne({ token: shareToken, isActive: true })
        .populate('reseller')
        .lean();
      if (resellerShareDoc && resellerShareDoc.reseller) {
        const resellerId = resellerShareDoc.reseller._id?.toString() || resellerShareDoc.reseller.toString();
        const resellerPhone = resellerShareDoc.reseller.phone ? String(resellerShareDoc.reseller.phone).trim() : null;
        const resellerEmail = resellerShareDoc.reseller.email ? String(resellerShareDoc.reseller.email).trim().toLowerCase() : null;

        const buyerId = customerId ? customerId.toString() : null;
        const buyerPhone = shippingAddress.phone ? String(shippingAddress.phone).trim() : (customer?.phone ? String(customer.phone).trim() : null);
        const buyerEmail = customer?.email ? String(customer.email).trim().toLowerCase() : (guestInfo?.email ? String(guestInfo.email).trim().toLowerCase() : null);

        const isSelfPurchase =
          (buyerId && buyerId === resellerId) ||
          (buyerPhone && resellerPhone && buyerPhone === resellerPhone) ||
          (buyerEmail && resellerEmail && buyerEmail === resellerEmail);

        if (isSelfPurchase) {
          throw AppError.badRequest('Resellers cannot purchase through their own share links');
        }

        resellerShareData = {
          token: resellerShareDoc.token,
          resellerStatus: resellerShareDoc.reseller?.resellerStatus || 'PENDING',
          isActive: resellerShareDoc.isActive,
          marginPerUnit: resellerShareDoc.marginPerUnit,
          productId: resellerShareDoc.product?.toString(),
        };
      }
    }

    // 6. Validate coupon
    let validatedCoupon = null;
    if (couponCode) {
      validatedCoupon = await couponService.validateCouponForCart(couponCode, {
        customerId,
        paymentMethod,
      });
    }

    // 7. Calculate server-authoritative price breakup
    let customShippingRate = null;
    if (shippingAddress.pincode) {
      try {
        const ShippingPrice = require('../shipping/models/shippingPrice.model');
        const pinRate = await ShippingPrice.findOne({
          pincode: String(shippingAddress.pincode).trim(),
          isActive: true,
        }).lean();
        if (pinRate && typeof pinRate.price === 'number') {
          customShippingRate = pinRate.price;
        }
      } catch {
        // Fallback silently to settings default flatFee
      }
    }

    const isCodAdvanceRequired = settings.payments?.codAdvanceRequired !== false;
    const effectiveCodAdvancePercent = isCodAdvanceRequired ? body.codAdvancePercent : null;

    const pricing = calculatePriceBreakup({
      items: pricingEngineItems,
      reseller: resellerInput,
      resellerShare: resellerShareData,
      coupon: validatedCoupon,
      deliveryAddress: {
        stateCode: shippingAddress.stateCode || settings.store?.stateCode || '07',
        pincode: shippingAddress.pincode,
      },
      paymentMethod,
      codAdvancePercent: effectiveCodAdvancePercent,
      shippingFeeOverride: customShippingRate,
      settings,
    });

    // 8. Generate atomic order number
    const orderNo = await generateOrderNo();

    // 9. Reserve inventory via FIFO batches (with automatic compensation on failure)
    const reservedBatchRecords = [];
    try {
      for (const item of lineItems) {
        const resolvedVariant = variantMap.get(item.variantId.toString()) || variantMap.get(String(item.variantId));
        const targetVariantId = resolvedVariant?._id || item.variantId;
        const reservation = await fifoService.reserveStock({
          variantId: targetVariantId,
          qty: item.qty,
          refType: 'ORDER',
          refId: orderNo,
          actor: customerId,
          note: `Checkout order reservation ${orderNo}`,
        });

        reservedBatchRecords.push({
          variantId: targetVariantId,
          allocations: reservation.allocations,
        });
      }
    } catch (reserveErr) {
      // Rollback any successfully reserved items
      logger.warn({ orderNo, err: reserveErr.message }, 'Checkout reservation failed. Releasing stock.');
      for (const record of reservedBatchRecords) {
        await fifoService.releaseReservation({
          variantId: record.variantId,
          allocations: record.allocations,
          refType: 'ORDER',
          refId: orderNo,
          note: `Rollback failed checkout ${orderNo}`,
        }).catch(() => {});
      }
      throw AppError.conflict(`Stock reservation failed: ${reserveErr.message}`);
    }

    // 10. Assemble order item snapshots
    // If a line was allocated across multiple batches, we map each batch split
    const orderItems = [];
    const pricingLineMap = new Map();
    pricing.items.forEach((pItem) => {
      pricingLineMap.set(pItem.variantId.toString(), pItem);
    });

    for (const record of reservedBatchRecords) {
      const variant = variantMap.get(record.variantId.toString());
      const product = variant.product;
      const pLine = pricingLineMap.get(record.variantId.toString());

      // Get first image for color
      let itemImage = null;
      if (product.colors && Array.isArray(product.colors)) {
        const colorMatch = product.colors.find(
          (c) => c.name.toLowerCase() === (variant.color?.name || '').toLowerCase()
        );
        if (colorMatch && colorMatch.images && colorMatch.images.length > 0) {
          itemImage = colorMatch.images[0].url;
        } else if (product.colors[0]?.images?.[0]) {
          itemImage = product.colors[0].images[0].url;
        }
      }

      for (const alloc of record.allocations) {
        const splitRatio = alloc.qty / pLine.qty;
        const splitTaxable = Math.round((pLine.taxableValue || 0) * splitRatio);
        const splitGst = Math.round((pLine.gstAmount || 0) * splitRatio);
        const splitDiscount = Math.round((pLine.itemDiscount || pLine.discount || 0) * splitRatio);
        const splitLineTotal = pLine.effectiveSellingPrice * alloc.qty;

        orderItems.push({
          product: product._id,
          variant: variant._id,
          name: product.name,
          sku: variant.sku,
          color: variant.color,
          size: variant.size,
          image: itemImage,
          hsnCode: product.hsnCode || '',
          gstPercent: product.gstPercent ?? 0,
          batchNo: alloc.batchNo,
          batch: alloc.batchId,
          mrp: variant.mrp,
          baseSellingPrice: variant.sellingPrice,
          marginPerUnit: pLine.marginPerUnit || 0,
          sellingPrice: pLine.effectiveSellingPrice,
          resalePrice: pLine.resalePrice || null,
          qty: alloc.qty,
          discount: splitDiscount,
          taxableValue: splitTaxable,
          gstAmount: splitGst,
          lineTotal: splitLineTotal,
          itemStatus: ORDER_ITEM_STATUS.ACTIVE,
        });
      }
    }

    // 11. Create Order document
    const isOnline = paymentMethod === PAYMENT_METHOD.ONLINE;
    const isCodWithAdvance = paymentMethod === PAYMENT_METHOD.COD && Boolean(pricing.payableNow && pricing.payableNow > 0);
    const requiresOnlinePayment = isOnline || isCodWithAdvance;

    const initialStatus = requiresOnlinePayment ? ORDER_STATUS.PENDING_PAYMENT : ORDER_STATUS.CONFIRMED;
    const initialPaymentStatus = requiresOnlinePayment ? PAYMENT_STATUS.PENDING : PAYMENT_STATUS.COD_PENDING;

    const orderDoc = new Order({
      orderNo,
      customer: customerId,
      guest: guestInfo,
      items: orderItems,
      shippingAddress,
      billingAddress,
      pricing: {
        itemsTotal: pricing.itemsTotal,
        discount: pricing.discount,
        couponCode: pricing.couponCode,
        couponDiscount: pricing.discount,
        taxableAmount: pricing.taxableAmount,
        gstTotal: pricing.gstTotal,
        shippingFee: pricing.shippingFee,
        codFee: pricing.codFee,
        prepaidDiscount: pricing.prepaidDiscount || 0,
        finalPrice: pricing.finalPrice || null,
        payableNow: pricing.payableNow ?? pricing.grandTotal,
        codCollectAmount: pricing.codCollectAmount ?? (paymentMethod === PAYMENT_METHOD.COD ? pricing.grandTotal : 0),
        roundOff: pricing.roundOff,
        grandTotal: pricing.grandTotal,
      },
      payment: {
        method: paymentMethod,
        status: initialPaymentStatus,
        paidAt: null,
      },
      paidAmount: 0,
      dueAmount: isOnline
        ? (pricing.finalPrice || pricing.grandTotal)
        : (requiresOnlinePayment
            ? (pricing.finalPrice || pricing.grandTotal)
            : (pricing.codCollectAmount ?? pricing.grandTotal)),
      status: initialStatus,
      statusHistory: [
        {
          status: initialStatus,
          at: new Date(),
          by: {
            id: customerId,
            role: 'CUSTOMER',
            name: customer.name,
          },
          note: isOnline
            ? 'Order placed, awaiting online payment'
            : (isCodWithAdvance ? 'Order placed with COD, awaiting advance payment' : 'Order placed via Cash on Delivery'),
        },
      ],
      reselling: {
        isResellerOrder: pricing.reselling?.isResellerOrder || false,
        reseller: resellerInput ? customerId : (resellerShareDoc?.reseller?._id || null),
        share: resellerShareDoc?._id || null,
        shareToken,
        baseAmount: pricing.reselling?.baseAmount || 0,
        marginTotal: pricing.reselling?.marginTotal || 0,
        buyerAmount: pricing.reselling?.buyerAmount || 0,
        marginStatus: pricing.reseller?.marginStatus || 'NONE',
        holdUntil: null,
      },
      expiresAt: requiresOnlinePayment ? new Date(Date.now() + 15 * 60 * 1000) : null,
      idempotencyKey,
      source: ORDER_SOURCE.WEB,
    });

    let rzpOrder = null;
    try {
      if (requiresOnlinePayment) {
        // 12a. Create Razorpay order (for reselling orders, reseller pays payableNow wholesale total; for COD advance, customer pays advance)
        const chargeAmount = pricing.payableNow ?? pricing.grandTotal;
        rzpOrder = await razorpayService.createOrder({
          orderNo,
          amount: chargeAmount,
          currency: 'INR',
          notes: {
            customerName: customer ? customer.name : guestInfo.name,
            customerEmail: customer ? customer.email : guestInfo.email,
          },
        });

        orderDoc.payment.razorpayOrderId = rzpOrder.id;

        // Create Payment log
        await Payment.create({
          order: orderDoc._id,
          orderNo,
          method: isOnline ? PAYMENT_METHOD.ONLINE : PAYMENT_METHOD.COD,
          provider: 'RAZORPAY',
          amount: chargeAmount,
          currency: 'INR',
          razorpayOrderId: rzpOrder.id,
          status: 'CREATED',
        });
      } else {
        // 12b. COD Order placed immediately confirmed (courier collects codCollectAmount from end-customer)
        const collectAmount = pricing.codCollectAmount ?? pricing.grandTotal;
        await Payment.create({
          order: orderDoc._id,
          orderNo,
          method: PAYMENT_METHOD.COD,
          provider: 'COD',
          amount: collectAmount,
          currency: 'INR',
          status: 'CREATED',
        });

        // Commit reservation to sale
        for (const record of reservedBatchRecords) {
          await fifoService.commitReservationToSale({
            variantId: record.variantId,
            allocations: record.allocations,
          }).catch((err) => {
            logger.error({ err, orderNo }, 'Commit sale failed for COD order');
          });
        }

        // Generate Invoices
        const invoices = await invoiceService.generateInvoicesForOrder(orderDoc);
        orderDoc.invoices = invoices.map((inv) => inv._id);
      }

      await orderDoc.save();
    } catch (postReserveErr) {
      logger.error({ orderNo, err: postReserveErr.message }, 'Post-reservation checkout step failed. Releasing stock.');
      for (const record of reservedBatchRecords) {
        await fifoService.releaseReservation({
          variantId: record.variantId,
          allocations: record.allocations,
          refType: 'ORDER',
          refId: orderNo,
          note: `Rollback post-reservation failure ${orderNo}`,
        }).catch(() => {});
      }
      throw postReserveErr;
    }

    // ===========================================================================
    // PRODUCTION ASYNC DISPATCH:
    // Only enqueue forward shipment creation immediately for confirmed orders
    // that do not require online payment (pure COD). Online and COD-advance
    // orders enqueue shipment creation only after payment capture.
    // ===========================================================================
    if (!requiresOnlinePayment) {
      if (isThirdPartyShippingEnabled()) {
        await jobRunner
          .enqueue({
            type: 'CREATE_FORWARD_SHIPMENT',
            payload: { orderId: orderDoc._id, orderNo: orderDoc.orderNo },
            idempotencyKey: `shipment-${orderDoc.orderNo}`,
          })
          .catch((err) => {
            logger.error({ err, orderNo }, 'Failed to enqueue shipment job for order');
          });
      }

      // Atomically record coupon usage and CouponUsage ledger entry
      if (validatedCoupon) {
        await couponService.recordCouponUsage(orderDoc).catch(() => {});
      }

      eventBus.publish(EVENT_NAMES.ORDER_PLACED, {
        orderId: orderDoc._id,
        orderNo: orderDoc.orderNo,
        grandTotal: orderDoc.pricing.grandTotal,
        customerName: customer ? customer.name : guestInfo.name,
        customerEmail: customer ? customer.email : guestInfo.email,
      });
    }

    await orderDoc.save();

    // 13. Clear cart if order originated from user's cart AND does not require online payment
    // For online payments, products stay in the cart until payment is successfully confirmed.
    if (cartDoc && !requiresOnlinePayment) {
      cartDoc.items = [];
      cartDoc.couponCode = null;
      await cartDoc.save().catch(() => {});
    }

    return {
      order: orderDoc,
      payment: requiresOnlinePayment
        ? {
            provider: 'RAZORPAY',
            razorpayOrderId: rzpOrder?.id || orderDoc.payment?.razorpayOrderId,
            amount: pricing.payableNow ?? pricing.grandTotal,
            currency: 'INR',
            keyId: env.RAZORPAY_KEY_ID || 'rzp_test_nRkrV0ODyqs6co',
            isCodAdvance: Boolean(isCodWithAdvance),
            advanceAmount: pricing.payableNow ?? pricing.grandTotal,
            balanceDueCod: pricing.codCollectAmount ?? 0,
            codCollectAmount: pricing.codCollectAmount ?? 0,
          }
        : {
            provider: 'COD',
            amount: pricing.codCollectAmount ?? pricing.grandTotal,
            status: 'COD_PENDING',
          },
      isDuplicate: false,
    };
  }
}

module.exports = new CheckoutService();
