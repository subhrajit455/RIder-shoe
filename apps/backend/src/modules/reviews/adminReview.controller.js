const reviewService = require('./review.service');
const { sendSuccess } = require('../../core/http/response');

class AdminReviewController {
  async listAdminReviews(req, res, next) {
    try {
      const result = await reviewService.listAdminReviews(req.query);
      return sendSuccess(res, {
        statusCode: 200,
        message: 'Reviews retrieved for moderation',
        data: result.reviews,
        meta: result.meta,
      });
    } catch (err) {
      next(err);
    }
  }

  async updateReviewStatus(req, res, next) {
    try {
      const result = await reviewService.updateReviewStatusAdmin(
        req.params.id,
        req.body,
        req.user
      );
      return sendSuccess(res, {
        statusCode: 200,
        message: 'Review status updated',
        data: result,
      });
    } catch (err) {
      next(err);
    }
  }

  async replyToReview(req, res, next) {
    try {
      const result = await reviewService.replyToReviewAdmin(
        req.params.id,
        req.body,
        req.user
      );
      return sendSuccess(res, {
        statusCode: 200,
        message: 'Admin reply posted to review',
        data: result,
      });
    } catch (err) {
      next(err);
    }
  }

  async deleteReview(req, res, next) {
    try {
      const result = await reviewService.deleteReviewAdmin(req.params.id, req.user);
      return sendSuccess(res, {
        statusCode: 200,
        message: 'Review deleted by admin',
        data: result,
      });
    } catch (err) {
      next(err);
    }
  }

  async bulkUpdateStatus(req, res, next) {
    try {
      const result = await reviewService.bulkUpdateReviewStatusAdmin(req.body, req.user);
      return sendSuccess(res, {
        statusCode: 200,
        message: 'Reviews updated in bulk',
        data: result,
      });
    } catch (err) {
      next(err);
    }
  }
}

module.exports = new AdminReviewController();
