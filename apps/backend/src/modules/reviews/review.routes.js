const express = require('express');
const reviewController = require('./review.controller');
const authenticate = require('../../core/middleware/authenticate');
const validate = require('../../core/middleware/validate');
const {
  createReviewSchema,
  updateReviewSchema,
  listStoreReviewsQuerySchema,
} = require('./review.validation');
const { TOKEN_AUDIENCE } = require('@younora/shared-constants');

const reviewRouter = express.Router();

// Public storefront product reviews: GET /api/v1/reviews/product/:slug
reviewRouter.get(
  '/product/:slug',
  validate({ query: listStoreReviewsQuerySchema }),
  (req, res, next) => reviewController.getStorefrontReviews(req, res, next)
);

// Customer Authenticated Endpoints
const customerAuth = authenticate(TOKEN_AUDIENCE.CUSTOMER);

reviewRouter.post(
  '/',
  customerAuth,
  validate({ body: createReviewSchema }),
  (req, res, next) => reviewController.createReview(req, res, next)
);

reviewRouter.get(
  '/me',
  customerAuth,
  (req, res, next) => reviewController.getCustomerReviews(req, res, next)
);

reviewRouter.patch(
  '/:id',
  customerAuth,
  validate({ body: updateReviewSchema }),
  (req, res, next) => reviewController.updateReview(req, res, next)
);

reviewRouter.delete(
  '/:id',
  customerAuth,
  (req, res, next) => reviewController.deleteReview(req, res, next)
);

reviewRouter.post(
  '/:id/helpful',
  customerAuth,
  (req, res, next) => reviewController.markHelpful(req, res, next)
);

reviewRouter.post(
  '/:id/report',
  customerAuth,
  (req, res, next) => reviewController.reportReview(req, res, next)
);

module.exports = reviewRouter;

