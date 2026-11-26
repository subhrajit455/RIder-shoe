/**
 * Pure Pricing Engine for Younora Luxury Fashion
 * Single source of truth for pricing calculations (docs/PLAN.md §8.1).
 * All inputs and calculations are strictly in integer paise (Rule 7: 1 INR = 100 paise).
 */

const AppError = require('../../core/errors/appError');
const { COUPON_TYPE, COUPON_SCOPE, PAYMENT_METHOD } = require('@younora/shared-constants');

/**
 * Calculates a complete, verified price breakup.
 *
 * @param {Object} params
 * @param {Array<Object>} params.items - Validated line items loaded from DB
 * @param {Object} [params.reseller] - New Meesho reselling: { enabled, finalPrice, resellerId, resellerStatus }
 * @param {Object} [params.resellerShare] - Legacy share token & margin details (dormant)
 * @param {Object} [params.coupon] - Validated coupon object
 * @param {Object} [params.deliveryAddress] - { stateCode, pincode }
 * @param {string} [params.paymentMethod='ONLINE'] - 'ONLINE' or 'COD'
 * @param {Object} params.settings - Store, payments, shipping, tax & reselling settings
 * @returns {Object} Complete structured price breakup
 */
function calculatePriceBreakup({
  items = [],
  reseller = null,
  resellerShare = null,
  coupon = null,
  deliveryAddress = {},
  paymentMethod = PAYMENT_METHOD.ONLINE,
  codAdvancePercent = null,
  shippingFeeOverride = null,
  settings = {},
}) {
  if (!Array.isArray(items) || items.length === 0) {
    throw AppError.badRequest('Cannot calculate pricing for an empty items list');
  }

  const warnings = [];
  const storeStateCode = String(settings.store?.stateCode || '07').trim();
  const deliveryStateCode = String(deliveryAddress.stateCode || storeStateCode).trim();
  const isTaxInclusive = settings.tax?.pricesInclusiveOfTax !== false; // Default true per luxury standard
  const isResellingGlobalEnabled = settings.reselling?.enabled === true;

  // Determine if this is a Meesho-style reseller request
  const isMeeshoResellerRequested = Boolean(reseller && reseller.enabled === true);

  if (isMeeshoResellerRequested) {
    if (!isResellingGlobalEnabled) {
      throw AppError.badRequest('Reselling is currently disabled');
    }

    if (reseller.resellerStatus && reseller.resellerStatus !== 'APPROVED') {
      throw AppError.badRequest('Reseller account is not active or approved');
    }

    // Verify all items are resellable
    for (const item of items) {
      if (item.resellingEnabled === false) {
        throw AppError.badRequest(
          `Item '${item.name || item.sku || 'Product'}' is not eligible for reselling`
        );
      }
    }
  }

  // ---------------------------------------------------------------------------
  // Step 1: Base Line Items & Legacy Share Handling
  // ---------------------------------------------------------------------------
  let isLegacyResellerShareValid = false;
  if (!isMeeshoResellerRequested && resellerShare && resellerShare.token) {
    const isApproved = resellerShare.resellerStatus === 'APPROVED';
    const isActive = resellerShare.isActive === true;

    if (isApproved && isActive && isResellingGlobalEnabled) {
      isLegacyResellerShareValid = true;
    } else {
      warnings.push('Reseller share token is invalid or inactive. Reverted to base prices.');
    }
  }

  let totalLegacyResellerMargin = 0;
  let itemsBaseTotal = 0;
  let itemsMrpTotal = 0;
  let itemsTotal = 0;

  const processedItems = items.map((item) => {
    const baseSellingPrice = Math.max(0, Math.round(Number(item.baseSellingPrice) || 0));
    const mrp = Math.max(baseSellingPrice, Math.round(Number(item.mrp) || baseSellingPrice));
    const qty = Math.max(1, Math.round(Number(item.qty) || 1));
    const gstPercent = item.gstPercent !== undefined && !isNaN(Number(item.gstPercent)) ? Number(item.gstPercent) : 0;

    const lineBaseTotal = baseSellingPrice * qty;
    itemsBaseTotal += lineBaseTotal;
    itemsMrpTotal += mrp * qty;

    let marginPerUnit = 0;
    let isItemResellable = item.resellingEnabled !== false;

    if (isLegacyResellerShareValid && isItemResellable) {
      const requestedMargin = Math.max(0, Math.round(Number(resellerShare.marginPerUnit) || 0));

      const catIdStr = item.categoryId ? item.categoryId.toString() : null;
      const categoryLimits =
        settings.reselling?.marginLimitsByCategory instanceof Map
          ? settings.reselling.marginLimitsByCategory.get(catIdStr)
          : settings.reselling?.marginLimitsByCategory?.[catIdStr];

      let allowedMaxMargin;
      if (categoryLimits && typeof categoryLimits.maxPaise === 'number') {
        allowedMaxMargin = categoryLimits.maxPaise;
      } else {
        const maxPercent =
          categoryLimits?.maxPercent ?? settings.reselling?.defaultMaxMarginPercent ?? 40;
        allowedMaxMargin = Math.round((baseSellingPrice * maxPercent) / 100);
      }

      marginPerUnit = Math.min(requestedMargin, allowedMaxMargin);

      const priceMayExceedMrp = Boolean(settings.reselling?.priceMayExceedMrp);
      if (!priceMayExceedMrp && baseSellingPrice + marginPerUnit > mrp) {
        marginPerUnit = Math.max(0, mrp - baseSellingPrice);
      }
    }

    const effectiveSellingPrice = baseSellingPrice + marginPerUnit;
    const lineTotal = effectiveSellingPrice * qty;
    const lineMargin = marginPerUnit * qty;

    itemsTotal += lineTotal;
    totalLegacyResellerMargin += lineMargin;

    return {
      variantId: item.variantId,
      productId: item.productId,
      categoryId: item.categoryId,
      name: item.name,
      sku: item.sku,
      color: item.color,
      size: item.size,
      image: item.image,
      hsnCode: item.hsnCode,
      gstPercent,
      mrp,
      baseSellingPrice,
      marginPerUnit,
      effectiveSellingPrice,
      resalePrice: null, // null for standard orders; set to customer unit price if Meesho reselling
      qty,
      lineBaseTotal,
      lineTotal,
      isItemResellable,
      itemDiscount: 0,
      taxableValue: 0,
      gstAmount: 0,
    };
  });

  // ---------------------------------------------------------------------------
  // Step 2: Coupon Validation & Pro-ration
  // ---------------------------------------------------------------------------
  let couponDiscount = 0;
  let appliedCouponCode = null;

  if (coupon && coupon.code) {
    const couponsAllowedOnReselling = Boolean(
      settings.reselling?.couponsAllowedOnResellerOrders
    );

    if (isMeeshoResellerRequested && !couponsAllowedOnReselling) {
      throw AppError.badRequest('Coupons cannot be applied to reseller orders');
    } else if (totalLegacyResellerMargin > 0 && !couponsAllowedOnReselling) {
      warnings.push('Coupons cannot be applied to reseller orders.');
    } else if (itemsBaseTotal < (coupon.minCartValue || 0)) {
      warnings.push(`Minimum cart value of ₹${(coupon.minCartValue / 100).toFixed(2)} required for coupon.`);
    } else if (
      coupon.paymentMethodRestriction &&
      coupon.paymentMethodRestriction !== paymentMethod
    ) {
      warnings.push(`Coupon is valid only for ${coupon.paymentMethodRestriction} payments.`);
    } else {
      const applicableItems = processedItems.filter((item) => {
        if (!coupon.scope || coupon.scope === COUPON_SCOPE.ALL) return true;
        const scopeIds = (coupon.scopeIds || []).map((id) => id.toString());
        if (coupon.scope === COUPON_SCOPE.CATEGORY) {
          return item.categoryId && scopeIds.includes(item.categoryId.toString());
        }
        if (coupon.scope === COUPON_SCOPE.PRODUCT) {
          return item.productId && scopeIds.includes(item.productId.toString());
        }
        return false;
      });

      if (applicableItems.length === 0) {
        warnings.push('Coupon is not applicable to any items in your cart.');
      } else {
        const eligibleSubtotal = applicableItems.reduce((acc, it) => acc + it.lineTotal, 0);

        let rawDiscount = 0;
        if (coupon.type === COUPON_TYPE.PERCENT) {
          rawDiscount = Math.round((eligibleSubtotal * Number(coupon.value)) / 100);
          if (typeof coupon.maxDiscount === 'number' && coupon.maxDiscount > 0) {
            rawDiscount = Math.min(rawDiscount, coupon.maxDiscount);
          }
        } else if (coupon.type === COUPON_TYPE.FLAT) {
          rawDiscount = Math.round(Number(coupon.value));
        }

        couponDiscount = Math.min(rawDiscount, eligibleSubtotal);

        if (couponDiscount > 0) {
          appliedCouponCode = coupon.code;

          let distributedSum = 0;
          for (let i = 0; i < applicableItems.length; i += 1) {
            const it = applicableItems[i];
            if (i === applicableItems.length - 1) {
              it.itemDiscount = couponDiscount - distributedSum;
            } else {
              it.itemDiscount = Math.round((it.lineTotal / eligibleSubtotal) * couponDiscount);
              distributedSum += it.itemDiscount;
            }
          }
        }
      }
    }
  }

  // ---------------------------------------------------------------------------
  // Step 3: Prepaid Discount Calculation (Online Only)
  // ---------------------------------------------------------------------------
  let prepaidDiscount = 0;
  const prepaidConfig = settings.payments?.prepaidDiscount;
  if (
    paymentMethod === PAYMENT_METHOD.ONLINE &&
    prepaidConfig &&
    prepaidConfig.enabled === true &&
    Number(prepaidConfig.percent) > 0
  ) {
    const netEligibleGoods = Math.max(0, itemsBaseTotal - couponDiscount);
    let rawPrepaidDiscount = Math.round((netEligibleGoods * Number(prepaidConfig.percent)) / 100);
    if (typeof prepaidConfig.maxPaise === 'number' && prepaidConfig.maxPaise > 0) {
      rawPrepaidDiscount = Math.min(rawPrepaidDiscount, prepaidConfig.maxPaise);
    }
    prepaidDiscount = Math.min(rawPrepaidDiscount, netEligibleGoods);
  }

  // ---------------------------------------------------------------------------
  // Step 4: Shipping Fee Calculation & Custom Pincode Lookup (Spec §2.3)
  // ---------------------------------------------------------------------------
  const netGoodsTotal = Math.max(0, itemsTotal - couponDiscount);
  const freeShippingThreshold = Number(settings.shipping?.freeShippingAbove ?? 500000);
  let baseShippingFee = Number(settings.shipping?.flatFee ?? 15000);

  if (typeof shippingFeeOverride === 'number' && shippingFeeOverride >= 0) {
    baseShippingFee = shippingFeeOverride;
  }

  let shippingFee = 0;
  if (netGoodsTotal < freeShippingThreshold) {
    shippingFee = baseShippingFee;
  }

  // ---------------------------------------------------------------------------
  // Step 5: COD Surcharge & Validation
  // ---------------------------------------------------------------------------
  let codFee = 0;
  if (paymentMethod === PAYMENT_METHOD.COD) {
    const codEnabled = settings.payments?.codEnabled !== false;
    const codMin = Number(settings.payments?.codMinOrder ?? 100000);
    const codMax = Number(settings.payments?.codMaxOrder ?? 5000000);
    const configuredCodFee = Number(settings.payments?.codFee ?? 0);
    const blockedPincodes = Array.isArray(settings.payments?.codBlockedPincodes)
      ? settings.payments.codBlockedPincodes
      : [];

    const deliveryPin = String(deliveryAddress.pincode || '').trim();

    if (!codEnabled) {
      throw AppError.badRequest('Cash on delivery (COD) is currently disabled.');
    }
    if (deliveryPin && blockedPincodes.includes(deliveryPin)) {
      throw AppError.badRequest(`COD is not available for delivery pincode ${deliveryPin}.`);
    }
    if (netGoodsTotal < codMin) {
      throw AppError.badRequest(
        `Minimum order value for COD is ₹${(codMin / 100).toFixed(2)}.`
      );
    }
    if (netGoodsTotal > codMax) {
      throw AppError.badRequest(
        `Maximum order value for COD is ₹${(codMax / 100).toFixed(2)}.`
      );
    }

    codFee = configuredCodFee;
  }

  // ---------------------------------------------------------------------------
  // Step 6: GST Calculation (Intra-state CGST+SGST vs Inter-state IGST)
  // ---------------------------------------------------------------------------
  let totalTaxableAmount = 0;
  let totalCgst = 0;
  let totalSgst = 0;
  let totalIgst = 0;

  const isIntraState = deliveryStateCode === storeStateCode;

  for (const item of processedItems) {
    const netBuyerLineTotal = Math.max(0, item.lineTotal - item.itemDiscount);
    const gstRate = item.gstPercent / 100;

    let lineTaxable = 0;
    let lineGst = 0;

    if (isTaxInclusive) {
      lineTaxable = Math.round(netBuyerLineTotal / (1 + gstRate));
      lineGst = netBuyerLineTotal - lineTaxable;
    } else {
      lineTaxable = netBuyerLineTotal;
      lineGst = Math.round(lineTaxable * gstRate);
    }

    item.taxableValue = lineTaxable;
    item.gstAmount = lineGst;
    totalTaxableAmount += lineTaxable;

    if (isIntraState) {
      const halfGst = Math.round(lineGst / 2);
      totalCgst += halfGst;
      totalSgst += lineGst - halfGst;
    } else {
      totalIgst += lineGst;
    }
  }

  const totalGst = totalCgst + totalSgst + totalIgst;

  // ---------------------------------------------------------------------------
  // Step 7: Order Total (Wholesale Realized by Younora)
  // ---------------------------------------------------------------------------
  let exactGrandTotal = 0;
  if (isTaxInclusive) {
    exactGrandTotal = netGoodsTotal - prepaidDiscount + shippingFee + codFee;
  } else {
    exactGrandTotal = totalTaxableAmount + totalGst - prepaidDiscount + shippingFee + codFee;
  }

  const roundOff = 0;
  const orderTotal = Math.max(0, exactGrandTotal + roundOff);

  // ---------------------------------------------------------------------------
  // Step 8: Meesho-Style Reseller Margin Derivation & Proportional Allocation
  // ---------------------------------------------------------------------------
  // If store settings do not require COD advance deposit, enforce 0% advance (100% Cash on Delivery)
  const isCodAdvanceRequired = settings.payments?.codAdvanceRequired !== false;
  const allowedCodOptions =
    Array.isArray(settings.payments?.codAdvanceOptions) && settings.payments.codAdvanceOptions.length > 0
      ? settings.payments.codAdvanceOptions.map(Number)
      : [20, 50, 80];

  let effectiveCodAdvancePercent = null;
  if (
    isCodAdvanceRequired &&
    paymentMethod === PAYMENT_METHOD.COD &&
    codAdvancePercent !== undefined &&
    codAdvancePercent !== null
  ) {
    if (!allowedCodOptions.includes(Number(codAdvancePercent))) {
      throw AppError.badRequest(
        `Invalid COD advance percentage. Allowed options: ${allowedCodOptions.join('%, ')}%`
      );
    }
    effectiveCodAdvancePercent = Number(codAdvancePercent);
  }

  let resellerMargin = 0;
  let resellerFinalPrice = null;
  let payableNow = orderTotal;
  let codCollectAmount = paymentMethod === PAYMENT_METHOD.COD ? orderTotal : 0;

  if (isMeeshoResellerRequested) {
    if (
      reseller.finalPrice === undefined ||
      reseller.finalPrice === null ||
      typeof reseller.finalPrice !== 'number' ||
      !Number.isFinite(reseller.finalPrice) ||
      reseller.finalPrice <= 0
    ) {
      throw AppError.badRequest('Final price must be a positive integer in paise');
    }

    resellerFinalPrice = Math.round(reseller.finalPrice);
    resellerMargin = resellerFinalPrice - orderTotal;

    if (resellerMargin <= 0) {
      throw AppError.badRequest('Final price must be greater than the order total');
    }

    // MRP Ceiling validation
    const priceMayExceedMrp = Boolean(settings.reselling?.priceMayExceedMrp);
    const cumulativeMrp = itemsMrpTotal + shippingFee + codFee;
    if (!priceMayExceedMrp && resellerFinalPrice > cumulativeMrp) {
      throw AppError.badRequest('Final customer price cannot exceed the cumulative MRP');
    }

    // Category / Default Maximum Margin Caps
    let maxAllowedMarginPaise = 0;
    const defaultMaxPercent = Number(settings.reselling?.defaultMaxMarginPercent ?? 40);

    for (const item of processedItems) {
      const catIdStr = item.categoryId ? item.categoryId.toString() : null;
      const categoryLimits =
        settings.reselling?.marginLimitsByCategory instanceof Map
          ? settings.reselling.marginLimitsByCategory.get(catIdStr)
          : settings.reselling?.marginLimitsByCategory?.[catIdStr];

      let itemMaxMargin = 0;
      if (categoryLimits && typeof categoryLimits.maxPaise === 'number' && categoryLimits.maxPaise > 0) {
        itemMaxMargin = categoryLimits.maxPaise * item.qty;
      } else {
        const percent = categoryLimits?.maxPercent ?? defaultMaxPercent;
        itemMaxMargin = Math.round((item.lineBaseTotal * percent) / 100);
      }
      maxAllowedMarginPaise += itemMaxMargin;
    }

    if (maxAllowedMarginPaise > 0 && resellerMargin > maxAllowedMarginPaise) {
      throw AppError.badRequest('Margin exceeds maximum allowed limit for items in your cart');
    }

    // Category / Default Minimum Margin Validation
    const minMarginPaise = Number(settings.reselling?.minMarginPaise || 0);
    if (minMarginPaise > 0 && resellerMargin < minMarginPaise) {
      throw AppError.badRequest(`Minimum margin of ₹${(minMarginPaise / 100).toFixed(2)} required`);
    }

    // Proportional line item margin allocation with rounding remainder to largest line
    let distributedMargin = 0;
    let distributedFinalPrice = 0;
    let largestLineIdx = 0;
    let maxLineBase = -1;

    for (let i = 0; i < processedItems.length; i += 1) {
      if (processedItems[i].lineBaseTotal > maxLineBase) {
        maxLineBase = processedItems[i].lineBaseTotal;
        largestLineIdx = i;
      }
      const lineAllocatedMargin = Math.round(
        (processedItems[i].lineBaseTotal / itemsBaseTotal) * resellerMargin
      );
      processedItems[i].lineAllocatedMargin = lineAllocatedMargin;
      distributedMargin += lineAllocatedMargin;

      const lineFinalPrice = Math.round(
        (processedItems[i].lineBaseTotal / itemsBaseTotal) * resellerFinalPrice
      );
      processedItems[i].lineFinalPrice = lineFinalPrice;
      distributedFinalPrice += lineFinalPrice;
    }

    // Allocate rounding remainder to the item with largest base line total
    const remainder = resellerMargin - distributedMargin;
    processedItems[largestLineIdx].lineAllocatedMargin += remainder;

    const finalPriceRemainder = resellerFinalPrice - distributedFinalPrice;
    processedItems[largestLineIdx].lineFinalPrice += finalPriceRemainder;

    for (let i = 0; i < processedItems.length; i += 1) {
      const it = processedItems[i];
      it.marginPerUnit = Math.round(it.lineAllocatedMargin / it.qty);
      it.resalePrice = Math.round(it.lineFinalPrice / it.qty);
      delete it.lineAllocatedMargin;
      delete it.lineFinalPrice;
    }

    // Payable Now & COD Collect Amount derivation
    if (paymentMethod === PAYMENT_METHOD.ONLINE) {
      payableNow = orderTotal;
      codCollectAmount = 0;
    } else if (effectiveCodAdvancePercent && Number(effectiveCodAdvancePercent) > 0) {
      const pct = Math.min(100, Math.max(1, Number(effectiveCodAdvancePercent)));
      payableNow = Math.round((orderTotal * pct) / 100);
      codCollectAmount = Math.max(0, resellerFinalPrice - payableNow);
    } else {
      payableNow = 0;
      codCollectAmount = resellerFinalPrice;
    }
  } else {
    // Standard Non-Reseller Order
    if (paymentMethod === PAYMENT_METHOD.ONLINE) {
      payableNow = orderTotal;
      codCollectAmount = 0;
    } else if (effectiveCodAdvancePercent && Number(effectiveCodAdvancePercent) > 0) {
      const pct = Math.min(100, Math.max(1, Number(effectiveCodAdvancePercent)));
      payableNow = Math.round((orderTotal * pct) / 100);
      codCollectAmount = Math.max(0, orderTotal - payableNow);
    } else {
      payableNow = 0;
      codCollectAmount = orderTotal;
    }
  }

  const isResellerOrder = isMeeshoResellerRequested || totalLegacyResellerMargin > 0;

  return {
    items: processedItems,
    itemsTotal,
    discount: couponDiscount,
    prepaidDiscount,
    couponCode: appliedCouponCode,
    taxableAmount: totalTaxableAmount,
    pricesInclusiveOfTax: isTaxInclusive,
    gstTotal: {
      cgst: totalCgst,
      sgst: totalSgst,
      igst: totalIgst,
      total: totalGst,
      isIntraState,
    },
    shippingFee,
    codFee,
    roundOff,
    orderTotal,
    grandTotal: orderTotal,
    payableNow,
    codCollectAmount,
    codAdvancePercent: effectiveCodAdvancePercent ? Number(effectiveCodAdvancePercent) : null,
    margin: resellerMargin,
    finalPrice: resellerFinalPrice,
    reseller: isMeeshoResellerRequested
      ? {
          isResellerOrder: true,
          resellerId: reseller.resellerId || null,
          finalPrice: resellerFinalPrice,
          margin: resellerMargin,
          marginStatus: paymentMethod === PAYMENT_METHOD.ONLINE ? 'OFFLINE' : 'PENDING',
          payableNow,
          codCollectAmount,
        }
      : null,
    reselling: {
      isResellerOrder,
      resellerId: isMeeshoResellerRequested
        ? reseller.resellerId || null
        : isLegacyResellerShareValid
        ? resellerShare.resellerId
        : null,
      shareToken: isLegacyResellerShareValid ? resellerShare.token : null,
      baseAmount: itemsBaseTotal,
      marginTotal: isMeeshoResellerRequested ? resellerMargin : totalLegacyResellerMargin,
      buyerAmount: isMeeshoResellerRequested ? resellerFinalPrice : itemsTotal,
    },
    warnings,
  };
}

module.exports = {
  calculatePriceBreakup,
};
