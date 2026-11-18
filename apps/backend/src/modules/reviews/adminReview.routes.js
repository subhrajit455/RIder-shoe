const express = require('express');
const adminReviewController = require('./adminReview.controller');
const authenticate = require('../../core/middleware/authenticate');
const { requirePermission } = require('../../core/middleware/authorize');
const validate = require('../../core/middleware/validate');
const {
  updateReviewStatusSchema,
  adminReplySchema,
  bulkReviewStatusSchema,
  listAdminReviewsQuerySchema,
} = require('./review.validation');
const { TOKEN_AUDIENCE, PERMISSIONS } = require('@younora/shared-constants');

const adminReviewRouter = express.Router();

adminReviewRouter.use(authenticate(TOKEN_AUDIENCE.ADMIN));

adminReviewRouter.get(
  '/',
  requirePermission(PERMISSIONS.REVIEWS_MANAGE),
  validate({ query: listAdminReviewsQuerySchema }),
  (req, res, next) => adminReviewController.listAdminReviews(req, res, next)
);

adminReviewRouter.patch(
  '/:id/status',
  requirePermission(PERMISSIONS.REVIEWS_MANAGE),
  validate({ body: updateReviewStatusSchema }),
  (req, res, next) => adminReviewController.updateReviewStatus(req, res, next)
);

adminReviewRouter.post(
  '/:id/reply',
  requirePermission(PERMISSIONS.REVIEWS_MANAGE),
  validate({ body: adminReplySchema }),
  (req, res, next) => adminReviewController.replyToReview(req, res, next)
);

adminReviewRouter.delete(
  '/:id',
  requirePermission(PERMISSIONS.REVIEWS_MANAGE),
  (req, res, next) => adminReviewController.deleteReview(req, res, next)
);

adminReviewRouter.post(
  '/bulk-status',
  requirePermission(PERMISSIONS.REVIEWS_MANAGE),
  validate({ body: bulkReviewStatusSchema }),
  (req, res, next) => adminReviewController.bulkUpdateStatus(req, res, next)
);

module.exports = adminReviewRouter;

