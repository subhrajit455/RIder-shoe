const express = require('express');
const shippingController = require('./shipping.controller');

const webhookRouter = express.Router();

// Public webhook endpoint for Bigship tracking updates
webhookRouter.post('/bigship', (req, res, next) =>
  shippingController.handleBigshipWebhook(req, res, next)
);

module.exports = webhookRouter;

