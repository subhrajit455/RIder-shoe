const reviewService = require('./review.service');
const { sendSuccess } = require('../../core/http/response');

class ReviewController {
  async createReview(req, res, next) {
    try {
      const result = await reviewService.createReview(req.user._id, req.body);
      return sendSuccess(res, {
        statusCode: 201,
        message: 'Review submitted successfully',
        data: result,
      });
    } catch (err) {
      next(err);
    }
  }

  async getStorefrontReviews(req, res, next) {
    try {
      const { slug } = req.params;
      const result = await reviewService.getStorefrontReviews(slug, req.query);
      return sendSuccess(res, {
        statusCode: 200,
        message: 'Reviews retrieved successfully',
        data: {
          product: result.product,
          fitSummary: result.fitSummary,
          reviews: result.reviews,
        },
        meta: result.meta,
      });
    } catch (err) {
      next(err);
    }
  }

  async getCustomerReviews(req, res, next) {
    try {
      const result = await reviewService.getCustomerReviews(req.user._id, req.query);
      return sendSuccess(res, {
        statusCode: 200,
        message: 'My reviews retrieved successfully',
        data: result.reviews,
        meta: result.meta,
      });
    } catch (err) {
      next(err);
    }
  }

  async updateReview(req, res, next) {
    try {
      const result = await reviewService.updateReview(req.user._id, req.params.id, req.body);
      return sendSuccess(res, {
        statusCode: 200,
        message: 'Review updated successfully',
        data: result,
      });
    } catch (err) {
      next(err);
    }
  }

  async deleteReview(req, res, next) {
    try {
      const result = await reviewService.deleteReview(req.user._id, req.params.id);
      return sendSuccess(res, {
        statusCode: 200,
        message: 'Review deleted successfully',
        data: result,
      });
    } catch (err) {
      next(err);
    }
  }

  async markHelpful(req, res, next) {
    try {
      const result = await reviewService.markHelpful(req.user._id, req.params.id);
      return sendSuccess(res, {
        statusCode: 200,
        message: 'Review marked as helpful',
        data: result,
      });
    } catch (err) {
      next(err);
    }
  }

  async reportReview(req, res, next) {
    try {
      const result = await reviewService.reportReview(req.user._id, req.params.id);
      return sendSuccess(res, {
        statusCode: 200,
        message: 'Review reported for moderation',
        data: result,
      });
    } catch (err) {
      next(err);
    }
  }
}

module.exports = new ReviewController();
