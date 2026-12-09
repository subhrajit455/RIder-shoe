const swaggerJsdoc = require('swagger-jsdoc');
const path = require('path');
const { env } = require('./env');

const swaggerDefinition = {
  openapi: '3.0.3',
  info: {
    title: 'Rider Shoe and Fashion Backend API',
    version: '1.0.0-rc.1',
    description: `
## Overview
Production-grade RESTful API for **Rider Shoe and Fashion** accessories and footwear e-commerce platform.

### Golden Engineering Rules
1. **Rule 7 (Paise for Money):** All monetary values are strictly represented in **integer paise** (₹1 = 100 paise; e.g. ₹1,499.00 is represented as \`149900\`).
2. **Response Structure:** Successful responses follow \`{ success: true, message, data, meta }\`.
3. **Error Structure:** Errors follow \`{ success: false, message, code, errors? }\`.
4. **Timezone:** All daily financial and operational boundaries evaluate Indian Standard Time (IST, UTC+05:30).
    `,
    contact: {
      name: 'Rider Shoe and Fashion Engineering Team',
      email: 'tech@ridershoeandfashion.com',
    },
  },
  servers: [
    {
      url: env.API_PREFIX,
      description: 'Current Environment API Base URL (Relative)',
    },
    {
      url: `http://localhost:${env.PORT}${env.API_PREFIX}`,
      description: 'Local Development Server',
    },
    {
      url: `https://api.ridershoeandfashion.com${env.API_PREFIX}`,
      description: 'Production API Server',
    },
  ],
  tags: [
    { name: 'Health', description: 'System health check and container uptime probe' },
    { name: 'Auth', description: 'Admin and customer authentication, JWT access tokens, refresh token rotation' },
    { name: 'Users & Profile', description: 'Customer profiles, saved addresses CRUD, and Admin staff management' },
    { name: 'Catalog', description: 'Taxonomy (Audiences, Categories, Subcategories, Attributes, Size Charts) & Image uploads' },
    { name: 'Products', description: 'Admin product matrix management and public storefront catalog browsing' },
    { name: 'Inventory & Batches', description: 'Batch-wise inventory tracking, stock receiving, FIFO ledger, low-stock alerts, public authenticity lookup' },
    { name: 'Cart & Wishlist', description: 'Shopping cart operations, line item calculations, and customer wishlist' },
    { name: 'Pricing & Coupons', description: 'Core pricing engine, GST tax breakdown, and coupon discount validation' },
    { name: 'Checkout & Orders', description: 'Atomic order placement, tracking, cancellation, and internal GST tax invoices' },
    { name: 'Payments', description: 'Razorpay online checkout integration, webhook payment verification, and manual transactions' },
    { name: 'Returns & Refunds', description: 'Manual returns register, FIFO batch restocking vs damage write-offs, and refund processing' },
    { name: 'Reviews', description: 'Verified customer review submission, ratings recalculation, customer upvotes, and CRM moderation' },
    { name: 'CMS & Enquiries', description: 'Storefront promotional banners, static pages, dynamic home sections, and concierge enquiries' },
    { name: 'Dashboard', description: 'Executive sales KPIs, order distribution, payment splits, inventory health, and IST sales trends' },
    { name: 'Reports', description: 'Auditing and accounting reports (Sales, GST Invoices, Batch Inventory, Returns, Customers) with CSV export' },
    { name: 'Settings', description: 'Administrative and public storefront system settings' },
    { name: 'Audit', description: 'Staff action audit trail logging and security inspection' },
  ],
  components: {
    securitySchemes: {
      BearerAuth: {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
        description: 'JWT Access Token provided in the Authorization header: `Bearer <token>`',
      },
      CookieAdminAuth: {
        type: 'apiKey',
        in: 'cookie',
        name: 'ynr_admin_rt',
        description: 'HTTP-only refresh token cookie for admin staff sessions',
      },
      CookieCustomerAuth: {
        type: 'apiKey',
        in: 'cookie',
        name: 'ynr_cust_rt',
        description: 'HTTP-only refresh token cookie for customer buyer sessions',
      },
    },
    schemas: {
      StandardResponse: {
        type: 'object',
        properties: {
          success: { type: 'boolean', example: true },
          message: { type: 'string', example: 'Operation completed successfully' },
          data: { type: 'object' },
          meta: { type: 'object', example: { total: 100, page: 1, limit: 20 } },
        },
      },
      ErrorResponse: {
        type: 'object',
        properties: {
          success: { type: 'boolean', example: false },
          message: { type: 'string', example: 'Descriptive error message' },
          code: { type: 'string', example: 'VALIDATION_ERROR' },
          errors: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                field: { type: 'string', example: 'email' },
                message: { type: 'string', example: 'Invalid email format' },
              },
            },
          },
        },
      },
      MoneyPaise: {
        type: 'integer',
        description: 'Monetary value strictly formatted in integer Indian paise (e.g. 100000 = ₹1,000.00)',
        example: 100000,
      },
      Address: {
        type: 'object',
        required: ['name', 'phone', 'line1', 'city', 'state', 'pincode'],
        properties: {
          name: { type: 'string', example: 'Priya Sharma' },
          phone: { type: 'string', example: '9876543210' },
          line1: { type: 'string', example: '123 Heritage Palace Road' },
          line2: { type: 'string', example: 'Near Hawa Mahal' },
          city: { type: 'string', example: 'Jaipur' },
          state: { type: 'string', example: 'Rajasthan' },
          stateCode: { type: 'string', example: '08' },
          pincode: { type: 'string', example: '302001' },
          type: { type: 'string', enum: ['SHIPPING', 'BILLING', 'BOTH'], default: 'BOTH' },
          isDefault: { type: 'boolean', default: false },
        },
      },
    },
    responses: {
      UnauthorizedError: {
        description: 'Access token is missing, invalid, or expired',
        content: {
          'application/json': {
            schema: { $ref: '#/components/schemas/ErrorResponse' },
            example: {
              success: false,
              message: 'Authentication required: token missing or invalid',
              code: 'UNAUTHORIZED',
            },
          },
        },
      },
      ForbiddenError: {
        description: 'Insufficient role or permissions to perform this action',
        content: {
          'application/json': {
            schema: { $ref: '#/components/schemas/ErrorResponse' },
            example: {
              success: false,
              message: 'Access forbidden: insufficient permissions',
              code: 'FORBIDDEN',
            },
          },
        },
      },
      NotFoundError: {
        description: 'Requested resource was not found',
        content: {
          'application/json': {
            schema: { $ref: '#/components/schemas/ErrorResponse' },
            example: {
              success: false,
              message: 'Resource not found',
              code: 'NOT_FOUND',
            },
          },
        },
      },
      ValidationError: {
        description: 'Input parameter validation failure',
        content: {
          'application/json': {
            schema: { $ref: '#/components/schemas/ErrorResponse' },
            example: {
              success: false,
              message: 'Validation failed',
              code: 'VALIDATION_ERROR',
              errors: [{ field: 'pincode', message: 'Pincode must be 6 digits' }],
            },
          },
        },
      },
      RateLimitError: {
        description: 'Too many requests; rate limit threshold exceeded',
        content: {
          'application/json': {
            schema: { $ref: '#/components/schemas/ErrorResponse' },
            example: {
              success: false,
              message: 'Too many requests, please try again later',
              code: 'RATE_LIMIT_EXCEEDED',
            },
          },
        },
      },
    },
  },
};

const swaggerOptions = {
  definition: swaggerDefinition,
  apis: [
    path.join(__dirname, '../routes/**/*.js'),
    path.join(__dirname, '../modules/**/*.routes.js'),
    path.join(__dirname, '../docs/openapiPaths.js'),
  ],
};

const swaggerSpec = swaggerJsdoc(swaggerOptions);

const dormantPathPrefixes = [
  '/reseller',
  '/resellers',
  '/admin/resellers',
  '/admin/payouts',
  '/admin/reselling',
  '/admin/reports/reseller',
  '/admin/reports/reselling',
  '/admin/shipments',
  '/admin/orders/{orderNo}/shipment',
  '/store/share',
  '/webhooks/bigship',
];

swaggerSpec.paths = Object.fromEntries(
  Object.entries(swaggerSpec.paths).filter(
    ([pathName]) =>
      !dormantPathPrefixes.some(prefix => pathName === prefix || pathName.startsWith(`${prefix}/`))
  )
);

module.exports = {
  swaggerSpec,
  swaggerDefinition,
};

