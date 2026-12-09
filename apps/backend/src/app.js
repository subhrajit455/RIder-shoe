const path = require('path');
const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const compression = require('compression');
const rateLimit = require('express-rate-limit');
const mongoSanitize = require('express-mongo-sanitize');
const hpp = require('hpp');
const cookieParser = require('cookie-parser');
const pinoHttp = require('pino-http');

const { env } = require('./config/env');
const logger = require('./core/logger');
const requestIdMiddleware = require('./core/http/requestId');
const {
  authLimiter,
  searchLimiter,
  checkoutLimiter,
  webhookLimiter,
} = require('./core/http/rateLimiters');
const healthRoutes = require('./routes/health.routes');
const docsRoutes = require('./routes/docs.routes');
const authRoutes = require('./modules/auth/auth.routes');
const usersRoutes = require('./modules/users/users.routes');
const auditRoutes = require('./modules/audit/audit.routes');
const notificationsRoutes = require('./modules/notifications/notifications.routes');
const devEmitterRoutes = require('./modules/notifications/devEmitter.routes');
const { registerNotificationSubscribers } = require('./modules/notifications/notifications.subscriber');
const { adminCatalogRouter, storeMenuRouter } = require('./modules/catalog/catalog.routes');
const uploadRouter = require('./modules/catalog/upload.routes');
const productRouter = require('./modules/catalog/product.routes');
const storeProductRouter = require('./modules/catalog/storeProduct.routes');
const inventoryRouter = require('./modules/inventory/inventory.routes');
const storeBatchRouter = require('./modules/inventory/storeBatch.routes');
const wishlistRouter = require('./modules/wishlist/wishlist.routes');
const storeCmsRouter = require('./modules/cms/storeCms.routes');
const { adminSettingsRouter, storeSettingsRouter } = require('./modules/settings/settings.routes');
const { adminCouponRouter } = require('./modules/pricing/coupon.routes');
const cartRouter = require('./modules/cart/cart.routes');
const adminCartRouter = require('./modules/cart/adminCart.routes');
const adminWishlistRouter = require('./modules/wishlist/adminWishlist.routes');
const checkoutRouter = require('./modules/checkout/checkout.routes');
const paymentRouter = require('./modules/payments/payment.routes');
const orderRouter = require('./modules/orders/order.routes');
const adminOrderRouter = require('./modules/orders/adminOrder.routes');
const adminShipmentRouter = require('./modules/shipping/adminShipment.routes');
const {
  adminShippingPriceRouter,
  storeShippingPriceRouter,
} = require('./modules/shipping/shippingPrice.routes');
const shippingWebhookRouter = require('./modules/shipping/shipping.routes');
const resellerRouter = require('./modules/reselling/reseller.routes');
const adminResellerRouter = require('./modules/reselling/adminReseller.routes');
const adminPayoutRouter = require('./modules/reselling/adminPayout.routes');
const adminResellingRouter = require('./modules/reselling/adminReselling.routes');
const adminManualReturnRouter = require('./modules/manualReturns/manualReturn.routes');
const adminReviewRouter = require('./modules/reviews/adminReview.routes');
const adminCustomerRouter = require('./modules/users/adminCustomer.routes');
const adminCmsRouter = require('./modules/cms/adminCms.routes');
const reviewRouter = require('./modules/reviews/review.routes');
const storeReviewRouter = require('./modules/reviews/storeReview.routes');
const dashboardRouter = require('./modules/dashboard/dashboard.routes');
const reportsRouter = require('./modules/reports/reports.routes');
const { registerJobHandlers } = require('./jobs');

// Initialize event subscribers and job handlers
registerNotificationSubscribers();
registerJobHandlers();
const notFoundHandler = require('./core/http/notFoundHandler');
const errorMiddleware = require('./core/errors/errorMiddleware');
const AppError = require('./core/errors/appError');
const ERROR_CODES = require('./core/errors/errorCodes');

const app = express();

// Trust first reverse proxy (Nginx / Cloudflare) so rate limiters key on real client IP
app.set('trust proxy', 1);

// Request ID propagation
app.use(requestIdMiddleware);

// HTTP Response Compression (production only to prevent Vite dev proxy ERR_CONTENT_DECODING_FAILED)
if (env.NODE_ENV === 'production') {
  app.use(compression());
}

// Security headers with Content Security Policy
app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: [
          "'self'",
          "'unsafe-inline'",
          'https://checkout.razorpay.com',
          'https://cdn.jsdelivr.net',
        ],
        styleSrc: ["'self'", "'unsafe-inline'", 'https://cdn.jsdelivr.net'],
        imgSrc: [
          "'self'",
          'data:',
          'blob:',
          'https://res.cloudinary.com',
          'https://*.vais.co.in',
          'https://bucket.vais.co.in',
          'https://apibucket.vais.co.in',
          'https://checkout.razorpay.com',
          'https://cdn.jsdelivr.net',
        ],
        connectSrc: [
          "'self'",
          'https://api.razorpay.com',
          'https://lumberjack.razorpay.com',
          'https://*.vais.co.in',
          'https://bucket.vais.co.in',
          'https://apibucket.vais.co.in',
        ],
        frameSrc: ["'self'", 'https://api.razorpay.com'],
      },
    },
    crossOriginEmbedderPolicy: false,
  })
);

// Cross-Origin Resource Sharing
const allowedOrigins = env.CORS_ORIGIN.split(',')
  .map(origin => origin.trim())
  .filter(origin => origin && origin !== '*');
app.use(
  cors({
    origin: (origin, callback) => {
      // Allow requests with no origin (same-origin, mobile apps, webhooks) or explicitly whitelisted origins
      if (!origin || allowedOrigins.includes(origin)) {
        callback(null, true);
      } else {
        callback(new AppError(403, ERROR_CODES.FORBIDDEN, 'CORS not allowed for this origin'));
      }
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: [
      'Content-Type',
      'Authorization',
      'X-Requested-With',
      'Idempotency-Key',
      'Cache-Control',
      'Pragma',
      'X-Request-Id',
      'Accept',
      'Origin',
    ],
  })
);

// Global Rate Limiting (active outside automated test runs)
if (env.NODE_ENV !== 'test') {
  const limiter = rateLimit({
    windowMs: env.RATE_LIMIT_WINDOW_MS,
    max: env.RATE_LIMIT_MAX,
    standardHeaders: true,
    legacyHeaders: false,
    handler: (req, res, next) => {
      next(new AppError(429, ERROR_CODES.RATE_LIMIT_EXCEEDED, 'Too many requests, please try again later'));
    },
  });
  app.use(limiter);
}

// Serve locally uploaded files (fallback when external Cloudinary is unconfigured)
app.use('/uploads', express.static(path.join(__dirname, '../public/uploads')));

// Body and cookie parsing
app.use(
  express.json({
    limit: '1mb',
    verify: (req, _res, buf) => {
      req.rawBody = buf;
    },
  })
);
app.use(express.urlencoded({ extended: true, limit: '1mb' }));
app.use(cookieParser());

// Data sanitization against NoSQL query injection (Express 5 compatible)
app.use((req, res, next) => {
  if (req.body) mongoSanitize.sanitize(req.body);
  if (req.params) mongoSanitize.sanitize(req.params);
  if (req.query) mongoSanitize.sanitize(req.query);
  next();
});

// HTTP Parameter Pollution protection
app.use(hpp());

// HTTP request logging (silent in test)
if (env.NODE_ENV !== 'test') {
  app.use(
    pinoHttp({
      logger,
      genReqId: req => req.id,
      customLogLevel: (req, res, err) => {
        if (res.statusCode >= 500 || err) return 'error';
        if (res.statusCode >= 400) return 'warn';
        return 'info';
      },
      serializers: {
        req: req => ({
          id: req.id,
          method: req.method,
          url: req.url,
        }),
        res: res => ({
          statusCode: res.statusCode,
        }),
      },
    })
  );
}

// Documentation & Contract UI (/docs, /api-docs)
app.use(docsRoutes);

// Routes
app.use('/', healthRoutes);
app.use(env.API_PREFIX, healthRoutes);
app.use(`${env.API_PREFIX}/auth`, authLimiter, authRoutes);
app.use(env.API_PREFIX, usersRoutes);
app.use(env.API_PREFIX, auditRoutes);

if (env.NODE_ENV !== 'production') {
  app.use(`${env.API_PREFIX}/notifications`, devEmitterRoutes);
}

app.use(`${env.API_PREFIX}/notifications`, notificationsRoutes);
app.use(`${env.API_PREFIX}/admin/uploads`, uploadRouter);
app.use(`${env.API_PREFIX}/admin/products`, productRouter);
app.use(`${env.API_PREFIX}/admin/settings`, adminSettingsRouter);
app.use(`${env.API_PREFIX}/admin/coupons`, adminCouponRouter);
app.use(`${env.API_PREFIX}/admin/cart`, adminCartRouter);
app.use(`${env.API_PREFIX}/admin/wishlist`, adminWishlistRouter);
const thirdPartyShippingEnabled = env.ENABLE_THIRD_PARTY_SHIPPING || env.NODE_ENV === 'test';
const resellingEnabled = env.ENABLE_RESELLING || env.NODE_ENV === 'test';

app.use(`${env.API_PREFIX}/admin/orders`, adminOrderRouter);
if (thirdPartyShippingEnabled) {
  app.use(`${env.API_PREFIX}/admin/shipments`, adminShipmentRouter);
}
app.use(`${env.API_PREFIX}/admin/shipping-prices`, adminShippingPriceRouter);
app.use(`${env.API_PREFIX}/shipping-prices`, storeShippingPriceRouter);
if (resellingEnabled) {
  app.use(`${env.API_PREFIX}/admin/resellers`, adminResellerRouter);
  app.use(`${env.API_PREFIX}/admin/payouts`, adminPayoutRouter);
  app.use(`${env.API_PREFIX}/admin/reselling`, adminResellingRouter);
}
app.use(`${env.API_PREFIX}/admin/manual-returns`, adminManualReturnRouter);
app.use(`${env.API_PREFIX}/admin/reviews`, adminReviewRouter);
app.use(`${env.API_PREFIX}/admin/customers`, adminCustomerRouter);
app.use(`${env.API_PREFIX}/admin/dashboard`, dashboardRouter);
app.use(`${env.API_PREFIX}/admin/reports`, reportsRouter);
app.use(`${env.API_PREFIX}/admin`, adminCmsRouter);
app.use(`${env.API_PREFIX}/admin`, inventoryRouter);
app.use(`${env.API_PREFIX}/admin`, adminCatalogRouter);
app.use(`${env.API_PREFIX}/store/settings`, storeSettingsRouter);
app.use(`${env.API_PREFIX}/store`, storeProductRouter);
app.use(`${env.API_PREFIX}/store/batch`, searchLimiter, storeBatchRouter);
app.use(`${env.API_PREFIX}/store`, storeMenuRouter);
app.use(`${env.API_PREFIX}/store`, storeCmsRouter);
app.use(`${env.API_PREFIX}/store`, storeReviewRouter);
app.use(`${env.API_PREFIX}/wishlist`, wishlistRouter);
app.use(`${env.API_PREFIX}/cart`, cartRouter);
app.use(`${env.API_PREFIX}/checkout/order`, checkoutLimiter);
app.use(`${env.API_PREFIX}/checkout`, checkoutRouter);
app.use(`${env.API_PREFIX}/payments`, paymentRouter);
app.use(`${env.API_PREFIX}/orders`, orderRouter);
app.use(`${env.API_PREFIX}/reviews`, reviewRouter);
if (resellingEnabled) {
  app.use(`${env.API_PREFIX}/reseller`, resellerRouter);
  app.use(`${env.API_PREFIX}/resellers`, resellerRouter);
}
if (thirdPartyShippingEnabled) {
  app.use(`${env.API_PREFIX}/webhooks`, webhookLimiter, shippingWebhookRouter);
}
app.use('/', healthRoutes); // Also expose /health at root for orchestrators

// 404 Handler
app.use(notFoundHandler);

// Global Error Handler
app.use(errorMiddleware);

module.exports = app;

