const wishlistService = require('./wishlist.service');
const { sendSuccess } = require('../../core/http/response');

class WishlistController {
  _getAuthContext(req) {
    const customerId = req.user?._id || req.user?.id || null;
    // Guest accounts disabled - guestToken commented out:
    // const guestToken =
    //   req.headers['x-guest-token'] ||
    //   req.query.guestToken ||
    //   req.body?.guestToken ||
    //   null;

    return { customerId, guestToken: null };
  }

  async getWishlist(req, res, next) {
    try {
      const { customerId, guestToken } = this._getAuthContext(req);
      const result = await wishlistService.getWishlist({ customerId, guestToken }, req.query);
      return sendSuccess(res, {
        message: 'Wishlist retrieved successfully',
        data: result.data,
        meta: result.meta,
      });
    } catch (err) {
      return next(err);
    }
  }

  async addToWishlist(req, res, next) {
    try {
      const { customerId, guestToken } = this._getAuthContext(req);
      const data = await wishlistService.addToWishlist(
        { customerId, guestToken },
        req.params.productId
      );
      return sendSuccess(res, {
        statusCode: 201,
        message: 'Product added to wishlist',
        data,
      });
    } catch (err) {
      return next(err);
    }
  }

  async removeFromWishlist(req, res, next) {
    try {
      const { customerId, guestToken } = this._getAuthContext(req);
      const data = await wishlistService.removeFromWishlist(
        { customerId, guestToken },
        req.params.productId
      );
      return sendSuccess(res, {
        message: 'Product removed from wishlist',
        data,
      });
    } catch (err) {
      return next(err);
    }
  }

  async checkInWishlist(req, res, next) {
    try {
      const { customerId, guestToken } = this._getAuthContext(req);
      const data = await wishlistService.checkInWishlist(
        { customerId, guestToken },
        req.params.productId
      );
      return sendSuccess(res, {
        message: 'Wishlist status checked',
        data,
      });
    } catch (err) {
      return next(err);
    }
  }

  async mergeWishlist(req, res, next) {
    try {
      const customerId = req.user?._id;
      // Guest accounts disabled - guestToken commented out:
      // const guestToken =
      //   req.body?.guestToken ||
      //   req.headers['x-guest-token'] ||
      //   req.query.guestToken;

      const result = await wishlistService.mergeWishlist({
        customerId,
        guestToken: null,
        productIds: req.body?.productIds || [],
      });

      return sendSuccess(res, {
        message: 'Wishlist synced successfully',
        data: result.data,
        meta: result.meta,
      });
    } catch (err) {
      return next(err);
    }
  }

  async getAdminWishlists(req, res, next) {
    try {
      const { search = '', page = 1, limit = 20 } = req.query;
      const result = await wishlistService.listAdminWishlists({ search, page, limit });

      return sendSuccess(res, {
        message: 'Admin wishlists retrieved successfully',
        data: result.data,
        meta: result.meta,
      });
    } catch (err) {
      return next(err);
    }
  }
}

module.exports = new WishlistController();

