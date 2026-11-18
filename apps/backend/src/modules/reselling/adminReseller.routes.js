const express = require('express');
const adminResellerController = require('./adminReseller.controller');
const authenticate = require('../../core/middleware/authenticate');
const { requirePermission } = require('../../core/middleware/authorize');
const { TOKEN_AUDIENCE, PERMISSIONS } = require('@younora/shared-constants');

const adminResellerRouter = express.Router();

adminResellerRouter.use(authenticate(TOKEN_AUDIENCE.ADMIN));

adminResellerRouter.get(
  '/',
  requirePermission(PERMISSIONS.RESELLERS_MANAGE),
  (req, res, next) => adminResellerController.listResellers(req, res, next)
);

adminResellerRouter.get(
  '/:id',
  requirePermission(PERMISSIONS.RESELLERS_MANAGE),
  (req, res, next) => adminResellerController.getReseller(req, res, next)
);

adminResellerRouter.patch(
  '/:id/approve',
  requirePermission(PERMISSIONS.RESELLERS_MANAGE),
  (req, res, next) => adminResellerController.approve(req, res, next)
);

adminResellerRouter.patch(
  '/:id/reject',
  requirePermission(PERMISSIONS.RESELLERS_MANAGE),
  (req, res, next) => adminResellerController.reject(req, res, next)
);

adminResellerRouter.patch(
  '/:id/suspend',
  requirePermission(PERMISSIONS.RESELLERS_MANAGE),
  (req, res, next) => adminResellerController.suspend(req, res, next)
);

adminResellerRouter.patch(
  '/:id/reactivate',
  requirePermission(PERMISSIONS.RESELLERS_MANAGE),
  (req, res, next) => adminResellerController.reactivate(req, res, next)
);

adminResellerRouter.patch(
  '/:id/kyc',
  requirePermission(PERMISSIONS.RESELLERS_MANAGE),
  (req, res, next) => adminResellerController.updateKyc(req, res, next)
);

adminResellerRouter.post(
  '/:id/wallet/adjust',
  requirePermission(PERMISSIONS.RESELLERS_MANAGE),
  (req, res, next) => adminResellerController.adjustWallet(req, res, next)
);

module.exports = adminResellerRouter;
