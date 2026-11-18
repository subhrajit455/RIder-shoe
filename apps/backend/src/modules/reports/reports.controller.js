const reportsService = require('./reports.service');
const { sendSuccess } = require('../../core/http/response');
const { PERMISSIONS } = require('@younora/shared-constants');

function handleReportResponse(res, result, title) {
  if (result.isCsv) {
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', `attachment; filename="${result.filename}"`);
    return res.status(200).send(result.csv);
  }

  if (Array.isArray(result)) {
    return sendSuccess(res, {
      message: `${title} retrieved successfully`,
      data: result,
      meta: { total: result.length },
    });
  }

  const data = {
    columns: result.columns,
    rows: result.rows,
  };
  if (result.summary) {
    data.summary = result.summary;
  }

  return sendSuccess(res, {
    message: `${title} retrieved successfully`,
    data,
    meta: { total: result.total },
  });
}

class ReportsController {
  async getSalesReport(req, res, next) {
    try {
      const startDate = req.query.startDate || req.query.from;
      const endDate = req.query.endDate || req.query.to;
      const { format } = req.query;
      const result = await reportsService.getSalesReport({ startDate, endDate, format });
      return handleReportResponse(res, result, 'Sales report');
    } catch (err) {
      next(err);
    }
  }

  async getGstInvoicesReport(req, res, next) {
    try {
      const startDate = req.query.startDate || req.query.from;
      const endDate = req.query.endDate || req.query.to;
      const { format } = req.query;
      const result = await reportsService.getGstInvoicesReport({ startDate, endDate, format });
      return handleReportResponse(res, result, 'GST invoices report');
    } catch (err) {
      next(err);
    }
  }

  async getBatchWiseReport(req, res, next) {
    try {
      const { format } = req.query;
      const canViewCost =
        req.user?.role === 'SUPER_ADMIN' ||
        (Array.isArray(req.user?.permissions) &&
          req.user.permissions.includes(PERMISSIONS.INVENTORY_VIEW_COST));

      const result = await reportsService.getBatchWiseReport({ format, canViewCost });
      return handleReportResponse(res, result, 'Batch-wise inventory report');
    } catch (err) {
      next(err);
    }
  }

  async getManualReturnsReport(req, res, next) {
    try {
      const startDate = req.query.startDate || req.query.from;
      const endDate = req.query.endDate || req.query.to;
      const { format } = req.query;
      const result = await reportsService.getManualReturnsReport({ startDate, endDate, format });
      return handleReportResponse(res, result, 'Manual returns report');
    } catch (err) {
      next(err);
    }
  }

  async getResellingReport(req, res, next) {
    try {
      const { format } = req.query;
      const result = await reportsService.getResellingReport({ format });
      return handleReportResponse(res, result, 'Reselling report');
    } catch (err) {
      next(err);
    }
  }

  async getCustomersReport(req, res, next) {
    try {
      const { format } = req.query;
      const result = await reportsService.getCustomersReport({ format });
      return handleReportResponse(res, result, 'Customers report');
    } catch (err) {
      next(err);
    }
  }

  async getResellerMarginsReport(req, res, next) {
    try {
      const startDate = req.query.startDate || req.query.from;
      const endDate = req.query.endDate || req.query.to;
      const { status, format } = req.query;
      const result = await reportsService.getResellerMarginsReport({
        startDate,
        endDate,
        status,
        format,
      });
      return handleReportResponse(res, result, 'Reseller margins report');
    } catch (err) {
      next(err);
    }
  }

  async getResellerLiabilityReport(req, res, next) {
    try {
      const { format } = req.query;
      const result = await reportsService.getResellerLiabilityReport({ format });
      return handleReportResponse(res, result, 'Reseller liability report');
    } catch (err) {
      next(err);
    }
  }
}

module.exports = new ReportsController();

