const express = require('express');
const reportsController = require('./reports.controller');
const authenticate = require('../../core/middleware/authenticate');
const { requirePermission } = require('../../core/middleware/authorize');
const { TOKEN_AUDIENCE, PERMISSIONS } = require('@younora/shared-constants');

const reportsRouter = express.Router();

reportsRouter.use(authenticate(TOKEN_AUDIENCE.ADMIN));

const requireReports = requirePermission(PERMISSIONS.REPORTS_READ);

reportsRouter.get('/sales', requireReports, (req, res, next) =>
  reportsController.getSalesReport(req, res, next)
);

reportsRouter.get('/gst-invoices', requireReports, (req, res, next) =>
  reportsController.getGstInvoicesReport(req, res, next)
);

reportsRouter.get('/batch-wise', requireReports, (req, res, next) =>
  reportsController.getBatchWiseReport(req, res, next)
);

reportsRouter.get('/manual-returns', requireReports, (req, res, next) =>
  reportsController.getManualReturnsReport(req, res, next)
);

reportsRouter.get('/reselling', requireReports, (req, res, next) =>
  reportsController.getResellingReport(req, res, next)
);

reportsRouter.get('/reseller-margins', requireReports, (req, res, next) =>
  reportsController.getResellerMarginsReport(req, res, next)
);

reportsRouter.get('/reseller-liability', requireReports, (req, res, next) =>
  reportsController.getResellerLiabilityReport(req, res, next)
);

reportsRouter.get('/customers', requireReports, (req, res, next) =>
  reportsController.getCustomersReport(req, res, next)
);

module.exports = reportsRouter;

