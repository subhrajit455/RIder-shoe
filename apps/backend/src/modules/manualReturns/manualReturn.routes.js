const express = require('express');
const manualReturnController = require('./manualReturn.controller');
const authenticate = require('../../core/middleware/authenticate');
const { requirePermission } = require('../../core/middleware/authorize');
const validate = require('../../core/middleware/validate');
const {
  createManualReturnSchema,
  listManualReturnsQuerySchema,
} = require('./manualReturn.validation');
const { TOKEN_AUDIENCE, PERMISSIONS } = require('@younora/shared-constants');

const manualReturnRouter = express.Router();

manualReturnRouter.use(authenticate(TOKEN_AUDIENCE.ADMIN));

manualReturnRouter.post(
  '/',
  requirePermission(PERMISSIONS.MANUAL_RETURNS_MANAGE),
  validate({ body: createManualReturnSchema }),
  (req, res, next) => manualReturnController.createManualReturn(req, res, next)
);

manualReturnRouter.get(
  '/',
  requirePermission(PERMISSIONS.MANUAL_RETURNS_MANAGE),
  validate({ query: listManualReturnsQuerySchema }),
  (req, res, next) => manualReturnController.listManualReturns(req, res, next)
);

manualReturnRouter.get(
  '/:id',
  requirePermission(PERMISSIONS.MANUAL_RETURNS_MANAGE),
  (req, res, next) => manualReturnController.getManualReturnById(req, res, next)
);

module.exports = manualReturnRouter;

