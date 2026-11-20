const { Router } = require('express');
const { sendSuccess } = require('../core/http/response');
const { getDatabaseStatus } = require('../config/db');
const AppError = require('../core/errors/appError');
const ERROR_CODES = require('../core/errors/errorCodes');

const router = Router();

/**
 * @route GET /
 * @desc Root landing and liveness indicator for orchestrators (Render, AWS, GCP) and web visitors
 */
router.get('/', (req, res) => {
  return sendSuccess(res, {
    message: 'Younora Core API is running',
    data: {
      service: 'younora-backend',
      status: 'healthy',
      version: '1.0.0',
      docs: '/api-docs',
      uptime: process.uptime(),
      timestamp: new Date().toISOString(),
    },
  });
});

/**
 * @route HEAD /
 * @desc Lightweight head probe for load balancers
 */
router.head('/', (req, res) => {
  res.status(200).end();
});

/**
 * @route GET /health
 * @desc Liveness probe — checks if HTTP server is running
 */
router.get('/health', (req, res) => {
  return sendSuccess(res, {
    message: 'Server is healthy',
    data: {
      uptime: process.uptime(),
      timestamp: new Date().toISOString(),
      service: 'younora-backend',
    },
  });
});

/**
 * @route HEAD /health
 * @desc Head probe for /health
 */
router.head('/health', (req, res) => {
  res.status(200).end();
});

/**
 * @route GET /health/ready
 * @desc Readiness probe — checks if database connections are operational
 */
router.get('/health/ready', (req, res, next) => {
  const dbStatus = getDatabaseStatus();

  if (dbStatus !== 'connected') {
    return next(
      new AppError(
        503,
        ERROR_CODES.SERVICE_UNAVAILABLE,
        'Database connection is not ready',
        [{ field: 'database', message: `Status is ${dbStatus}` }]
      )
    );
  }

  return sendSuccess(res, {
    message: 'Server and dependencies are ready',
    data: {
      uptime: process.uptime(),
      database: dbStatus,
      timestamp: new Date().toISOString(),
    },
  });
});

module.exports = router;

