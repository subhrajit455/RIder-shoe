const cartService = require('./cart.service');
const { sendSuccess } = require('../../core/http/response');

class CartController {
  _getAuthContext(req) {
    const customerId = req.user?._id || null;
    // Guest accounts disabled - guestToken commented out:
    // const guestToken =
    //   req.headers['x-guest-token'] ||
    //   req.query.guestToken ||
    //   req.body?.guestToken ||
    //   null;
    return { customerId, guestToken: null };
  }

  async getCart(req, res, next) {
    try {
      const { customerId, guestToken } = this._getAuthContext(req);
      const deliveryPincode = req.query.pincode || null;
      const paymentMethod = req.query.paymentMethod || null;

      const data = await cartService.getCartDetails({
        customerId,
        guestToken,
        deliveryPincode,
        paymentMethod,
      });

      return sendSuccess(res, {
        message: 'Cart retrieved successfully',
        data,
      });
    } catch (err) {
      return next(err);
    }
  }

  async addItem(req, res, next) {
    try {
      const { customerId, guestToken } = this._getAuthContext(req);
      const { variantId, productId, color, size, qty, shareToken } = req.body;

      const data = await cartService.addItem({
        customerId,
        guestToken,
        variantId,
        productId,
        color,
        size,
        qty,
        shareToken,
      });

      return sendSuccess(res, {
        statusCode: 201,
        message: 'Item added to cart',
        data,
      });
    } catch (err) {
      return next(err);
    }
  }

  async updateItemQty(req, res, next) {
    try {
      const { customerId, guestToken } = this._getAuthContext(req);
      const { variantId } = req.params;
      const { qty } = req.body;

      const data = await cartService.updateItemQty({
        customerId,
        guestToken,
        variantId,
        qty,
      });

      return sendSuccess(res, {
        message: 'Cart item updated',
        data,
      });
    } catch (err) {
      return next(err);
    }
  }

  async removeItem(req, res, next) {
    try {
      const { customerId, guestToken } = this._getAuthContext(req);
      const { variantId } = req.params;

      const data = await cartService.removeItem({
        customerId,
        guestToken,
        variantId,
      });

      return sendSuccess(res, {
        message: 'Item removed from cart',
        data,
      });
    } catch (err) {
      return next(err);
    }
  }

  async clearCart(req, res, next) {
    try {
      const { customerId, guestToken } = this._getAuthContext(req);

      const data = await cartService.clearCart({
        customerId,
        guestToken,
      });

      return sendSuccess(res, {
        message: 'Cart cleared successfully',
        data,
      });
    } catch (err) {
      return next(err);
    }
  }

  async applyCoupon(req, res, next) {
    try {
      const { customerId, guestToken } = this._getAuthContext(req);
      const { code } = req.body;

      const data = await cartService.applyCoupon({
        customerId,
        guestToken,
        code,
      });

      return sendSuccess(res, {
        message: 'Coupon applied successfully',
        data,
      });
    } catch (err) {
      return next(err);
    }
  }

  async removeCoupon(req, res, next) {
    try {
      const { customerId, guestToken } = this._getAuthContext(req);

      const data = await cartService.removeCoupon({
        customerId,
        guestToken,
      });

      return sendSuccess(res, {
        message: 'Coupon removed from cart',
        data,
      });
    } catch (err) {
      return next(err);
    }
  }

  async mergeCart(req, res, next) {
    try {
      const customerId = req.user?._id;
      // Guest accounts disabled - guestToken commented out:
      // const guestToken =
      //   req.body?.guestToken ||
      //   req.headers['x-guest-token'] ||
      //   req.query.guestToken;

      const data = await cartService.mergeCart({
        customerId,
        guestToken: null,
        items: req.body?.items || [],
      });

      return sendSuccess(res, {
        message: 'Cart synced successfully',
        data,
      });
    } catch (err) {
      return next(err);
    }
  }

  async getAdminCarts(req, res, next) {
    try {
      const { search = '', page = 1, limit = 20 } = req.query;
      const result = await cartService.listAdminCarts({ search, page, limit });

      return sendSuccess(res, {
        message: 'Admin carts retrieved successfully',
        data: result.data,
        meta: result.meta,
      });
    } catch (err) {
      return next(err);
    }
  }
}

module.exports = new CartController();

