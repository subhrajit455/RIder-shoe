const dashboardService = require('./dashboard.service');
const { sendSuccess } = require('../../core/http/response');

class DashboardController {
  async getSummary(req, res, next) {
    try {
      const { period, startDate, endDate } = req.query;
      const data = await dashboardService.getDashboardSummary({
        period,
        startDate,
        endDate,
      });

      return sendSuccess(res, {
        message: 'Dashboard KPIs retrieved successfully',
        data,
      });
    } catch (err) {
      next(err);
    }
  }
}

module.exports = new DashboardController();

