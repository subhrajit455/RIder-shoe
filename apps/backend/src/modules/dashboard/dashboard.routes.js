const express = require('express');
const dashboardController = require('./dashboard.controller');
const authenticate = require('../../core/middleware/authenticate');
const { requirePermission } = require('../../core/middleware/authorize');
const { TOKEN_AUDIENCE, PERMISSIONS } = require('@younora/shared-constants');

const dashboardRouter = express.Router();

dashboardRouter.use(authenticate(TOKEN_AUDIENCE.ADMIN));

dashboardRouter.get(
  '/summary',
  requirePermission(PERMISSIONS.REPORTS_READ),
  (req, res, next) => dashboardController.getSummary(req, res, next)
);

module.exports = dashboardRouter;

