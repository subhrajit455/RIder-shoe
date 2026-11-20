const mongoose = require('mongoose');
const Wishlist = require('./models/wishlist.model');
const Customer = require('../users/models/customer.model');
const Product = require('../catalog/models/product.model');
const Variant = require('../catalog/models/variant.model');
const AppError = require('../../core/errors/appError');

class WishlistService {
  _getFilter(customerId, _guestToken) {
    if (customerId) {
      return { customer: customerId };
    }
    // Guest accounts disabled - guestToken commented out:
    // if (guestToken) {
    //   return { guestToken };
    // }
    throw AppError.unauthorized('Customer authentication is required to access wishlist');
  }

  /**
   * Retrieves paginated wishlisted products for a customer or guest
   */
  async getWishlist(authContext, query = {}) {
    const customerId = typeof authContext === 'object' ? authContext?.customerId : authContext;
    const guestToken = typeof authContext === 'object' ? authContext?.guestToken : null;
    const filter = this._getFilter(customerId, guestToken);

    const page = Number(query.page) || 1;
    const limit = Number(query.limit) || 20;
    const skip = (page - 1) * limit;

    const [items, total] = await Promise.all([
      Wishlist.find(filter)
        .sort({ addedAt: -1, _id: -1 })
        .skip(skip)
        .limit(limit)
        .populate({
          path: 'product',
          select:
            '_id name slug brand fabric colors media priceRange rating totalStock status isDeleted',
          match: { isDeleted: false, status: 'ACTIVE' },
        })
        .lean(),
      Wishlist.countDocuments(filter),
    ]);

    // Format output and exclude items where product is deleted or inactive
    const validItems = items
      .filter((item) => item.product !== null)
      .map((item) => {
        if (item.product?.priceRange) {
          item.product.priceRange.min = item.product.priceRange.min ?? item.product.priceRange.minSelling;
          item.product.priceRange.max = item.product.priceRange.max ?? item.product.priceRange.maxSelling;
        }
        return {
          _id: item._id,
          productId: item.product._id,
          addedAt: item.addedAt,
          product: item.product,
        };
      });

    return {
      data: validItems,
      meta: {
        page,
        limit,
        total: validItems.length,
        totalInWishlist: total,
      },
    };
  }

  /**
   * Adds a product to customer's or guest's wishlist idempotently
   */
  async addToWishlist(authContext, productId) {
    const customerId = typeof authContext === 'object' ? authContext?.customerId : authContext;
    const guestToken = typeof authContext === 'object' ? authContext?.guestToken : null;
    const filter = this._getFilter(customerId, guestToken);

    const product = await Product.findOne({
      _id: productId,
      isDeleted: false,
      status: 'ACTIVE',
    });

    if (!product) {
      throw AppError.notFound('Product not found or unavailable');
    }

    const query = { ...filter, product: productId };
    const update = {
      $setOnInsert: {
        ...(customerId ? { customer: customerId } : { guestToken }),
        product: productId,
        addedAt: new Date(),
      },
    };

    const item = await Wishlist.findOneAndUpdate(
      query,
      update,
      { new: true, upsert: true }
    )
      .populate('product', '_id name slug brand colors priceRange totalStock')
      .lean();

    return item;
  }

  /**
   * Removes a product from customer's or guest's wishlist
   */
  async removeFromWishlist(authContext, productId) {
    const customerId = typeof authContext === 'object' ? authContext?.customerId : authContext;
    const guestToken = typeof authContext === 'object' ? authContext?.guestToken : null;
    const filter = this._getFilter(customerId, guestToken);

    const result = await Wishlist.findOneAndDelete({
      ...filter,
      product: productId,
    });

    return {
      productId,
      removed: Boolean(result),
    };
  }

  /**
   * Checks if a product is in the customer's or guest's wishlist
   */
  async checkInWishlist(authContext, productId) {
    const customerId = typeof authContext === 'object' ? authContext?.customerId : authContext;
    const guestToken = typeof authContext === 'object' ? authContext?.guestToken : null;
    if (!customerId && !guestToken) {
      return { productId, inWishlist: false };
    }
    const filter = this._getFilter(customerId, guestToken);

    const exists = await Wishlist.exists({
      ...filter,
      product: productId,
    });

    return {
      productId,
      inWishlist: Boolean(exists),
    };
  }

  /**
   * Merges guest wishlist and/or client-side product IDs into customer account on login
   */
  async mergeWishlist({ customerId, guestToken, productIds = [] }) {
    if (!customerId) {
      throw AppError.unauthorized('Customer authentication required to merge wishlist');
    }

    const candidateProductIds = [];

    // 1. Collect guest wishlist items by guestToken
    if (guestToken) {
      const guestItems = await Wishlist.find({ guestToken }).select('product').lean();
      candidateProductIds.push(...guestItems.map((i) => i.product.toString()));
    }

    // 2. Add client-side product IDs
    if (Array.isArray(productIds)) {
      candidateProductIds.push(...productIds.map((id) => String(id)));
    }

    // Filter valid, unique ObjectId strings
    const uniqueCandidates = Array.from(
      new Set(
        candidateProductIds.filter((id) => mongoose.Types.ObjectId.isValid(id))
      )
    );

    // 3. Upsert into customer's wishlist without duplicate keys
    if (uniqueCandidates.length > 0) {
      const validProducts = await Product.find({
        _id: { $in: uniqueCandidates },
        isDeleted: false,
        status: 'ACTIVE',
      })
        .select('_id')
        .lean();

      const validIdSet = new Set(validProducts.map((p) => p._id.toString()));

      for (const prodId of uniqueCandidates) {
        if (!validIdSet.has(prodId)) continue;
        await Wishlist.findOneAndUpdate(
          { customer: customerId, product: prodId },
          {
            $setOnInsert: {
              customer: customerId,
              product: prodId,
              addedAt: new Date(),
            },
          },
          { upsert: true, new: true, setDefaultsOnInsert: true }
        ).catch(() => {});
      }
    }

    // 4. Clean up guest records
    if (guestToken) {
      await Wishlist.deleteMany({ guestToken }).catch(() => {});
    }

    // 5. Return updated customer wishlist
    return this.getWishlist({ customerId });
  }

  /**
   * Admin view of wishlists across registered customers (excludes guest users)
   */
  async listAdminWishlists({ search = '', page = 1, limit = 20 }) {
    const currentPage = Math.max(1, parseInt(page, 10) || 1);
    const perPage = Math.max(1, Math.min(100, parseInt(limit, 10) || 20));

    let filter = { customer: { $ne: null } };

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
        Product.find({
          name: { $regex: q, $options: 'i' },
        }).select('_id'),
      ]);

      const customerIds = matchingCustomers.map((c) => c._id);
      const productIds = matchingProducts.map((p) => p._id);

      filter = {
        customer: { $ne: null },
        $or: [
          { customer: { $in: customerIds } },
          { product: { $in: productIds } },
        ],
      };
    }

    const total = await Wishlist.countDocuments(filter);
    const wishlists = await Wishlist.find(filter)
      .populate('customer', 'name email phone')
      .populate({
        path: 'product',
        select: '_id name slug brand fabric colors media priceRange rating totalStock status isDeleted',
      })
      .sort({ addedAt: -1 })
      .skip((currentPage - 1) * perPage)
      .limit(perPage)
      .lean();

    // Self-heal & compute priceRange from Variant if priceRange is missing or minSelling is 0
    const zeroPricePids = wishlists
      .filter((w) => w.product && (!w.product.priceRange || !w.product.priceRange.minSelling))
      .map((w) => w.product._id);

    if (zeroPricePids.length > 0) {
      const variants = await Variant.find({
        product: { $in: zeroPricePids },
        isDeleted: { $ne: true },
      })
        .select('product sellingPrice mrp')
        .lean();

      const priceMap = {};
      for (const v of variants) {
        const pid = v.product.toString();
        const sp = Number(v.sellingPrice) || 0;
        const mrp = Number(v.mrp) || sp;
        if (!priceMap[pid]) {
          priceMap[pid] = { minSelling: sp, maxSelling: sp, minMrp: mrp, maxMrp: mrp };
        } else {
          if (sp < priceMap[pid].minSelling) priceMap[pid].minSelling = sp;
          if (sp > priceMap[pid].maxSelling) priceMap[pid].maxSelling = sp;
          if (mrp < priceMap[pid].minMrp) priceMap[pid].minMrp = mrp;
          if (mrp > priceMap[pid].maxMrp) priceMap[pid].maxMrp = mrp;
        }
      }

      for (const w of wishlists) {
        if (w.product && priceMap[w.product._id.toString()]) {
          const pm = priceMap[w.product._id.toString()];
          w.product.priceRange = {
            ...(w.product.priceRange || {}),
            minSelling: pm.minSelling,
            maxSelling: pm.maxSelling,
            minMrp: pm.minMrp,
            maxMrp: pm.maxMrp,
            min: pm.minSelling,
            max: pm.maxSelling,
          };
          Product.updateOne(
            { _id: w.product._id },
            { $set: { priceRange: w.product.priceRange } }
          ).catch(() => {});
        }
      }
    }

    const formattedWishlists = wishlists
      .filter((item) => item.customer)
      .map((item) => {
        if (item.product?.priceRange) {
          item.product.priceRange.min = item.product.priceRange.min ?? item.product.priceRange.minSelling;
          item.product.priceRange.max = item.product.priceRange.max ?? item.product.priceRange.maxSelling;
        }
        return {
          ...item,
          isGuest: false,
          guestToken: null,
        };
      });

    return {
      data: formattedWishlists,
      meta: {
        page: currentPage,
        limit: perPage,
        total,
        totalPages: Math.ceil(total / perPage) || 1,
      },
    };
  }
}

module.exports = new WishlistService();
