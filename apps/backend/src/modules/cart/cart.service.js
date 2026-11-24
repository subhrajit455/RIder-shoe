const mongoose = require('mongoose');
const Cart = require('./models/cart.model');
const Customer = require('../users/models/customer.model');
const Variant = require('../catalog/models/variant.model');
const _Product = require('../catalog/models/product.model');
const ResellerShare = require('../pricing/models/resellerShare.model');
const Settings = require('../settings/models/settings.model');
const couponService = require('../pricing/coupon.service');
const { calculatePriceBreakup } = require('../pricing/pricing.engine');
const AppError = require('../../core/errors/appError');
const { PRODUCT_STATUS, PAYMENT_METHOD } = require('@younora/shared-constants');

class CartService {
  /**
   * Resolves or creates a cart document for an authenticated customer
   */
  async getOrCreateCart({ customerId = null, _guestToken = null }) {
    if (!customerId) {
      // Guest account support disabled - commented out:
      // if (guestToken) {
      //   let cart = await Cart.findOne({ guestToken });
      //   if (!cart) {
      //     cart = new Cart({ guestToken, items: [] });
      //     await cart.save();
      //   }
      //   return cart;
      // }
      throw AppError.unauthorized('Customer authentication is required to access cart');
    }

    let cart = await Cart.findOne({ customer: customerId });
    if (!cart) {
      cart = new Cart({ customer: customerId, items: [] });
      await cart.save();
    }

    return cart;
  }

  /**
   * Retrieves enriched cart details with live stock check and full price breakup
   */
  async getCartDetails({ customerId = null, guestToken = null, deliveryPincode = null, paymentMethod = null }) {
    const cart = await this.getOrCreateCart({ customerId, guestToken });

    if (deliveryPincode) {
      cart.deliveryPincode = deliveryPincode;
    }
    if (paymentMethod && Object.values(PAYMENT_METHOD).includes(paymentMethod)) {
      cart.paymentMethod = paymentMethod;
    }

    const settings = await Settings.getSettings();

    // Populate variants and products
    const populatedItems = [];
    const pricingEngineItems = [];
    const warnings = [];

    // Preload all variants
    const variantIds = cart.items.map((i) => i.variant);
    const variants = await Variant.find({ _id: { $in: variantIds } })
      .populate('product')
      .lean();

    const variantMap = new Map();
    variants.forEach((v) => variantMap.set(v._id.toString(), v));

    for (const item of cart.items) {
      const variant = variantMap.get(item.variant.toString());
      if (!variant) {
        warnings.push('An item in your cart is no longer available and was removed.');
        continue;
      }

      const product = variant.product;
      const isProductActive = product && !product.isDeleted && product.status === PRODUCT_STATUS.ACTIVE;
      const isVariantActive = variant.isActive;
      const availableStock = Math.max(0, (variant.stock || 0) - (variant.reservedStock || 0));

      const isAvailable = isProductActive && isVariantActive && availableStock > 0 && item.qty <= availableStock;
      let stockWarning = false;

      if (availableStock <= 0) {
        stockWarning = true;
        warnings.push(`'${product.name} (${variant.color?.name || ''} - ${variant.size})' is currently out of stock.`);
      } else if (item.qty > availableStock) {
        stockWarning = true;
        warnings.push(`Only ${availableStock} units of '${product.name} (${variant.color?.name || ''} - ${variant.size})' remain in stock.`);
      }

      // First image for color option or fallback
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

      populatedItems.push({
        variant: {
          _id: variant._id,
          sku: variant.sku,
          color: variant.color,
          size: variant.size,
          mrp: variant.mrp,
          sellingPrice: variant.sellingPrice,
          stock: variant.stock,
          availableStock,
          isActive: variant.isActive,
        },
        product: {
          _id: product._id,
          name: product.name,
          slug: product.slug,
          brand: product.brand,
          category: product.category,
          image: itemImage,
          resellingEnabled: product.resellingEnabled !== false,
          status: product.status,
        },
        qty: item.qty,
        availableStock,
        isAvailable,
        isOutOfStock: availableStock <= 0,
        stockWarning,
        addedAt: item.addedAt,
      });

      if (isAvailable) {
        const effectiveQty = Math.min(item.qty, availableStock);
        pricingEngineItems.push({
          variantId: variant._id,
          productId: product._id,
          categoryId: product.category,
          qty: effectiveQty,
          baseSellingPrice: variant.sellingPrice,
          mrp: variant.mrp,
          gstPercent: product.gstPercent ?? 0,
          resellingEnabled: product.resellingEnabled !== false,
        });
      }
    }

    // Load reseller share if token is attached
    let resellerShareData = null;
    if (cart.shareToken) {
      const share = await ResellerShare.findOne({ token: cart.shareToken, isActive: true })
        .populate('reseller')
        .lean();
      if (share) {
        resellerShareData = {
          token: share.token,
          resellerStatus: share.reseller?.resellerStatus || 'PENDING',
          isActive: share.isActive,
          marginPerUnit: share.marginPerUnit,
          productId: share.product?.toString(),
        };
      } else {
        warnings.push('Reseller link is invalid or expired. Reverted to standard prices.');
      }
    }

    // Validate coupon if applied
    let validatedCoupon = null;
    if (cart.couponCode) {
      try {
        validatedCoupon = await couponService.validateCouponForCart(cart.couponCode, {
          customerId,
          paymentMethod: cart.paymentMethod,
        });
      } catch (err) {
        warnings.push(`Coupon '${cart.couponCode}' could not be applied: ${err.message}`);
        // Reset invalid coupon
        cart.couponCode = null;
        await cart.save();
      }
    }

    let pricing = null;
    if (pricingEngineItems.length > 0) {
      try {
        const rawPricing = calculatePriceBreakup({
          items: pricingEngineItems,
          resellerShare: resellerShareData,
          coupon: validatedCoupon,
          deliveryAddress: {
            pincode: cart.deliveryPincode,
          },
          paymentMethod: cart.paymentMethod,
          settings,
        });

        const totalItemsCount = populatedItems.reduce(
          (acc, i) => acc + (i.isAvailable ? i.qty : 0),
          0
        );

        pricing = {
          ...rawPricing,
          itemsCount: totalItemsCount,
          couponDiscount: rawPricing.discount || 0,
          resellerShare: rawPricing.reselling?.marginTotal || 0,
        };

        if (rawPricing.warnings && rawPricing.warnings.length > 0) {
          warnings.push(...rawPricing.warnings);
        }
      } catch (pricingErr) {
        warnings.push(pricingErr.message);
      }
    }

    return {
      cartId: cart._id,
      items: populatedItems,
      couponCode: cart.couponCode,
      shareToken: cart.shareToken,
      deliveryPincode: cart.deliveryPincode,
      paymentMethod: cart.paymentMethod,
      pricing: pricing || {
        itemsCount: 0,
        itemsTotal: 0,
        discount: 0,
        couponDiscount: 0,
        resellerShare: 0,
        taxableAmount: 0,
        gstTotal: { cgst: 0, sgst: 0, igst: 0, total: 0, isIntraState: true },
        shippingFee: 0,
        codFee: 0,
        roundOff: 0,
        grandTotal: 0,
        reselling: { isResellerOrder: false, marginTotal: 0 },
        lines: [],
      },
      warnings: Array.from(new Set(warnings)),
    };
  }

  /**
   * Adds an item to the cart
   */
  async addItem({ customerId = null, guestToken = null, variantId, productId = null, color = null, size = null, qty = 1, shareToken = null }) {
    if (!variantId && !productId) {
      throw AppError.badRequest('Variant ID or Product ID is required');
    }
    const quantity = Math.max(1, parseInt(qty, 10) || 1);

    let variant = null;
    if (variantId && mongoose.Types.ObjectId.isValid(variantId)) {
      variant = await Variant.findById(variantId).populate('product');
    }
    if (!variant && variantId) {
      variant = await Variant.findOne({ sku: variantId }).populate('product');
    }
    // If not found by ID/SKU or if target was a product ID, match by product + color + size
    if (!variant && (productId || variantId)) {
      const prodId = productId || variantId;
      if (mongoose.Types.ObjectId.isValid(prodId)) {
        const query = { product: prodId, isActive: true };
        if (color) {
          const colorName = typeof color === 'object' ? color.name : color;
          query['color.name'] = new RegExp(`^${String(colorName).trim()}$`, 'i');
        }
        if (size) {
          query.size = new RegExp(`^${String(size).trim()}$`, 'i');
        }
        variant = await Variant.findOne(query).populate('product');
      }
    }
    if (!variant && variantId && mongoose.Types.ObjectId.isValid(variantId)) {
      variant = await Variant.findOne({ product: variantId, isActive: true }).populate('product');
    }

    if (!variant || !variant.isActive) {
      throw AppError.badRequest('Variant is not available');
    }

    const product = variant.product;
    if (!product || product.isDeleted || product.status !== PRODUCT_STATUS.ACTIVE) {
      throw AppError.badRequest('Product is not available for purchase');
    }

    const availableStock = Math.max(0, (variant.stock || 0) - (variant.reservedStock || 0));
    if (availableStock <= 0) {
      throw AppError.badRequest(
        `'${product.name} (${variant.color?.name || ''} - ${variant.size})' is currently out of stock`
      );
    }

    const cart = await this.getOrCreateCart({ customerId, guestToken });

    if (shareToken) {
      cart.shareToken = shareToken.trim();
    }

    const existingItemIndex = cart.items.findIndex(
      (i) => i.variant.toString() === variant._id.toString()
    );

    if (existingItemIndex > -1) {
      const newQty = cart.items[existingItemIndex].qty + quantity;
      if (newQty > 10) {
        throw AppError.badRequest('Maximum 10 units allowed per item');
      }
      if (newQty > availableStock) {
        throw AppError.badRequest(
          `Only ${availableStock} units available in stock for '${product.name} (${variant.color?.name || ''} - ${variant.size})'`
        );
      }
      cart.items[existingItemIndex].qty = newQty;
    } else {
      if (quantity > 10) {
        throw AppError.badRequest('Maximum 10 units allowed per item');
      }
      if (quantity > availableStock) {
        throw AppError.badRequest(
          `Only ${availableStock} units available in stock for '${product.name} (${variant.color?.name || ''} - ${variant.size})'`
        );
      }
      cart.items.push({
        variant: variant._id,
        product: product._id,
        qty: quantity,
      });
    }

    await cart.save();
    return this.getCartDetails({ customerId, guestToken });
  }

  /**
   * Updates line item quantity
   */
  async updateItemQty({ customerId = null, guestToken = null, variantId, qty }) {
    if (!variantId) {
      throw AppError.badRequest('Variant ID is required');
    }

    const quantity = parseInt(qty, 10);
    const cart = await this.getOrCreateCart({ customerId, guestToken });

    let variant = null;
    if (mongoose.Types.ObjectId.isValid(variantId)) {
      variant = await Variant.findById(variantId).populate('product');
    }
    if (!variant) {
      variant = await Variant.findOne({ sku: variantId }).populate('product');
    }
    // Also check if variantId matches any item in the cart
    if (!variant) {
      const cartItem = cart.items.find((i) => i.variant.toString() === String(variantId));
      if (cartItem) {
        variant = await Variant.findById(cartItem.variant).populate('product');
      }
    }
    if (!variant && mongoose.Types.ObjectId.isValid(variantId)) {
      variant = await Variant.findOne({ product: variantId, isActive: true }).populate('product');
    }
    const targetVariantId = variant ? variant._id.toString() : String(variantId);

    if (quantity <= 0) {
      cart.items = cart.items.filter(
        (i) => i.variant.toString() !== targetVariantId
      );
      await cart.save();
      return this.getCartDetails({ customerId, guestToken });
    }

    if (quantity > 10) {
      throw AppError.badRequest('Maximum 10 units allowed per item');
    }

    if (!variant || !variant.isActive) {
      throw AppError.badRequest('Variant is no longer active');
    }

    const product = variant.product;
    const availableStock = Math.max(0, (variant.stock || 0) - (variant.reservedStock || 0));
    if (quantity > availableStock) {
      throw AppError.badRequest(
        `Only ${availableStock} units available in stock for '${product ? product.name : 'this garment'} (${variant.color?.name || ''} - ${variant.size})'`
      );
    }

    const item = cart.items.find(
      (i) => i.variant.toString() === targetVariantId
    );
    if (!item) {
      throw AppError.notFound('Item not found in cart');
    }

    item.qty = quantity;
    await cart.save();

    return this.getCartDetails({ customerId, guestToken });
  }

  /**
   * Removes an item from the cart
   */
  async removeItem({ customerId = null, guestToken = null, variantId }) {
    if (!variantId) {
      throw AppError.badRequest('Variant ID is required');
    }

    let variant = null;
    if (mongoose.Types.ObjectId.isValid(variantId)) {
      variant = await Variant.findById(variantId);
    }
    if (!variant) {
      variant = await Variant.findOne({ sku: variantId });
    }
    if (!variant && mongoose.Types.ObjectId.isValid(variantId)) {
      variant = await Variant.findOne({ product: variantId, isActive: true });
    }
    const targetVariantId = variant ? variant._id.toString() : String(variantId);

    const cart = await this.getOrCreateCart({ customerId, guestToken });
    cart.items = cart.items.filter(
      (i) => i.variant.toString() !== targetVariantId
    );
    await cart.save();

    return this.getCartDetails({ customerId, guestToken });
  }

  /**
   * Clears all items and applied coupon from the cart
   */
  async clearCart({ customerId = null, guestToken = null }) {
    const cart = await this.getOrCreateCart({ customerId, guestToken });
    cart.items = [];
    cart.couponCode = null;
    await cart.save();

    return this.getCartDetails({ customerId, guestToken });
  }

  /**
   * Applies coupon to cart
   */
  async applyCoupon({ customerId = null, guestToken = null, code }) {
    if (!code) {
      throw AppError.badRequest('Coupon code is required');
    }

    const coupon = await couponService.validateCouponForCart(code, { customerId });
    const cart = await this.getOrCreateCart({ customerId, guestToken });

    cart.couponCode = coupon.code;
    await cart.save();

    const details = await this.getCartDetails({ customerId, guestToken });

    if (details.items.length > 0 && (!details.pricing || !details.pricing.couponDiscount)) {
      cart.couponCode = null;
      await cart.save();
      const reason =
        (details.warnings && details.warnings[0]) ||
        `Coupon '${coupon.code}' is not eligible for your current cart`;
      throw AppError.badRequest(reason);
    }

    return details;
  }

  /**
   * Removes applied coupon from cart
   */
  async removeCoupon({ customerId = null, guestToken = null }) {
    const cart = await this.getOrCreateCart({ customerId, guestToken });
    cart.couponCode = null;
    await cart.save();

    return this.getCartDetails({ customerId, guestToken });
  }

  /**
   * Merges guest cart and/or client-side items into authenticated customer cart on login
   */
  async mergeCart({ customerId, guestToken = null, items = [] }) {
    if (!customerId) {
      throw AppError.unauthorized('Customer authentication required to merge carts');
    }

    const guestCart = guestToken ? await Cart.findOne({ guestToken }) : null;
    const hasGuestCartItems = guestCart && Array.isArray(guestCart.items) && guestCart.items.length > 0;
    const hasClientItems = Array.isArray(items) && items.length > 0;

    if (!hasGuestCartItems && !hasClientItems) {
      return this.getCartDetails({ customerId });
    }

    const customerCart = await this.getOrCreateCart({ customerId });

    // Collect all candidate variant IDs to preload stock
    const candidateVariantIds = [];
    if (hasGuestCartItems) {
      candidateVariantIds.push(...guestCart.items.map((i) => i.variant.toString()));
    }
    if (hasClientItems) {
      for (const item of items) {
        const vId = item.variantId || item.variant?._id || item.variant || item.sku;
        if (vId) candidateVariantIds.push(String(vId));
      }
    }

    const uniqueVariantIds = Array.from(new Set(candidateVariantIds));
    const objectIds = uniqueVariantIds.filter((id) => mongoose.Types.ObjectId.isValid(id));
    const nonObjectIds = uniqueVariantIds.filter((id) => !mongoose.Types.ObjectId.isValid(id));

    const variants = await Variant.find({
      $or: [
        { _id: { $in: objectIds } },
        { sku: { $in: nonObjectIds.concat(objectIds) } },
      ],
      isActive: true,
    }).lean();

    const variantLookup = new Map();
    const stockMap = new Map();
    variants.forEach((v) => {
      const vId = v._id.toString();
      variantLookup.set(vId, v);
      if (v.sku) variantLookup.set(v.sku, v);
      stockMap.set(vId, Math.max(0, (v.stock || 0) - (v.reservedStock || 0)));
    });

    const mergeItem = (variantDoc, qty) => {
      if (!variantDoc) return;
      const vId = variantDoc._id.toString();
      const availableStock = stockMap.get(vId) || 0;
      if (availableStock <= 0) return;

      const requestedQty = Math.max(1, parseInt(qty, 10) || 1);
      const existingIndex = customerCart.items.findIndex(
        (i) => i.variant.toString() === vId
      );

      if (existingIndex > -1) {
        const combined = customerCart.items[existingIndex].qty + requestedQty;
        customerCart.items[existingIndex].qty = Math.min(10, Math.min(combined, availableStock));
      } else {
        customerCart.items.push({
          variant: variantDoc._id,
          product: variantDoc.product,
          qty: Math.min(10, Math.min(requestedQty, availableStock)),
        });
      }
    };

    // 1. Merge guest cart items
    if (hasGuestCartItems) {
      for (const gItem of guestCart.items) {
        const vId = gItem.variant.toString();
        const vDoc = variantLookup.get(vId);
        mergeItem(vDoc, gItem.qty);
      }
    }

    // 2. Merge client-side items
    if (hasClientItems) {
      for (const cItem of items) {
        const key = String(cItem.variantId || cItem.variant?._id || cItem.variant || cItem.sku || '');
        const vDoc = variantLookup.get(key);
        mergeItem(vDoc, cItem.qty);
      }
    }

    if (guestCart) {
      if (!customerCart.shareToken && guestCart.shareToken) {
        customerCart.shareToken = guestCart.shareToken;
      }
      if (!customerCart.couponCode && guestCart.couponCode) {
        customerCart.couponCode = guestCart.couponCode;
      }
      await Cart.findByIdAndDelete(guestCart._id).catch(() => {});
    }

    await customerCart.save();

    return this.getCartDetails({ customerId });
  }

  /**
   * Admin view of active carts of registered customers (excludes guest users)
   */
  async listAdminCarts({ search = '', page = 1, limit = 20 }) {
    const currentPage = Math.max(1, parseInt(page, 10) || 1);
    const perPage = Math.max(1, Math.min(100, parseInt(limit, 10) || 20));

    let filter = { customer: { $ne: null }, 'items.0': { $exists: true } };

    if (search && search.trim()) {
      const q = search.trim();
      const [matchingCustomers, matchingProducts] = await Promise.all([
        Customer.find({
          $or: [
            { name: { $regex: q, $options: 'i' } },
            { email: { $regex: q, $options: 'i' } },
            { phone: { $regex: q, $options: 'i' } },
          ],
        }).select('_id'),
        _Product.find({
          name: { $regex: q, $options: 'i' },
        }).select('_id'),
      ]);

      const customerIds = matchingCustomers.map((c) => c._id);
      const productIds = matchingProducts.map((p) => p._id);

      filter = {
        customer: { $ne: null },
        'items.0': { $exists: true },
        $or: [
          { customer: { $in: customerIds } },
          { 'items.product': { $in: productIds } },
        ],
      };
    }

    const total = await Cart.countDocuments(filter);
    const carts = await Cart.find(filter)
      .populate('customer', 'name email phone')
      .populate({
        path: 'items.product',
        select: 'name slug brand fabric colors media images priceRange status',
      })
      .populate({
        path: 'items.variant',
        select: 'sku size color colorName sellingPrice mrp stock',
      })
      .sort({ updatedAt: -1 })
      .skip((currentPage - 1) * perPage)
      .limit(perPage)
      .lean();

    const enriched = carts
      .filter((cart) => cart.customer)
      .map((cart) => {
        let totalPaise = 0;
        let totalUnits = 0;
        const validItems = (cart.items || []).filter((i) => i.product && i.variant);

        validItems.forEach((i) => {
          const price = i.variant?.sellingPrice || 0;
          const qty = i.qty || 1;
          totalPaise += price * qty;
          totalUnits += qty;
        });

        return {
          _id: cart._id,
          customer: cart.customer,
          guestToken: null,
          isGuest: false,
          couponCode: cart.couponCode || null,
          itemsCount: validItems.length,
          totalUnits,
          totalPaise,
          items: validItems,
          updatedAt: cart.updatedAt,
          createdAt: cart.createdAt,
        };
      });

    return {
      data: enriched,
      meta: {
        page: currentPage,
        limit: perPage,
        total,
        totalPages: Math.ceil(total / perPage) || 1,
      },
    };
  }
}

module.exports = new CartService();
