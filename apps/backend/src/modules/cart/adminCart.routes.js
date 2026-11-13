const express = require('express');
const cartController = require('./cart.controller');
const authenticate = require('../../core/middleware/authenticate');
const { requireAnyPermission } = require('../../core/middleware/authorize');
const { TOKEN_AUDIENCE, PERMISSIONS } = require('@younora/shared-constants');

const adminCartRouter = express.Router();

adminCartRouter.use(authenticate(TOKEN_AUDIENCE.ADMIN));

adminCartRouter.get(
  '/',
  requireAnyPermission(
    PERMISSIONS.ORDERS_READ,
    PERMISSIONS.CUSTOMERS_READ,
    PERMISSIONS.COUPONS_MANAGE
  ),
  (req, res, next) => cartController.getAdminCarts(req, res, next)
);

module.exports = adminCartRouter;

