const express = require('express');
const paymentController = require('./payment.controller');
const authenticate = require('../../core/middleware/authenticate');
const { TOKEN_AUDIENCE } = require('@younora/shared-constants');

const paymentRouter = express.Router();

paymentRouter.post(
  '/razorpay/initialize/:orderNo',
  authenticate(TOKEN_AUDIENCE.CUSTOMER),
  (req, res, next) => paymentController.initializePayment(req, res, next)
);

paymentRouter.post(
  '/razorpay/verify',
  authenticate(TOKEN_AUDIENCE.CUSTOMER),
  (req, res, next) => paymentController.verifyPayment(req, res, next)
);

paymentRouter.post('/razorpay/webhook', (req, res, next) =>
  paymentController.handleWebhook(req, res, next)
);

module.exports = paymentRouter;

