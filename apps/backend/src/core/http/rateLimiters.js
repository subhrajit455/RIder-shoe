const rateLimit = require('express-rate-limit');
const { env } = require('../../config/env');
const AppError = require('../errors/appError');
const ERROR_CODES = require('../errors/errorCodes');

function createLimiter({ windowMs, max, message, keyPrefix, skipTestOverride = false }) {
  const isTest = env.NODE_ENV === 'test' && !skipTestOverride;

  return rateLimit({
    windowMs,
    // When in test environment, allow high volume unless explicitly testing rate limits
    max: isTest ? 1000 : max,
    standardHeaders: true,
    legacyHeaders: false,
    keyGenerator: (req) => `${keyPrefix || 'rl'}:${req.ip || 'ip'}`,
    handler: (req, res, next) => {
      next(
        new AppError(
          429,
          ERROR_CODES.RATE_LIMIT_EXCEEDED,
          message || 'Too many requests, please try again later'
        )
      );
    },
  });
}

// 1. Strict Auth Limiter: 10 attempts per 15 minutes
const authLimiter = createLimiter({
  windowMs: 15 * 60 * 1000,
  max: 10,
  message: 'Too many authentication attempts, please try again after 15 minutes',
  keyPrefix: 'auth',
});

// 2. Storefront Search & Batch Public Lookup: 60 requests per minute
const searchLimiter = createLimiter({
  windowMs: 60 * 1000,
  max: 60,
  message: 'Search rate limit exceeded, please slow down',
  keyPrefix: 'search',
});

// 3. Reseller Share Link Resolution: 60 requests per minute
const shareLinkLimiter = createLimiter({
  windowMs: 60 * 1000,
  max: 60,
  message: 'Too many share link requests, please slow down',
  keyPrefix: 'share',
});

// 4. Checkout / Order Creation: 15 orders per 15 minutes per IP
const checkoutLimiter = createLimiter({
  windowMs: 15 * 60 * 1000,
  max: 15,
  message: 'Too many order attempts, please try again shortly',
  keyPrefix: 'checkout',
});

// 5. External Webhooks Limiter: 120 calls per minute
const webhookLimiter = createLimiter({
  windowMs: 60 * 1000,
  max: 120,
  message: 'Webhook rate limit exceeded',
  keyPrefix: 'webhook',
});

module.exports = {
  createLimiter,
  authLimiter,
  searchLimiter,
  shareLinkLimiter,
  checkoutLimiter,
  webhookLimiter,
};
