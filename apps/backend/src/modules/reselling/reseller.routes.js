const express = require('express');
const resellerController = require('./reseller.controller');
const authenticate = require('../../core/middleware/authenticate');
const { TOKEN_AUDIENCE } = require('@younora/shared-constants');

const resellerRouter = express.Router();

// Public route: reselling public configuration
resellerRouter.get('/settings', (req, res, next) =>
  resellerController.getSettings(req, res, next)
);

resellerRouter.use(authenticate(TOKEN_AUDIENCE.CUSTOMER));

resellerRouter.post('/activate', (req, res, next) =>
  resellerController.activate(req, res, next)
);

resellerRouter.post('/apply', (req, res, next) =>
  resellerController.apply(req, res, next)
);

resellerRouter.get('/me', (req, res, next) =>
  resellerController.getMe(req, res, next)
);

resellerRouter.patch('/me', (req, res, next) =>
  resellerController.updateMe(req, res, next)
);

resellerRouter.post('/shares', (req, res, next) =>
  resellerController.createShare(req, res, next)
);

resellerRouter.get('/shares', (req, res, next) =>
  resellerController.listShares(req, res, next)
);

resellerRouter.patch('/shares/:id', (req, res, next) =>
  resellerController.updateShare(req, res, next)
);

resellerRouter.get('/wallet', (req, res, next) =>
  resellerController.getWallet(req, res, next)
);

resellerRouter.post('/payouts', (req, res, next) =>
  resellerController.requestPayout(req, res, next)
);

resellerRouter.get('/payouts', (req, res, next) =>
  resellerController.listPayouts(req, res, next)
);

resellerRouter.get('/orders', (req, res, next) =>
  resellerController.getOrders(req, res, next)
);

module.exports = resellerRouter;
