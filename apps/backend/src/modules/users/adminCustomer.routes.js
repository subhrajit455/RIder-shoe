const express = require('express');
const adminCustomerController = require('./adminCustomer.controller');
const authenticate = require('../../core/middleware/authenticate');
const { requirePermission } = require('../../core/middleware/authorize');
const { TOKEN_AUDIENCE, PERMISSIONS } = require('@younora/shared-constants');

const adminCustomerRouter = express.Router();

adminCustomerRouter.use(authenticate(TOKEN_AUDIENCE.ADMIN));

adminCustomerRouter.get(
  '/',
  requirePermission(PERMISSIONS.CUSTOMERS_READ),
  (req, res, next) => adminCustomerController.listCustomers(req, res, next)
);

adminCustomerRouter.post(
  '/',
  requirePermission(PERMISSIONS.CUSTOMERS_MANAGE),
  (req, res, next) => adminCustomerController.createCustomer(req, res, next)
);

adminCustomerRouter.get(
  '/:id',
  requirePermission(PERMISSIONS.CUSTOMERS_READ),
  (req, res, next) => adminCustomerController.getCustomerById(req, res, next)
);

adminCustomerRouter.patch(
  '/:id/block',
  requirePermission(PERMISSIONS.CUSTOMERS_MANAGE),
  (req, res, next) => adminCustomerController.updateBlockStatus(req, res, next)
);

adminCustomerRouter.patch(
  '/:id/cod-restriction',
  requirePermission(PERMISSIONS.CUSTOMERS_MANAGE),
  (req, res, next) => adminCustomerController.updateCodRestriction(req, res, next)
);

adminCustomerRouter.post(
  '/:id/notes',
  requirePermission(PERMISSIONS.CUSTOMERS_MANAGE),
  (req, res, next) => adminCustomerController.addAdminNote(req, res, next)
);

module.exports = adminCustomerRouter;

