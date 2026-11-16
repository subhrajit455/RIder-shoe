const express = require('express');
const shippingPriceController = require('./shippingPrice.controller');
const authenticate = require('../../core/middleware/authenticate');
const { requirePermission } = require('../../core/middleware/authorize');
const { TOKEN_AUDIENCE, PERMISSIONS } = require('@younora/shared-constants');

const adminShippingPriceRouter = express.Router();
adminShippingPriceRouter.use(authenticate(TOKEN_AUDIENCE.ADMIN));

adminShippingPriceRouter.get(
  '/',
  requirePermission(PERMISSIONS.SHIPPING_MANAGE),
  (req, res, next) => shippingPriceController.listShippingPrices(req, res, next)
);

adminShippingPriceRouter.post(
  '/',
  requirePermission(PERMISSIONS.SHIPPING_MANAGE),
  (req, res, next) => shippingPriceController.createShippingPrice(req, res, next)
);

adminShippingPriceRouter.put(
  '/:id',
  requirePermission(PERMISSIONS.SHIPPING_MANAGE),
  (req, res, next) => shippingPriceController.updateShippingPrice(req, res, next)
);

adminShippingPriceRouter.delete(
  '/:id',
  requirePermission(PERMISSIONS.SHIPPING_MANAGE),
  (req, res, next) => shippingPriceController.deleteShippingPrice(req, res, next)
);

const storeShippingPriceRouter = express.Router();

storeShippingPriceRouter.get('/:pincode', (req, res, next) =>
  shippingPriceController.getShippingPriceByPincode(req, res, next)
);

module.exports = {
  adminShippingPriceRouter,
  storeShippingPriceRouter,
};
