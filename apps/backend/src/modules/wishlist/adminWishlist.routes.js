const express = require('express');
const wishlistController = require('./wishlist.controller');
const authenticate = require('../../core/middleware/authenticate');
const { requireAnyPermission } = require('../../core/middleware/authorize');
const { TOKEN_AUDIENCE, PERMISSIONS } = require('@younora/shared-constants');

const adminWishlistRouter = express.Router();

adminWishlistRouter.use(authenticate(TOKEN_AUDIENCE.ADMIN));

adminWishlistRouter.get(
  '/',
  requireAnyPermission(
    PERMISSIONS.ORDERS_READ,
    PERMISSIONS.CUSTOMERS_READ,
    PERMISSIONS.COUPONS_MANAGE
  ),
  (req, res, next) => wishlistController.getAdminWishlists(req, res, next)
);

module.exports = adminWishlistRouter;

