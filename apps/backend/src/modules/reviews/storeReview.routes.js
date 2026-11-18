const express = require('express');
const reviewController = require('./review.controller');
const validate = require('../../core/middleware/validate');
const { listStoreReviewsQuerySchema } = require('./review.validation');

const storeReviewRouter = express.Router();

storeReviewRouter.get(
  '/products/:slug/reviews',
  validate({ query: listStoreReviewsQuerySchema }),
  (req, res, next) => reviewController.getStorefrontReviews(req, res, next)
);

module.exports = storeReviewRouter;

