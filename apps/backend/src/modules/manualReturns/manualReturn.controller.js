const manualReturnService = require('./manualReturn.service');
const { sendSuccess } = require('../../core/http/response');

class ManualReturnController {
  async createManualReturn(req, res, next) {
    try {
      const result = await manualReturnService.createManualReturn(req.user, req.body);
      return sendSuccess(res, {
        statusCode: 201,
        message: 'Manual return recorded successfully',
        data: result,
      });
    } catch (err) {
      next(err);
    }
  }

  async listManualReturns(req, res, next) {
    try {
      const result = await manualReturnService.listManualReturns(req.query);
      return sendSuccess(res, {
        statusCode: 200,
        message: 'Manual returns retrieved successfully',
        data: result.returns,
        meta: result.meta,
      });
    } catch (err) {
      next(err);
    }
  }

  async getManualReturnById(req, res, next) {
    try {
      const result = await manualReturnService.getManualReturnById(req.params.id);
      return sendSuccess(res, {
        statusCode: 200,
        message: 'Manual return details retrieved successfully',
        data: result,
      });
    } catch (err) {
      next(err);
    }
  }
}

module.exports = new ManualReturnController();
