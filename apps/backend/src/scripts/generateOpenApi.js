/* eslint-disable no-console */
const fs = require('fs');
const path = require('path');

const openApiSpec = {
  openapi: '3.0.3',
  info: {
    title: 'Younora Luxury Fashion Backend API',
    description:
      'Production-grade RESTful API for Younora luxury Indian fashion platform. Built with Node.js, Express, MongoDB, and Razorpay/Bigship integrations. All monetary values are strictly represented in integer paise (₹1 = 100 paise).',
    version: '1.0.0-rc.1',
    contact: {
      name: 'Younora Engineering Team',
      email: 'tech@younora.com',
    },
  },
  servers: [
    {
      url: '/api/v1',
      description: 'Current Environment API Base URL',
    },
    {
      url: 'https://api.younora.com/api/v1',
      description: 'Production Server',
    },
    {
      url: 'http://localhost:5000/api/v1',
      description: 'Local Development Server',
    },
  ],
  tags: [
    { name: 'Health', description: 'System health check and uptime probe' },
    { name: 'Auth', description: 'Admin and customer authentication, JWT access tokens, refresh token rotation' },
    { name: 'Users', description: 'Customer profiles, saved addresses CRUD, and Admin staff management' },
    { name: 'Catalog', description: 'Taxonomy (Audiences, Categories, Subcategories, Attributes, Size Charts) & Image uploads' },
    { name: 'Products', description: 'Admin product matrix management and public storefront catalog browsing' },
    { name: 'Inventory', description: 'Batch-wise inventory tracking, stock receiving, FIFO ledger, low-stock alerts, public authenticity lookup' },
    { name: 'Cart & Wishlist', description: 'Shopping cart operations, item line calculations, and customer wishlist' },
    { name: 'Pricing & Coupons', description: 'Core pricing engine, GST tax breakdown, and coupon discount validation' },
    { name: 'Checkout & Orders', description: 'Atomic order placement, tracking, cancellation, and internal GST tax invoices' },
    { name: 'Payments', description: 'Razorpay online checkout integration, webhook payment verification, and manual transactions' },
    { name: 'Shipping', description: 'Bigship courier rate calculation, forward shipment dispatch, and automated tracking sync' },
    { name: 'Reselling', description: 'Reseller onboarding, custom markup share links, wallet ledger, and payout requests' },
    { name: 'Returns & Refunds', description: 'Manual returns register, FIFO batch restocking vs damage write-offs, and refund processing' },
    { name: 'Reviews', description: 'Verified customer review submission, ratings recalculation, customer upvotes, and CRM moderation' },
    { name: 'CMS & Enquiries', description: 'Storefront promotional banners, static pages, dynamic home sections, and concierge enquiries' },
    { name: 'Dashboard', description: 'Executive sales KPIs, order distribution, payment splits, inventory health, and IST sales trends' },
    { name: 'Reports', description: 'Auditing and accounting reports (Sales, GST Invoices, Batch Inventory, Returns, Reselling, Customers) with CSV export' },
    { name: 'Audit', description: 'Staff action audit trail logging and security inspection' },
  ],
  components: {
    securitySchemes: {
      BearerAuth: {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
        description: 'Provide your JWT access token in the Authorization header: `Bearer <token>`',
      },
      CookieAuth: {
        type: 'apiKey',
        in: 'cookie',
        name: 'ynr_admin_rt',
        description: 'HTTP-only refresh token cookie for admin (`ynr_admin_rt`) or customer (`ynr_cust_rt`)',
      },
    },
    schemas: {
      StandardResponse: {
        type: 'object',
        properties: {
          success: { type: 'boolean', example: true },
          message: { type: 'string', example: 'Operation completed successfully' },
          data: { type: 'object' },
          meta: { type: 'object' },
        },
      },
      ErrorResponse: {
        type: 'object',
        properties: {
          success: { type: 'boolean', example: false },
          error: {
            type: 'object',
            properties: {
              code: { type: 'string', example: 'VALIDATION_ERROR' },
              message: { type: 'string', example: 'Invalid input parameters' },
              details: { type: 'array', items: { type: 'object' } },
            },
          },
        },
      },
      MoneyPaise: {
        type: 'integer',
        description: 'Monetary value strictly formatted as an integer in Indian Paise (e.g. 100000 = ₹1,000.00)',
        example: 100000,
      },
      Product: {
        type: 'object',
        properties: {
          _id: { type: 'string', example: '672000000000000000000001' },
          name: { type: 'string', example: 'Royal Chanderi Silk Anarkali' },
          slug: { type: 'string', example: 'royal-chanderi-silk-anarkali' },
          skuPrefix: { type: 'string', example: 'RSA' },
          status: { type: 'string', enum: ['DRAFT', 'ACTIVE', 'ARCHIVED'], example: 'ACTIVE' },
          colors: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                name: { type: 'string', example: 'Emerald Green' },
                hex: { type: 'string', example: '#046A38' },
                images: {
                  type: 'array',
                  items: {
                    type: 'object',
                    properties: {
                      url: { type: 'string', example: 'https://res.cloudinary.com/demo/image/upload/v1/green.jpg' },
                      publicId: { type: 'string', example: 'green_01' },
                    },
                  },
                },
              },
            },
          },
          totalStock: { type: 'integer', example: 45 },
        },
      },
      Order: {
        type: 'object',
        properties: {
          _id: { type: 'string', example: '672000000000000000000002' },
          orderNo: { type: 'string', example: 'YNR-2611-00001' },
          status: {
            type: 'string',
            enum: ['PENDING_PAYMENT', 'PAID', 'CONFIRMED', 'SHIPPED', 'OUT_FOR_DELIVERY', 'DELIVERED', 'CANCELLED', 'RTO'],
            example: 'CONFIRMED',
          },
          pricing: {
            type: 'object',
            properties: {
              itemsTotal: { $ref: '#/components/schemas/MoneyPaise' },
              discount: { $ref: '#/components/schemas/MoneyPaise' },
              shippingFee: { $ref: '#/components/schemas/MoneyPaise' },
              codFee: { $ref: '#/components/schemas/MoneyPaise' },
              taxableAmount: { $ref: '#/components/schemas/MoneyPaise' },
              gstTotal: {
                type: 'object',
                properties: {
                  cgst: { $ref: '#/components/schemas/MoneyPaise' },
                  sgst: { $ref: '#/components/schemas/MoneyPaise' },
                  igst: { $ref: '#/components/schemas/MoneyPaise' },
                  total: { $ref: '#/components/schemas/MoneyPaise' },
                },
              },
              grandTotal: { $ref: '#/components/schemas/MoneyPaise' },
            },
          },
        },
      },
    },
  },
  paths: {
    '/health': {
      get: {
        tags: ['Health'],
        summary: 'Check API and Database Health',
        responses: {
          200: { description: 'System healthy', content: { 'application/json': { schema: { $ref: '#/components/schemas/StandardResponse' } } } },
        },
      },
    },
    '/auth/admin/login': {
      post: {
        tags: ['Auth'],
        summary: 'Admin staff login',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['email', 'password'],
                properties: {
                  email: { type: 'string', format: 'email', example: 'admin@younora.com' },
                  password: { type: 'string', example: 'Admin@123' },
                },
              },
            },
          },
        },
        responses: {
          200: { description: 'Authenticated successfully; sets ynr_admin_rt HTTP-only cookie' },
          401: { description: 'Invalid credentials or account locked' },
        },
      },
    },
    '/auth/admin/refresh': {
      post: {
        tags: ['Auth'],
        summary: 'Rotate admin refresh token and obtain new access token',
        responses: {
          200: { description: 'Tokens rotated successfully' },
          401: { description: 'Invalid, expired, or reused refresh token' },
        },
      },
    },
    '/auth/customer/send-otp': {
      post: {
        tags: ['Auth'],
        summary: 'Request OTP for customer login / registration',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['phone'],
                properties: {
                  phone: { type: 'string', example: '9876543210' },
                },
              },
            },
          },
        },
        responses: {
          200: { description: 'OTP dispatched successfully' },
        },
      },
    },
    '/auth/customer/verify-otp': {
      post: {
        tags: ['Auth'],
        summary: 'Verify customer OTP and login',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['phone', 'otp'],
                properties: {
                  phone: { type: 'string', example: '9876543210' },
                  otp: { type: 'string', example: '123456' },
                },
              },
            },
          },
        },
        responses: {
          200: { description: 'Customer authenticated successfully; sets ynr_cust_rt cookie' },
        },
      },
    },
    '/store/products': {
      get: {
        tags: ['Products'],
        summary: 'Browse storefront catalog products with filtering and sorting',
        parameters: [
          { name: 'category', in: 'query', schema: { type: 'string' } },
          { name: 'audience', in: 'query', schema: { type: 'string' } },
          { name: 'minPrice', in: 'query', schema: { type: 'integer' } },
          { name: 'maxPrice', in: 'query', schema: { type: 'integer' } },
          { name: 'sort', in: 'query', schema: { type: 'string', enum: ['newest', 'price_asc', 'price_desc', 'popularity'] } },
          { name: 'page', in: 'query', schema: { type: 'integer', default: 1 } },
          { name: 'limit', in: 'query', schema: { type: 'integer', default: 20 } },
        ],
        responses: {
          200: { description: 'List of active products with pagination metadata' },
        },
      },
    },
    '/store/products/{slug}': {
      get: {
        tags: ['Products'],
        summary: 'Get single product detail by URL slug with variant options and stock matrix',
        parameters: [{ name: 'slug', in: 'path', required: true, schema: { type: 'string' } }],
        responses: {
          200: { description: 'Product detail' },
          404: { description: 'Product not found' },
        },
      },
    },
    '/store/batch/{batchNo}': {
      get: {
        tags: ['Inventory'],
        summary: 'Public customer authenticity and batch origin lookup',
        parameters: [{ name: 'batchNo', in: 'path', required: true, schema: { type: 'string' } }],
        responses: {
          200: { description: 'Batch authenticity verification card (cost & supplier strictly isolated)' },
          404: { description: 'Invalid or counterfeit batch number' },
        },
      },
    },
    '/checkout/calculate': {
      post: {
        tags: ['Pricing & Coupons'],
        summary: 'Calculate order summary, taxes, coupon discounts, shipping and COD fees',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['items'],
                properties: {
                  items: {
                    type: 'array',
                    items: {
                      type: 'object',
                      required: ['variantId', 'qty'],
                      properties: {
                        variantId: { type: 'string' },
                        qty: { type: 'integer', minimum: 1 },
                      },
                    },
                  },
                  couponCode: { type: 'string' },
                  shippingPincode: { type: 'string' },
                  paymentMethod: { type: 'string', enum: ['RAZORPAY', 'COD'] },
                  shareToken: { type: 'string' },
                },
              },
            },
          },
        },
        responses: {
          200: { description: 'Detailed pricing breakdown with tax split' },
        },
      },
    },
    '/checkout/order': {
      post: {
        tags: ['Checkout & Orders'],
        summary: 'Place and confirm a customer order atomically with FIFO batch inventory reservation',
        security: [{ BearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['shippingAddress', 'paymentMethod'],
                properties: {
                  shippingAddress: { type: 'object' },
                  billingAddress: { type: 'object' },
                  paymentMethod: { type: 'string', enum: ['RAZORPAY', 'COD'] },
                  couponCode: { type: 'string' },
                  shareToken: { type: 'string' },
                },
              },
            },
          },
        },
        responses: {
          201: { description: 'Order created successfully; returns Razorpay payment payload or COD confirmation' },
        },
      },
    },
    '/orders/{orderNo}': {
      get: {
        tags: ['Checkout & Orders'],
        summary: 'Retrieve customer order details and shipment tracking',
        security: [{ BearerAuth: [] }],
        parameters: [{ name: 'orderNo', in: 'path', required: true, schema: { type: 'string' } }],
        responses: {
          200: { description: 'Order details' },
        },
      },
    },
    '/payments/razorpay/verify': {
      post: {
        tags: ['Payments'],
        summary: 'Verify Razorpay payment signature and confirm order payment',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['razorpay_order_id', 'razorpay_payment_id', 'razorpay_signature'],
                properties: {
                  razorpay_order_id: { type: 'string' },
                  razorpay_payment_id: { type: 'string' },
                  razorpay_signature: { type: 'string' },
                },
              },
            },
          },
        },
        responses: {
          200: { description: 'Payment verified and order status updated to PAID' },
        },
      },
    },
    '/reseller/apply': {
      post: {
        tags: ['Reselling'],
        summary: 'Apply to become an approved Younora Reseller partner',
        security: [{ BearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['businessName', 'payoutDetails'],
                properties: {
                  businessName: { type: 'string' },
                  gstin: { type: 'string' },
                  payoutDetails: { type: 'object' },
                },
              },
            },
          },
        },
        responses: {
          201: { description: 'Application submitted for staff review' },
        },
      },
    },
    '/reseller/shares': {
      post: {
        tags: ['Reselling'],
        summary: 'Generate a customer share token with custom margin markup',
        security: [{ BearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['productId', 'margins'],
                properties: {
                  productId: { type: 'string' },
                  margins: {
                    type: 'array',
                    items: {
                      type: 'object',
                      properties: {
                        variantId: { type: 'string' },
                        marginAmountPaise: { type: 'integer' },
                      },
                    },
                  },
                },
              },
            },
          },
        },
        responses: {
          201: { description: 'Share link created with unique token' },
        },
      },
    },
    '/reseller/wallet': {
      get: {
        tags: ['Reselling'],
        summary: 'Get reseller dynamic wallet balance (pending, available, paid) and transaction history',
        security: [{ BearerAuth: [] }],
        responses: {
          200: { description: 'Reseller wallet summary' },
        },
      },
    },
    '/admin/dashboard/summary': {
      get: {
        tags: ['Dashboard'],
        summary: 'Retrieve executive sales KPIs, order lifecycle breakdown, and IST sales trends',
        security: [{ BearerAuth: [] }],
        parameters: [{ name: 'range', in: 'query', schema: { type: 'string', enum: ['today', '7d', '30d'], default: '30d' } }],
        responses: {
          200: { description: 'Executive dashboard analytics' },
          403: { description: 'Forbidden (requires reports.read permission)' },
        },
      },
    },
    '/admin/reports/sales': {
      get: {
        tags: ['Reports'],
        summary: 'Sales register report with line-level tax breakdowns',
        security: [{ BearerAuth: [] }],
        parameters: [
          { name: 'startDate', in: 'query', schema: { type: 'string', format: 'date' } },
          { name: 'endDate', in: 'query', schema: { type: 'string', format: 'date' } },
          { name: 'format', in: 'query', schema: { type: 'string', enum: ['json', 'csv'], default: 'json' } },
        ],
        responses: {
          200: { description: 'Report data or RFC 4180 streaming CSV file' },
        },
      },
    },
    '/admin/reports/batch-wise': {
      get: {
        tags: ['Reports'],
        summary: 'Batch-wise inventory audit and valuation report',
        security: [{ BearerAuth: [] }],
        parameters: [
          { name: 'format', in: 'query', schema: { type: 'string', enum: ['json', 'csv'], default: 'json' } },
        ],
        responses: {
          200: { description: 'Batch report (costPerUnit & supplier gated by inventory.view-cost)' },
        },
      },
    },
    '/admin/manual-returns': {
      post: {
        tags: ['Returns & Refunds'],
        summary: 'Record a manual return with batch FIFO restocking and Razorpay refund execution',
        security: [{ BearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['orderId', 'items', 'refund'],
                properties: {
                  orderId: { type: 'string' },
                  items: {
                    type: 'array',
                    items: {
                      type: 'object',
                      required: ['itemId', 'qty', 'condition'],
                      properties: {
                        itemId: { type: 'string' },
                        qty: { type: 'integer' },
                        condition: { type: 'string', enum: ['RESELLABLE', 'DAMAGED'] },
                        restock: { type: 'boolean', default: true },
                      },
                    },
                  },
                  refund: {
                    type: 'object',
                    required: ['mode', 'amount'],
                    properties: {
                      mode: { type: 'string', enum: ['RAZORPAY', 'UPI', 'BANK', 'NONE'] },
                      amount: { type: 'integer' },
                    },
                  },
                },
              },
            },
          },
        },
        responses: {
          201: { description: 'Manual return recorded and processed' },
        },
      },
    },
  },
};

// Ensure directories exist
const backendDocsDir = path.join(__dirname, '../docs');
const rootDocsDir = path.join(__dirname, '../../../../docs');

if (!fs.existsSync(backendDocsDir)) fs.mkdirSync(backendDocsDir, { recursive: true });
if (!fs.existsSync(rootDocsDir)) fs.mkdirSync(rootDocsDir, { recursive: true });

const jsonStr = JSON.stringify(openApiSpec, null, 2);
fs.writeFileSync(path.join(backendDocsDir, 'openapi.json'), jsonStr);
fs.writeFileSync(path.join(rootDocsDir, 'openapi.json'), jsonStr);

console.log('OpenAPI 3.0 specification written successfully.');
