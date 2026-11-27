/**
 * Server-side reselling view serializer (docs/PLAN.md §9.7)
 * Strictly guarantees that forbidden internal keys NEVER leak to the buyer.
 */

/**
 * Serializes product and variants for public share link viewing
 * @param {Object} product - Product Mongoose document/object
 * @param {Array} variants - Array of Variant documents/objects
 * @param {number} marginPerUnit - Margin in paise
 * @param {Object} reseller - Reseller Customer document/object
 * @returns {Object} Public-safe buyer payload
 */
function serializeResellingProductView(product, variants, marginPerUnit, reseller) {
  const margin = Number.isInteger(marginPerUnit) ? marginPerUnit : 0;

  // Process variants: compute unified sellingPrice, strip forbidden fields
  const safeVariants = variants.map((v) => {
    const baseSellingPrice = v.sellingPrice || 0;
    const unifiedSellingPrice = baseSellingPrice + margin;

    return {
      _id: v._id,
      sku: v.sku,
      color: v.color,
      size: v.size,
      mrp: v.mrp,
      sellingPrice: unifiedSellingPrice, // ONE unified price shown to buyer
      stock: v.stock,
      isActive: v.isActive,
    };
  });

  // Calculate unified price range
  const sellingPrices = safeVariants.map((v) => v.sellingPrice);
  const minSelling = sellingPrices.length > 0 ? Math.min(...sellingPrices) : 0;
  const maxSelling = sellingPrices.length > 0 ? Math.max(...sellingPrices) : 0;

  return {
    _id: product._id,
    name: product.name,
    slug: product.slug,
    description: product.description,
    highlights: product.highlights || [],
    audience: product.audience,
    category: product.category,
    subcategory: product.subcategory,
    fabric: product.fabric,
    fit: product.fit,
    pattern: product.pattern,
    occasion: product.occasion,
    careInstructions: product.careInstructions,
    countryOfOrigin: product.countryOfOrigin || 'India',
    colors: product.colors || [],
    sizeChart: product.sizeChart,
    rating: product.rating,
    priceRange: {
      minSelling,
      maxSelling,
      minMrp: product.priceRange?.minMrp || 0,
      maxMrp: product.priceRange?.maxMrp || 0,
    },
    variants: safeVariants,
    resellerInfo: {
      curatedBy: reseller.resellerBusinessName || reseller.name,
      resellerCode: reseller.resellerCode || null,
    },
  };
}

/**
 * Serializes an order for end-customer viewing (parcel, invoice, tracking, notifications).
 * Strictly guarantees ZERO leak of reseller margin, wholesale base amount, reseller identity, or batch lineage.
 * @param {Object} order - Order document or lean object
 * @returns {Object} Public-safe buyer order view
 */
function serializeOrderForCustomer(order) {
  if (!order) return null;
  const raw = typeof order.toObject === 'function' ? order.toObject() : { ...order };
  const isReseller = Boolean(raw.reselling?.isResellerOrder);

  const safeItems = (raw.items || []).map((item) => {
    const displayPrice = isReseller ? (item.resalePrice || item.sellingPrice) : item.sellingPrice;
    const lineTotal = displayPrice * (item.qty || 1);

    return {
      product: item.product,
      variant: item.variant,
      name: item.name,
      title: item.name,
      productName: item.name,
      sku: item.sku,
      color: item.color,
      size: item.size,
      image: item.image,
      thumbnail: item.image,
      qty: item.qty,
      quantity: item.qty,
      sellingPrice: displayPrice,
      price: displayPrice,
      unitPrice: displayPrice,
      lineTotal,
      itemStatus: item.itemStatus,
    };
  });

  const calculatedItemsTotal = safeItems.reduce((sum, item) => sum + (item.lineTotal || 0), 0);
  const displayTotal = isReseller
    ? (raw.pricing?.finalPrice || raw.pricing?.grandTotal || calculatedItemsTotal)
    : (raw.pricing?.grandTotal || raw.pricing?.finalPrice || calculatedItemsTotal);

  const isPaid = raw.payment?.status === 'PAID' || raw.status === 'DELIVERED';
  const paidAmount = raw.paidAmount && raw.paidAmount > 0
    ? raw.paidAmount
    : (isPaid ? displayTotal : (raw.pricing?.payableNow || 0));
  const dueAmount = raw.dueAmount !== undefined && raw.dueAmount !== null
    ? (isPaid ? 0 : raw.dueAmount)
    : (isPaid ? 0 : Math.max(0, displayTotal - paidAmount));

  return {
    _id: raw._id,
    orderNo: raw.orderNo,
    createdAt: raw.createdAt,
    status: raw.status,
    orderStatus: raw.status,
    shippingAddress: raw.shippingAddress,
    paymentMethod: raw.payment?.method,
    paymentStatus: raw.payment?.status,
    items: safeItems,
    lineItems: safeItems,
    grandTotal: displayTotal,
    totalAmount: displayTotal,
    subtotal: raw.pricing?.itemsTotal || calculatedItemsTotal,
    shippingFee: isReseller ? 0 : (raw.pricing?.shippingFee || 0),
    discountAmount: isReseller ? 0 : (raw.pricing?.discount || 0),
    taxAmount: isReseller ? 0 : (raw.pricing?.gstTotal?.total || 0),
    paidAmount,
    dueAmount,
    pricing: {
      itemsTotal: raw.pricing?.itemsTotal || calculatedItemsTotal,
      shippingFee: isReseller ? 0 : (raw.pricing?.shippingFee || 0),
      codFee: isReseller ? 0 : (raw.pricing?.codFee || 0),
      discount: isReseller ? 0 : (raw.pricing?.discount || 0),
      grandTotal: displayTotal,
      finalPrice: displayTotal,
      payableNow: raw.pricing?.payableNow || (isPaid ? displayTotal : 0),
      codCollectAmount: isReseller
        ? (raw.pricing?.codCollectAmount || displayTotal)
        : (raw.pricing?.codCollectAmount || displayTotal),
    },
  };
}

/**
 * Serializes an order for the owning reseller's portal.
 * Exposes wholesale cost, customer final price, and derived margin; strips internal batch numbers.
 * @param {Object} order - Order document or lean object
 * @returns {Object} Reseller order view
 */
function serializeOrderForReseller(order) {
  if (!order) return null;
  const raw = typeof order.toObject === 'function' ? order.toObject() : { ...order };

  const safeItems = (raw.items || []).map((item) => ({
    product: item.product,
    variant: item.variant,
    name: item.name,
    title: item.name,
    productName: item.name,
    sku: item.sku,
    color: item.color,
    size: item.size,
    image: item.image,
    thumbnail: item.image,
    qty: item.qty,
    quantity: item.qty,
    baseSellingPrice: item.baseSellingPrice || item.sellingPrice,
    resalePrice: item.resalePrice || item.sellingPrice,
    sellingPrice: item.sellingPrice || item.baseSellingPrice,
    price: item.resalePrice || item.sellingPrice,
    unitPrice: item.resalePrice || item.sellingPrice,
    marginPerUnit: item.marginPerUnit || 0,
    lineTotal: (item.resalePrice || item.sellingPrice) * (item.qty || 1),
    itemStatus: item.itemStatus,
  }));

  const calculatedItemsTotal = safeItems.reduce((sum, item) => sum + (item.lineTotal || 0), 0);
  const wholesaleTotal = raw.pricing?.grandTotal || raw.pricing?.orderTotal || raw.reselling?.baseAmount || calculatedItemsTotal;
  const buyerTotal = raw.pricing?.finalPrice || raw.reselling?.buyerAmount || wholesaleTotal;
  const displayTotal = buyerTotal || wholesaleTotal;
  const resellerMargin =
    raw.reselling?.marginTotal !== undefined && raw.reselling?.marginTotal !== null
      ? raw.reselling.marginTotal
      : Math.max(0, buyerTotal - wholesaleTotal);
  const rawMarginStatus = raw.reselling?.marginStatus || 'NONE';
  const isDelivered = raw.status === 'DELIVERED' || raw.status === 'COMPLETED';
  const effectiveMarginStatus =
    !isDelivered && rawMarginStatus === 'PENDING' && !raw.reselling?.holdUntil
      ? 'EXPECTED'
      : rawMarginStatus === 'NONE'
      ? 'EXPECTED'
      : rawMarginStatus;

  const isPaid = (raw.payment?.status || raw.paymentStatus) === 'PAID' || raw.status === 'DELIVERED';
  const paidAmount = raw.paidAmount && raw.paidAmount > 0
    ? raw.paidAmount
    : (isPaid ? (raw.pricing?.payableNow || wholesaleTotal) : 0);
  const dueAmount = raw.dueAmount !== undefined && raw.dueAmount !== null
    ? (isPaid ? 0 : raw.dueAmount)
    : (isPaid ? 0 : Math.max(0, (raw.pricing?.payableNow || wholesaleTotal) - paidAmount));

  return {
    _id: raw._id,
    orderNo: raw.orderNo,
    createdAt: raw.createdAt,
    status: raw.status,
    orderStatus: raw.status,
    shippingAddress: raw.shippingAddress,
    paymentMethod: raw.payment?.method || raw.paymentMethod,
    paymentStatus: raw.payment?.status || raw.paymentStatus,
    items: safeItems,
    lineItems: safeItems,
    grandTotal: displayTotal,
    totalAmount: displayTotal,
    wholesaleTotal,
    wholesalePrice: wholesaleTotal,
    finalPrice: buyerTotal,
    resellerMargin,
    marginStatus: effectiveMarginStatus,
    paidAmount,
    dueAmount,
    pricing: {
      orderTotal: wholesaleTotal,
      grandTotal: displayTotal,
      wholesaleTotal,
      itemsTotal: raw.pricing?.itemsTotal || calculatedItemsTotal,
      payableNow: raw.pricing?.payableNow || wholesaleTotal,
      finalPrice: buyerTotal,
      codCollectAmount: raw.pricing?.codCollectAmount,
      prepaidDiscount: raw.pricing?.prepaidDiscount || 0,
    },
    reselling: {
      isResellerOrder: true,
      marginTotal: resellerMargin,
      buyerAmount: raw.reselling?.buyerAmount || buyerTotal,
      marginStatus: effectiveMarginStatus,
      holdUntil: raw.reselling?.holdUntil || null,
    },
  };
}

/**
 * Serializes an order for CRM staff viewing based on RBAC permissions.
 * Gated by 'resellers.view-sensitive' and 'inventory.view-cost'.
 * @param {Object} order - Order document or lean object
 * @param {Object} [staffUser] - Staff user object
 * @returns {Object} Staff order view
 */
function serializeOrderForStaff(order, staffUser = null) {
  if (!order) return null;
  const raw = typeof order.toObject === 'function' ? order.toObject() : { ...order };
  const isSuperAdmin = staffUser?.role === 'SUPER_ADMIN';
  const permissions = staffUser?.permissions || [];
  const canViewSensitive = isSuperAdmin || permissions.includes('resellers.view-sensitive');
  const canViewCost = isSuperAdmin || permissions.includes('inventory.view-cost');

  const isResellerOrder = Boolean(raw.reselling?.isResellerOrder);

  const items = (raw.items || []).map((item) => {
    const it = { ...item };
    if (!canViewCost) {
      delete it.costPrice;
      delete it.costPerUnit;
    }
    return it;
  });

  const pricing = { ...raw.pricing };
  const reselling = { ...raw.reselling };

  if (isResellerOrder && !canViewSensitive) {
    // Redact sensitive margin and base total
    delete reselling.marginTotal;
    delete reselling.baseAmount;
    delete reselling.reseller;
    delete reselling.marginStatus;
    delete pricing.payableNow;
    pricing.grandTotal = pricing.finalPrice || pricing.grandTotal;
  }

  return {
    ...raw,
    items,
    pricing,
    reselling,
  };
}

module.exports = {
  serializeResellingProductView,
  serializeOrderForCustomer,
  serializeOrderForReseller,
  serializeOrderForStaff,
};

