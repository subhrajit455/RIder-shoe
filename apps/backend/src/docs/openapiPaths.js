/**
 * OpenAPI 3.0 JSDoc Path Definitions for Younora Backend API
 * Parsed by swagger-jsdoc into swaggerSpec
 */

/**
 * @openapi
 * /health:
 *   get:
 *     tags: [Health]
 *     summary: System health check and uptime probe
 *     responses:
 *       200:
 *         description: System healthy
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/StandardResponse'
 */

/**
 * @openapi
 * /auth/admin/login:
 *   post:
 *     tags: [Auth]
 *     summary: Admin staff login
 *     description: Authenticates admin credentials, sets `ynr_admin_rt` HTTP-only cookie, and returns access token.
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [email, password]
 *             properties:
 *               email:
 *                 type: string
 *                 format: email
 *                 example: admin@younora.com
 *               password:
 *                 type: string
 *                 example: SuperAdmin@123456
 *     responses:
 *       200:
 *         description: Authenticated successfully
 *       401:
 *         $ref: '#/components/responses/UnauthorizedError'
 *       429:
 *         $ref: '#/components/responses/RateLimitError'
 */

/**
 * @openapi
 * /auth/admin/refresh:
 *   post:
 *     tags: [Auth]
 *     summary: Rotate admin refresh token and obtain new access token
 *     responses:
 *       200:
 *         description: Tokens rotated successfully
 *       401:
 *         $ref: '#/components/responses/UnauthorizedError'
 */

/**
 * @openapi
 * /auth/admin/logout:
 *   post:
 *     tags: [Auth]
 *     summary: Revoke admin session and clear refresh token cookie
 *     responses:
 *       200:
 *         description: Logged out successfully
 */

/**
 * @openapi
 * /auth/customer/send-otp:
 *   post:
 *     tags: [Auth]
 *     summary: Request login / registration OTP for customer
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [phone]
 *             properties:
 *               phone:
 *                 type: string
 *                 example: "9876543210"
 *     responses:
 *       200:
 *         description: OTP dispatched successfully
 */

/**
 * @openapi
 * /auth/customer/verify-otp:
 *   post:
 *     tags: [Auth]
 *     summary: Verify customer OTP and obtain JWT tokens
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [phone, otp]
 *             properties:
 *               phone:
 *                 type: string
 *                 example: "9876543210"
 *               otp:
 *                 type: string
 *                 example: "123456"
 *     responses:
 *       200:
 *         description: Customer authenticated successfully; sets ynr_cust_rt cookie
 *       401:
 *         $ref: '#/components/responses/UnauthorizedError'
 */

/**
 * @openapi
 * /store/products:
 *   get:
 *     tags: [Products]
 *     summary: Browse storefront catalog products
 *     parameters:
 *       - name: category
 *         in: query
 *         schema: { type: string }
 *       - name: audience
 *         in: query
 *         schema: { type: string }
 *       - name: minPrice
 *         in: query
 *         schema: { type: integer }
 *         description: Minimum price in paise
 *       - name: maxPrice
 *         in: query
 *         schema: { type: integer }
 *         description: Maximum price in paise
 *       - name: sort
 *         in: query
 *         schema: { type: string, enum: [newest, price_asc, price_desc, popularity] }
 *       - name: page
 *         in: query
 *         schema: { type: integer, default: 1 }
 *       - name: limit
 *         in: query
 *         schema: { type: integer, default: 20 }
 *     responses:
 *       200:
 *         description: Paginated product list
 */

/**
 * @openapi
 * /store/products/{slug}:
 *   get:
 *     tags: [Products]
 *     summary: Retrieve single product details by URL slug
 *     parameters:
 *       - name: slug
 *         in: path
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200:
 *         description: Full product details with variant options and stock
 *       404:
 *         $ref: '#/components/responses/NotFoundError'
 */

/**
 * @openapi
 * /store/search/suggest:
 *   get:
 *     tags: [Products]
 *     summary: Storefront live search autocomplete suggestions
 *     parameters:
 *       - name: q
 *         in: query
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200:
 *         description: Matching product titles and categories
 */

/**
 * @openapi
 * /store/batch/{batchNo}:
 *   get:
 *     tags: [Inventory & Batches]
 *     summary: Public customer authenticity and batch origin lookup
 *     description: Returns genuine product authenticity verification while strictly isolating internal supplier costs.
 *     parameters:
 *       - name: batchNo
 *         in: path
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200:
 *         description: Authenticity verification card
 *       404:
 *         $ref: '#/components/responses/NotFoundError'
 */

/**
 * @openapi
 * /store/share/{token}:
 *   get:
 *     tags: [Reselling]
 *     summary: Public reseller share link landing page
 *     description: Resolves custom reseller markup and displays product pricing with verified margin.
 *     parameters:
 *       - name: token
 *         in: path
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200:
 *         description: Share product landing payload with updated customer price
 *       404:
 *         $ref: '#/components/responses/NotFoundError'
 */

/**
 * @openapi
 * /checkout/calculate:
 *   post:
 *     tags: [Pricing & Coupons]
 *     summary: Calculate order summary, GST tax breakdown, discounts, and fees
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [items]
 *             properties:
 *               items:
 *                 type: array
 *                 items:
 *                   type: object
 *                   required: [variantId, qty]
 *                   properties:
 *                     variantId: { type: string }
 *                     qty: { type: integer, minimum: 1 }
 *               couponCode: { type: string }
 *               shippingPincode: { type: string, example: "110001" }
 *               paymentMethod: { type: string, enum: [RAZORPAY, COD], default: RAZORPAY }
 *               shareToken: { type: string }
 *     responses:
 *       200:
 *         description: Detailed pricing breakdown in integer paise
 */

/**
 * @openapi
 * /checkout/order:
 *   post:
 *     tags: [Checkout & Orders]
 *     summary: Place and confirm customer order with atomic FIFO batch reservation
 *     security:
 *       - BearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [shippingAddress, paymentMethod]
 *             properties:
 *               shippingAddress:
 *                 $ref: '#/components/schemas/Address'
 *               billingAddress:
 *                 $ref: '#/components/schemas/Address'
 *               paymentMethod:
 *                 type: string
 *                 enum: [RAZORPAY, COD]
 *               couponCode:
 *                 type: string
 *               shareToken:
 *                 type: string
 *     responses:
 *       201:
 *         description: Order created successfully
 *       400:
 *         $ref: '#/components/responses/ValidationError'
 *       401:
 *         $ref: '#/components/responses/UnauthorizedError'
 */

/**
 * @openapi
 * /orders:
 *   get:
 *     tags: [Checkout & Orders]
 *     summary: List customer orders with tracking information
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - name: page
 *         in: query
 *         schema: { type: integer, default: 1 }
 *       - name: limit
 *         in: query
 *         schema: { type: integer, default: 10 }
 *     responses:
 *       200:
 *         description: Paginated customer orders list
 */

/**
 * @openapi
 * /orders/{orderNo}:
 *   get:
 *     tags: [Checkout & Orders]
 *     summary: Retrieve single order details by order number
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - name: orderNo
 *         in: path
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200:
 *         description: Order details
 *       404:
 *         $ref: '#/components/responses/NotFoundError'
 */

/**
 * @openapi
 * /payments/razorpay/verify:
 *   post:
 *     tags: [Payments]
 *     summary: Verify Razorpay online payment signature
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [razorpay_order_id, razorpay_payment_id, razorpay_signature]
 *             properties:
 *               razorpay_order_id: { type: string }
 *               razorpay_payment_id: { type: string }
 *               razorpay_signature: { type: string }
 *     responses:
 *       200:
 *         description: Payment verified; order transitioned to PAID
 */

/**
 * @openapi
 * /reseller/apply:
 *   post:
 *     tags: [Reselling]
 *     summary: Apply to become an approved Younora Reseller
 *     security:
 *       - BearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [businessName, payoutDetails]
 *             properties:
 *               businessName: { type: string, example: "Priya Ethnic Couture" }
 *               gstin: { type: string, example: "07AAAAA0000A1Z5" }
 *               payoutDetails:
 *                 type: object
 *                 properties:
 *                   mode: { type: string, enum: [UPI, BANK] }
 *                   upiId: { type: string, example: "priya@upi" }
 *     responses:
 *       201:
 *         description: Application submitted
 */

/**
 * @openapi
 * /reseller/shares:
 *   post:
 *     tags: [Reselling]
 *     summary: Generate custom markup share link for a product
 *     security:
 *       - BearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [productId, margins]
 *             properties:
 *               productId: { type: string }
 *               margins:
 *                 type: array
 *                 items:
 *                   type: object
 *                   properties:
 *                     variantId: { type: string }
 *                     marginAmountPaise: { type: integer, example: 150000 }
 *     responses:
 *       201:
 *         description: Share token created
 */

/**
 * @openapi
 * /reseller/wallet:
 *   get:
 *     tags: [Reselling]
 *     summary: View dynamic reseller wallet balance and transaction ledger
 *     security:
 *       - BearerAuth: []
 *     responses:
 *       200:
 *         description: Dynamic balances (pending, available, paid) and ledger
 */

/**
 * @openapi
 * /admin/dashboard/summary:
 *   get:
 *     tags: [Dashboard]
 *     summary: Executive sales KPIs, order lifecycle breakdown, and IST sales trends
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - name: range
 *         in: query
 *         schema: { type: string, enum: [today, 7d, 30d], default: 30d }
 *     responses:
 *       200:
 *         description: Executive dashboard analytics payload
 *       403:
 *         $ref: '#/components/responses/ForbiddenError'
 */

/**
 * @openapi
 * /admin/reports/sales:
 *   get:
 *     tags: [Reports]
 *     summary: Sales register report with line-level tax breakdown
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - name: startDate
 *         in: query
 *         schema: { type: string, format: date }
 *       - name: endDate
 *         in: query
 *         schema: { type: string, format: date }
 *       - name: format
 *         in: query
 *         schema: { type: string, enum: [json, csv], default: json }
 *     responses:
 *       200:
 *         description: Sales report data or RFC 4180 CSV export
 *       403:
 *         $ref: '#/components/responses/ForbiddenError'
 */

/**
 * @openapi
 * /admin/reports/batch-wise:
 *   get:
 *     tags: [Reports]
 *     summary: Batch-wise inventory audit and valuation report
 *     description: Supplier unit cost is strictly redacted unless user has inventory.view-cost permission.
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - name: format
 *         in: query
 *         schema: { type: string, enum: [json, csv], default: json }
 *     responses:
 *       200:
 *         description: Batch report data or CSV stream
 *       403:
 *         $ref: '#/components/responses/ForbiddenError'
 */

/**
 * @openapi
 * /admin/manual-returns:
 *   post:
 *     tags: [Returns & Refunds]
 *     summary: Record manual return with original batch FIFO restocking vs damage write-off
 *     security:
 *       - BearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [orderId, items, refund]
 *             properties:
 *               orderId: { type: string }
 *               items:
 *                 type: array
 *                 items:
 *                   type: object
 *                   required: [itemId, qty, condition]
 *                   properties:
 *                     itemId: { type: string }
 *                     qty: { type: integer }
 *                     condition: { type: string, enum: [RESELLABLE, DAMAGED] }
 *                     restock: { type: boolean, default: true }
 *               refund:
 *                 type: object
 *                 required: [mode, amount]
 *                 properties:
 *                   mode: { type: string, enum: [RAZORPAY, UPI, BANK, NONE] }
 *                   amount: { type: integer }
 *     responses:
 *       201:
 *         description: Return recorded and processed
 *       403:
 *         $ref: '#/components/responses/ForbiddenError'
 */

module.exports = {};

