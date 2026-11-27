const express = require('express');
const adminResellerController = require('./adminReseller.controller');
const authenticate = require('../../core/middleware/authenticate');
const { requirePermission } = require('../../core/middleware/authorize');
const { TOKEN_AUDIENCE, PERMISSIONS } = require('@younora/shared-constants');

const adminPayoutRouter = express.Router();

adminPayoutRouter.use(authenticate(TOKEN_AUDIENCE.ADMIN));

adminPayoutRouter.get(
  '/',
  requirePermission(PERMISSIONS.PAYOUTS_MANAGE),
  (req, res, next) => adminResellerController.listPayouts(req, res, next)
);

adminPayoutRouter.get(
  '/export',
  requirePermission(PERMISSIONS.PAYOUTS_MANAGE),
  (req, res, next) => adminResellerController.exportPayoutsCsv(req, res, next)
);

adminPayoutRouter.get(
  '/:id',
  requirePermission(PERMISSIONS.PAYOUTS_MANAGE),
  (req, res, next) => adminResellerController.getPayoutDetails(req, res, next)
);

adminPayoutRouter.post(
  '/:id/approve',
  requirePermission(PERMISSIONS.PAYOUTS_MANAGE),
  (req, res, next) => adminResellerController.approvePayout(req, res, next)
);

adminPayoutRouter.patch(
  '/:id/approve',
  requirePermission(PERMISSIONS.PAYOUTS_MANAGE),
  (req, res, next) => adminResellerController.approvePayout(req, res, next)
);

adminPayoutRouter.post(
  '/:id/mark-paid',
  requirePermission(PERMISSIONS.PAYOUTS_MANAGE),
  (req, res, next) => adminResellerController.markPayoutPaid(req, res, next)
);

adminPayoutRouter.patch(
  '/:id/mark-paid',
  requirePermission(PERMISSIONS.PAYOUTS_MANAGE),
  (req, res, next) => adminResellerController.markPayoutPaid(req, res, next)
);

adminPayoutRouter.post(
  '/:id/reject',
  requirePermission(PERMISSIONS.PAYOUTS_MANAGE),
  (req, res, next) => adminResellerController.rejectPayout(req, res, next)
);

adminPayoutRouter.patch(
  '/:id/reject',
  requirePermission(PERMISSIONS.PAYOUTS_MANAGE),
  (req, res, next) => adminResellerController.rejectPayout(req, res, next)
);

module.exports = adminPayoutRouter;

