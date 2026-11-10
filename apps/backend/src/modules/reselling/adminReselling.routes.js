const express = require('express');
const adminResellerController = require('./adminReseller.controller');
const authenticate = require('../../core/middleware/authenticate');
const { requirePermission } = require('../../core/middleware/authorize');
const { TOKEN_AUDIENCE, PERMISSIONS } = require('@younora/shared-constants');

const adminResellingRouter = express.Router();

adminResellingRouter.use(authenticate(TOKEN_AUDIENCE.ADMIN));

adminResellingRouter.get(
  '/orders',
  requirePermission(PERMISSIONS.RESELLERS_MANAGE),
  (req, res, next) => adminResellerController.listResellingOrders(req, res, next)
);

adminResellingRouter.get(
  '/invoices',
  requirePermission(PERMISSIONS.RESELLING_INVOICES_READ),
  (req, res, next) => adminResellerController.listResellingInvoices(req, res, next)
);

module.exports = adminResellingRouter;

