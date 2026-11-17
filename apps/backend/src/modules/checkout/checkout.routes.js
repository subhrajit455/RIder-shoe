const express = require('express');
const checkoutController = require('./checkout.controller');
const validate = require('../../core/middleware/validate');
const authenticate = require('../../core/middleware/authenticate');
const { checkoutPreviewSchema, checkoutPlaceSchema } = require('../orders/order.validation');
const { TOKEN_AUDIENCE } = require('@younora/shared-constants');

const checkoutRouter = express.Router();

// Guest checkout preview disabled - customer authentication is mandatory
checkoutRouter.post(
  '/preview',
  authenticate(TOKEN_AUDIENCE.CUSTOMER),
  validate({ body: checkoutPreviewSchema }),
  (req, res, next) => checkoutController.previewCheckout(req, res, next)
);

checkoutRouter.post(
  '/place',
  authenticate(TOKEN_AUDIENCE.CUSTOMER),
  validate({ body: checkoutPlaceSchema }),
  (req, res, next) => checkoutController.placeOrder(req, res, next)
);

module.exports = checkoutRouter;

