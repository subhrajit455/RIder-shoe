/**
 * @file openapiPaths.js
 * Comprehensive OpenAPI 3.0.3 JSDoc specifications for the Rider Shoe and Fashion API.
 * All paths are relative to the API base prefix (e.g. /api/v1).
 */

// =============================================================================
// HEALTH & MONITORING
// =============================================================================

/**
 * @openapi
 * /health:
 *   get:
 *     tags: [Health]
 *     summary: Basic health check probe
 *     description: Returns 200 OK with server uptime, environment, and system timestamp for load balancers.
 *     responses:
 *       200:
 *         description: Service is healthy
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success: { type: boolean, example: true }
 *                 message: { type: string, example: "Rider Shoe and Fashion Backend API is healthy" }
 *                 data:
 *                   type: object
 *                   properties:
 *                     status: { type: string, example: "ok" }
 *                     environment: { type: string, example: "development" }
 *                     uptime: { type: number, example: 42.12 }
 *                     timestamp: { type: string, format: date-time }
 */

/**
 * @openapi
 * /health/ready:
 *   get:
 *     tags: [Health]
 *     summary: Deep readiness probe (Database & System)
 *     description: Checks live connectivity to MongoDB replica set and critical services.
 *     responses:
 *       200:
 *         description: All subsystems are operational
 *       503:
 *         description: One or more critical subsystems are degraded
 */

// =============================================================================
// AUTHENTICATION (ADMIN & CUSTOMER)
// =============================================================================

/**
 * @openapi
 * /auth/admin/login:
 *   post:
 *     tags: [Auth]
 *     summary: Admin staff login
 *     description: Authenticates admin users via email and password. Returns a short-lived JWT access token and sets an HTTP-only refresh cookie (`ynr_admin_rt`).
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
 *                 example: "admin@ridershoeandfashion.com"
 *               password:
 *                 type: string
 *                 format: password
 *                 example: "Admin@123456"
 *     responses:
 *       200:
 *         description: Authenticated successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success: { type: boolean, example: true }
 *                 message: { type: string, example: "Admin login successful" }
 *                 data:
 *                   type: object
 *                   properties:
 *                     accessToken: { type: string }
 *                     user:
 *                       type: object
 *                       properties:
 *                         id: { type: string }
 *                         name: { type: string }
 *                         email: { type: string }
 *                         role: { type: string, example: "SUPER_ADMIN" }
 *                         permissions: { type: array, items: { type: string } }
 *       401:
 *         $ref: '#/components/responses/UnauthorizedError'
 */

/**
 * @openapi
 * /auth/admin/refresh:
 *   post:
 *     tags: [Auth]
 *     summary: Rotate admin refresh token and obtain fresh access token
 *     description: Reads `ynr_admin_rt` cookie and issues a new access token while rotating the refresh token. Enforces reuse detection.
 *     responses:
 *       200:
 *         description: Access token refreshed successfully
 *       401:
 *         $ref: '#/components/responses/UnauthorizedError'
 */

/**
 * @openapi
 * /auth/admin/logout:
 *   post:
 *     tags: [Auth]
 *     summary: Revoke admin session
 *     description: Revokes active admin session in database and clears the `ynr_admin_rt` cookie.
 *     responses:
 *       200:
 *         description: Logged out successfully
 */

/**
 * @openapi
 * /auth/customer/register:
 *   post:
 *     tags: [Auth]
 *     summary: Customer registration
 *     description: Registers a new customer account and sends an email verification link.
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [name, email, password]
 *             properties:
 *               name:
 *                 type: string
 *                 example: "Priya Sharma"
 *               email:
 *                 type: string
 *                 format: email
 *                 example: "priya@example.com"
 *               phone:
 *                 type: string
 *                 example: "9876543210"
 *               password:
 *                 type: string
 *                 format: password
 *                 minLength: 8
 *                 example: "Customer@1234"
 *     responses:
 *       201:
 *         description: Customer registered successfully; verification email dispatched
 *       409:
 *         description: An account with this email or phone already exists
 */

/**
 * @openapi
 * /auth/customer/login:
 *   post:
 *     tags: [Auth]
 *     summary: Customer login
 *     description: Authenticates customer via email and password. Returns JWT access token and sets HTTP-only refresh cookie (`ynr_cust_rt`).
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
 *                 example: "priya@example.com"
 *               password:
 *                 type: string
 *                 format: password
 *                 example: "Customer@1234"
 *     responses:
 *       200:
 *         description: Customer authenticated successfully
 *       401:
 *         $ref: '#/components/responses/UnauthorizedError'
 */

/**
 * @openapi
 * /auth/customer/refresh:
 *   post:
 *     tags: [Auth]
 *     summary: Rotate customer refresh token
 *     description: Reads `ynr_cust_rt` cookie, issues fresh JWT access token, and rotates refresh token.
 *     responses:
 *       200:
 *         description: Token refreshed successfully
 *       401:
 *         $ref: '#/components/responses/UnauthorizedError'
 */

/**
 * @openapi
 * /auth/customer/logout:
 *   post:
 *     tags: [Auth]
 *     summary: Revoke customer session
 *     description: Revokes customer refresh token and clears `ynr_cust_rt` cookie.
 *     responses:
 *       200:
 *         description: Logged out successfully
 */

/**
 * @openapi
 * /auth/customer/forgot-password:
 *   post:
 *     tags: [Auth]
 *     summary: Request password reset link
 *     description: Sends a secure password reset token to the customer's registered email address.
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [email]
 *             properties:
 *               email:
 *                 type: string
 *                 format: email
 *                 example: "priya@example.com"
 *     responses:
 *       200:
 *         description: Password reset link dispatched if account exists
 */

/**
 * @openapi
 * /auth/customer/reset-password:
 *   post:
 *     tags: [Auth]
 *     summary: Reset password with token
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [token, password]
 *             properties:
 *               token:
 *                 type: string
 *                 example: "32_char_hex_token"
 *               password:
 *                 type: string
 *                 format: password
 *                 minLength: 8
 *                 example: "NewPassword@1234"
 *     responses:
 *       200:
 *         description: Password updated successfully
 *       400:
 *         description: Token expired or invalid
 */

/**
 * @openapi
 * /auth/customer/verify-email:
 *   post:
 *     tags: [Auth]
 *     summary: Verify customer email address
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [token]
 *             properties:
 *               token:
 *                 type: string
 *                 example: "32_char_hex_verification_token"
 *     responses:
 *       200:
 *         description: Email verified successfully
 */

/**
 * @openapi
 * /auth/customer/resend-verification:
 *   post:
 *     tags: [Auth]
 *     summary: Resend email verification token
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [email]
 *             properties:
 *               email:
 *                 type: string
 *                 format: email
 *                 example: "priya@example.com"
 *     responses:
 *       200:
 *         description: Verification email resent if account unverified
 */

// =============================================================================
// USERS, PROFILES & ADDRESSES
// =============================================================================

/**
 * @openapi
 * /admin/me:
 *   get:
 *     tags: [Users & Profile]
 *     summary: Get current authenticated admin profile
 *     security:
 *       - BearerAuth: []
 *     responses:
 *       200:
 *         description: Admin user profile details
 *   patch:
 *     tags: [Users & Profile]
 *     summary: Update current admin profile details
 *     security:
 *       - BearerAuth: []
 *     requestBody:
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               name: { type: string }
 *     responses:
 *       200:
 *         description: Profile updated successfully
 */

/**
 * @openapi
 * /admin/me/change-password:
 *   post:
 *     tags: [Users & Profile]
 *     summary: Change admin password
 *     security:
 *       - BearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [currentPassword, newPassword]
 *             properties:
 *               currentPassword: { type: string }
 *               newPassword: { type: string, minLength: 8 }
 *     responses:
 *       200:
 *         description: Password updated successfully
 */

/**
 * @openapi
 * /admin/staff:
 *   get:
 *     tags: [Users & Profile]
 *     summary: List all admin staff members (SUPER_ADMIN only)
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - name: page
 *         in: query
 *         schema: { type: integer, default: 1 }
 *       - name: limit
 *         in: query
 *         schema: { type: integer, default: 20 }
 *     responses:
 *       200:
 *         description: Paginated staff list
 *   post:
 *     tags: [Users & Profile]
 *     summary: Create new staff member (SUPER_ADMIN only)
 *     security:
 *       - BearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [name, email, password, role]
 *             properties:
 *               name: { type: string }
 *               email: { type: string, format: email }
 *               password: { type: string, minLength: 8 }
 *               role: { type: string, enum: [ADMIN, MANAGER, STAFF] }
 *               permissions: { type: array, items: { type: string } }
 *     responses:
 *       201:
 *         description: Staff member created
 */

/**
 * @openapi
 * /admin/staff/{id}:
 *   get:
 *     tags: [Users & Profile]
 *     summary: Get staff member by ID
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - name: id
 *         in: path
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200:
 *         description: Staff details
 *   patch:
 *     tags: [Users & Profile]
 *     summary: Update staff member
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - name: id
 *         in: path
 *         required: true
 *         schema: { type: string }
 *     requestBody:
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               name: { type: string }
 *               role: { type: string }
 *               permissions: { type: array, items: { type: string } }
 *     responses:
 *       200:
 *         description: Staff updated
 */

/**
 * @openapi
 * /admin/staff/{id}/deactivate:
 *   patch:
 *     tags: [Users & Profile]
 *     summary: Deactivate staff account
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - name: id
 *         in: path
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200:
 *         description: Staff deactivated
 */

/**
 * @openapi
 * /admin/staff/{id}/reactivate:
 *   patch:
 *     tags: [Users & Profile]
 *     summary: Reactivate staff account
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - name: id
 *         in: path
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200:
 *         description: Staff reactivated
 */

/**
 * @openapi
 * /me:
 *   get:
 *     tags: [Users & Profile]
 *     summary: Get customer profile
 *     security:
 *       - BearerAuth: []
 *     responses:
 *       200:
 *         description: Customer profile details
 *   patch:
 *     tags: [Users & Profile]
 *     summary: Update customer profile
 *     security:
 *       - BearerAuth: []
 *     requestBody:
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               name: { type: string }
 *               phone: { type: string }
 *     responses:
 *       200:
 *         description: Profile updated
 */

/**
 * @openapi
 * /me/change-password:
 *   post:
 *     tags: [Users & Profile]
 *     summary: Change customer password
 *     security:
 *       - BearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [currentPassword, newPassword]
 *             properties:
 *               currentPassword: { type: string }
 *               newPassword: { type: string, minLength: 8 }
 *     responses:
 *       200:
 *         description: Password updated
 */

/**
 * @openapi
 * /addresses:
 *   get:
 *     tags: [Users & Profile]
 *     summary: List customer saved addresses
 *     security:
 *       - BearerAuth: []
 *     responses:
 *       200:
 *         description: List of saved addresses
 *   post:
 *     tags: [Users & Profile]
 *     summary: Add new delivery address
 *     security:
 *       - BearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/Address'
 *     responses:
 *       201:
 *         description: Address saved
 */

/**
 * @openapi
 * /addresses/{id}:
 *   get:
 *     tags: [Users & Profile]
 *     summary: Get single address by ID
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - name: id
 *         in: path
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200:
 *         description: Address details
 *   patch:
 *     tags: [Users & Profile]
 *     summary: Update saved address
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - name: id
 *         in: path
 *         required: true
 *         schema: { type: string }
 *     requestBody:
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/Address'
 *     responses:
 *       200:
 *         description: Address updated
 *   delete:
 *     tags: [Users & Profile]
 *     summary: Delete saved address
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - name: id
 *         in: path
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200:
 *         description: Address deleted
 */

/**
 * @openapi
 * /addresses/{id}/default:
 *   patch:
 *     tags: [Users & Profile]
 *     summary: Mark address as default delivery address
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - name: id
 *         in: path
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200:
 *         description: Set as default address
 */

// =============================================================================
// STOREFRONT PRODUCTS & CATALOG
// =============================================================================

/**
 * @openapi
 * /store/products:
 *   get:
 *     tags: [Products]
 *     summary: Browse storefront catalog products
 *     description: Public product listing with facet filters, sorting, and pagination.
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
 *         description: Minimum price in integer paise
 *       - name: maxPrice
 *         in: query
 *         schema: { type: integer }
 *         description: Maximum price in integer paise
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
 *         description: Full product details with variants, attributes, and available stock
 *       404:
 *         $ref: '#/components/responses/NotFoundError'
 */

/**
 * @openapi
 * /store/products/{slug}/similar:
 *   get:
 *     tags: [Products]
 *     summary: Retrieve similar product recommendations
 *     parameters:
 *       - name: slug
 *         in: path
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200:
 *         description: Array of related products
 */

/**
 * @openapi
 * /store/search:
 *   get:
 *     tags: [Products]
 *     summary: Full-text product search
 *     parameters:
 *       - name: q
 *         in: query
 *         required: true
 *         schema: { type: string }
 *       - name: page
 *         in: query
 *         schema: { type: integer, default: 1 }
 *     responses:
 *       200:
 *         description: Matching products search results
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
 * /store/filters:
 *   get:
 *     tags: [Products]
 *     summary: Get dynamic facet filter options for current category or query
 *     parameters:
 *       - name: category
 *         in: query
 *         schema: { type: string }
 *       - name: audience
 *         in: query
 *         schema: { type: string }
 *     responses:
 *       200:
 *         description: Dynamic filter counts for prices, sizes, colors, and fabrics
 */

/**
 * @openapi
 * /store/menu:
 *   get:
 *     tags: [Catalog]
 *     summary: Storefront navigation menu hierarchy
 *     description: Hierarchical navigation taxonomy of Audiences -> Categories -> Subcategories.
 *     responses:
 *       200:
 *         description: Nested navigation menu tree
 */

/**
 * @openapi
 * /store/size-charts/{id}:
 *   get:
 *     tags: [Catalog]
 *     summary: Public size chart details by ID
 *     parameters:
 *       - name: id
 *         in: path
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200:
 *         description: Measurement metrics table
 */

/**
 * @openapi
 * /store/batch/{batchNo}:
 *   get:
 *     tags: [Inventory & Batches]
 *     summary: Public customer authenticity and batch origin lookup
 *     description: Returns genuine product authenticity verification card while strictly isolating internal supplier costs.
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
 *         description: Share product landing payload with updated customer price in paise
 *       404:
 *         $ref: '#/components/responses/NotFoundError'
 */

// =============================================================================
// CART & WISHLIST
// =============================================================================

/**
 * @openapi
 * /cart:
 *   get:
 *     tags: [Cart & Wishlist]
 *     summary: Get current cart for customer or guest
 *     responses:
 *       200:
 *         description: Shopping cart with line items, applied coupon, and totals in paise
 */

/**
 * @openapi
 * /cart/items:
 *   post:
 *     tags: [Cart & Wishlist]
 *     summary: Add item to cart
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [variantId, qty]
 *             properties:
 *               variantId: { type: string }
 *               qty: { type: integer, minimum: 1, default: 1 }
 *     responses:
 *       200:
 *         description: Item added; updated cart returned
 */

/**
 * @openapi
 * /cart/items/{variantId}:
 *   patch:
 *     tags: [Cart & Wishlist]
 *     summary: Update cart item quantity
 *     parameters:
 *       - name: variantId
 *         in: path
 *         required: true
 *         schema: { type: string }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [qty]
 *             properties:
 *               qty: { type: integer, minimum: 1 }
 *     responses:
 *       200:
 *         description: Quantity updated
 *   delete:
 *     tags: [Cart & Wishlist]
 *     summary: Remove item from cart
 *     parameters:
 *       - name: variantId
 *         in: path
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200:
 *         description: Item removed from cart
 */

/**
 * @openapi
 * /cart/coupon:
 *   post:
 *     tags: [Cart & Wishlist]
 *     summary: Apply promo coupon to cart
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [code]
 *             properties:
 *               code: { type: string, example: "FESTIVE15" }
 *     responses:
 *       200:
 *         description: Coupon applied; discounted totals computed
 *   delete:
 *     tags: [Cart & Wishlist]
 *     summary: Remove applied coupon from cart
 *     responses:
 *       200:
 *         description: Coupon removed
 */

/**
 * @openapi
 * /cart/merge:
 *   post:
 *     tags: [Cart & Wishlist]
 *     summary: Merge guest cart into customer cart after login
 *     security:
 *       - BearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [guestToken]
 *             properties:
 *               guestToken: { type: string }
 *     responses:
 *       200:
 *         description: Carts merged successfully
 */

/**
 * @openapi
 * /wishlist:
 *   get:
 *     tags: [Cart & Wishlist]
 *     summary: Get customer wishlist
 *     security:
 *       - BearerAuth: []
 *     responses:
 *       200:
 *         description: Wishlist products array
 */

/**
 * @openapi
 * /wishlist/check/{productId}:
 *   get:
 *     tags: [Cart & Wishlist]
 *     summary: Check if a product is in customer wishlist
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - name: productId
 *         in: path
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200:
 *         description: Object with inWishlist boolean
 */

/**
 * @openapi
 * /wishlist/merge:
 *   post:
 *     tags: [Cart & Wishlist]
 *     summary: Merge guest wishlist into customer account on login
 *     security:
 *       - BearerAuth: []
 *     requestBody:
 *       required: false
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               guestToken: { type: string }
 *               productIds:
 *                 type: array
 *                 items: { type: string }
 *     responses:
 *       200:
 *         description: Merged customer wishlist
 *       401:
 *         description: Unauthorized
 */

/**
 * @openapi
 * /wishlist/{productId}:
 *   post:
 *     tags: [Cart & Wishlist]
 *     summary: Add product to wishlist
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - name: productId
 *         in: path
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200:
 *         description: Added to wishlist
 *   delete:
 *     tags: [Cart & Wishlist]
 *     summary: Remove product from wishlist
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - name: productId
 *         in: path
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200:
 *         description: Removed from wishlist
 */

// =============================================================================
// CHECKOUT, ORDERS & PAYMENTS
// =============================================================================

/**
 * @openapi
 * /checkout/preview:
 *   post:
 *     tags: [Checkout & Orders]
 *     summary: Preview checkout calculation (Taxes, Discounts, Shipping)
 *     description: Computes full order pricing breakdown, line items, discounts, shipping fees, and GST tax in integer paise without placing the order.
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               items:
 *                 type: array
 *                 items:
 *                   type: object
 *                   required: [variantId, qty]
 *                   properties:
 *                     variantId: { type: string }
 *                     qty: { type: integer, minimum: 1 }
 *               shippingAddress:
 *                 $ref: '#/components/schemas/Address'
 *               couponCode:
 *                 type: string
 *               paymentMethod:
 *                 type: string
 *                 enum: [ONLINE, COD]
 *                 default: ONLINE
 *               shareToken:
 *                 type: string
 *     responses:
 *       200:
 *         description: Detailed pricing breakdown in integer paise
 */

/**
 * @openapi
 * /checkout/place:
 *   post:
 *     tags: [Checkout & Orders]
 *     summary: Place and confirm customer order
 *     description: Atomically reserves stock via FIFO batch allocation, records order, and creates Razorpay order if payment method is ONLINE.
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [idempotencyKey, shippingAddress, paymentMethod]
 *             properties:
 *               idempotencyKey:
 *                 type: string
 *                 example: "order-idem-uuid-12345"
 *               shippingAddress:
 *                 $ref: '#/components/schemas/Address'
 *               billingAddress:
 *                 $ref: '#/components/schemas/Address'
 *               paymentMethod:
 *                 type: string
 *                 enum: [ONLINE, COD]
 *                 default: ONLINE
 *               couponCode:
 *                 type: string
 *               shareToken:
 *                 type: string
 *     security:
 *       - BearerAuth: []
 *     responses:
 *       201:
 *         description: Order placed successfully; returns order details and Razorpay payload if ONLINE
 *       400:
 *         $ref: '#/components/responses/ValidationError'
 *       401:
 *         $ref: '#/components/responses/UnauthorizedError'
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
 *         description: Payment signature verified; order transitioned to PAID
 */

/**
 * @openapi
 * /payments/razorpay/webhook:
 *   post:
 *     tags: [Payments]
 *     summary: Razorpay webhook callback
 *     responses:
 *       200:
 *         description: Webhook processed
 */

/**
 * @openapi
 * /orders:
 *   get:
 *     tags: [Checkout & Orders]
 *     summary: List customer orders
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
 *         description: Paginated orders list
 */

/**
 * @openapi
 * /orders/{orderNo}:
 *   get:
 *     tags: [Checkout & Orders]
 *     summary: Get single order details by order number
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
 * /orders/{orderNo}/cancel:
 *   post:
 *     tags: [Checkout & Orders]
 *     summary: Cancel order before fulfillment
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - name: orderNo
 *         in: path
 *         required: true
 *         schema: { type: string }
 *     requestBody:
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               reason: { type: string }
 *     responses:
 *       200:
 *         description: Order cancelled and stock refunded to batch
 */

/**
 * @openapi
 * /orders/{orderNo}/invoices/{type}:
 *   get:
 *     tags: [Checkout & Orders]
 *     summary: Download customer order invoice PDF
 *     parameters:
 *       - name: orderNo
 *         in: path
 *         required: true
 *         schema: { type: string }
 *       - name: type
 *         in: path
 *         required: true
 *         schema: { type: string, enum: [CUSTOMER, TAX] }
 *     responses:
 *       200:
 *         description: PDF file binary stream
 *         content:
 *           application/pdf:
 *             schema:
 *               type: string
 *               format: binary
 */

/**
 * @openapi
 * /orders/{orderNo}/track:
 *   get:
 *     tags: [Shipping]
 *     summary: Track customer order shipment
 *     parameters:
 *       - name: orderNo
 *         in: path
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200:
 *         description: Live shipment tracking checkpoints
 */

// =============================================================================
// RESELLING & AFFILIATE
// =============================================================================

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
 *         description: Application submitted for admin review
 */

/**
 * @openapi
 * /reseller/me:
 *   get:
 *     tags: [Reselling]
 *     summary: Get reseller profile and approval status
 *     security:
 *       - BearerAuth: []
 *     responses:
 *       200:
 *         description: Reseller profile details
 *   patch:
 *     tags: [Reselling]
 *     summary: Update reseller profile or payout settings
 *     security:
 *       - BearerAuth: []
 *     responses:
 *       200:
 *         description: Updated profile
 */

/**
 * @openapi
 * /reseller/shares:
 *   get:
 *     tags: [Reselling]
 *     summary: List reseller custom markup share links
 *     security:
 *       - BearerAuth: []
 *     responses:
 *       200:
 *         description: List of active share links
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
 * /reseller/shares/{id}:
 *   patch:
 *     tags: [Reselling]
 *     summary: Update custom margins on an existing share link
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - name: id
 *         in: path
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200:
 *         description: Share updated
 */

/**
 * @openapi
 * /reseller/wallet:
 *   get:
 *     tags: [Reselling]
 *     summary: View dynamic reseller wallet balance and ledger
 *     security:
 *       - BearerAuth: []
 *     responses:
 *       200:
 *         description: Balances (pending, available, paid in paise) and transaction ledger
 */

/**
 * @openapi
 * /reseller/payouts:
 *   get:
 *     tags: [Reselling]
 *     summary: List reseller payout history
 *     security:
 *       - BearerAuth: []
 *     responses:
 *       200:
 *         description: Payout requests history
 *   post:
 *     tags: [Reselling]
 *     summary: Request payout from available wallet balance
 *     security:
 *       - BearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [amountPaise]
 *             properties:
 *               amountPaise: { type: integer, minimum: 50000, example: 250000 }
 *     responses:
 *       201:
 *         description: Payout request submitted
 */

/**
 * @openapi
 * /reseller/orders:
 *   get:
 *     tags: [Reselling]
 *     summary: List customer orders placed via reseller share links
 *     security:
 *       - BearerAuth: []
 *     responses:
 *       200:
 *         description: Reseller referred orders
 */

// =============================================================================
// REVIEWS & RATINGS
// =============================================================================

/**
 * @openapi
 * /reviews/product/{slug}:
 *   get:
 *     tags: [Reviews]
 *     summary: Get public reviews for a product
 *     parameters:
 *       - name: slug
 *         in: path
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200:
 *         description: List of approved reviews with ratings breakdown
 */

/**
 * @openapi
 * /reviews:
 *   post:
 *     tags: [Reviews]
 *     summary: Submit customer review
 *     security:
 *       - BearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [productId, rating, title, body]
 *             properties:
 *               productId: { type: string }
 *               rating: { type: integer, minimum: 1, maximum: 5 }
 *               title: { type: string }
 *               body: { type: string }
 *               images: { type: array, items: { type: string } }
 *     responses:
 *       201:
 *         description: Review submitted for moderation
 */

/**
 * @openapi
 * /reviews/me:
 *   get:
 *     tags: [Reviews]
 *     summary: Get reviews submitted by current customer
 *     security:
 *       - BearerAuth: []
 *     responses:
 *       200:
 *         description: Customer reviews
 */

/**
 * @openapi
 * /reviews/{id}:
 *   patch:
 *     tags: [Reviews]
 *     summary: Edit my review
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - name: id
 *         in: path
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200:
 *         description: Review updated
 *   delete:
 *     tags: [Reviews]
 *     summary: Delete my review
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - name: id
 *         in: path
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200:
 *         description: Review deleted
 */

/**
 * @openapi
 * /reviews/{id}/helpful:
 *   post:
 *     tags: [Reviews]
 *     summary: Vote review as helpful
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - name: id
 *         in: path
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200:
 *         description: Helpful vote recorded
 */

/**
 * @openapi
 * /reviews/{id}/report:
 *   post:
 *     tags: [Reviews]
 *     summary: Report abusive review
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - name: id
 *         in: path
 *         required: true
 *         schema: { type: string }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [reason]
 *             properties:
 *               reason: { type: string }
 *     responses:
 *       200:
 *         description: Report submitted
 */

// =============================================================================
// STOREFRONT CMS & SETTINGS
// =============================================================================

/**
 * @openapi
 * /store/home:
 *   get:
 *     tags: [CMS & Content]
 *     summary: Get homepage layout and active sections
 *     responses:
 *       200:
 *         description: Hero banners, curated grids, and featured product carousels
 */

/**
 * @openapi
 * /store/banners:
 *   get:
 *     tags: [CMS & Content]
 *     summary: Get active storefront banners
 *     responses:
 *       200:
 *         description: Active banner images and redirection targets
 */

/**
 * @openapi
 * /store/pages/{slug}:
 *   get:
 *     tags: [CMS & Content]
 *     summary: Get public policy or legal CMS page by slug
 *     parameters:
 *       - name: slug
 *         in: path
 *         required: true
 *         schema: { type: string, example: "terms-and-conditions" }
 *     responses:
 *       200:
 *         description: CMS page content
 */

/**
 * @openapi
 * /store/pincode/{pin}:
 *   get:
 *     tags: [Shipping]
 *     summary: Check pincode serviceability and estimated delivery days
 *     parameters:
 *       - name: pin
 *         in: path
 *         required: true
 *         schema: { type: string, example: "110001" }
 *     responses:
 *       200:
 *         description: Serviceability status and estimated delivery time
 */

/**
 * @openapi
 * /store/enquiry:
 *   post:
 *     tags: [CMS & Content]
 *     summary: Submit customer contact inquiry
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [name, email, message]
 *             properties:
 *               name: { type: string }
 *               email: { type: string, format: email }
 *               phone: { type: string }
 *               subject: { type: string }
 *               message: { type: string }
 *     responses:
 *       201:
 *         description: Enquiry received
 */

/**
 * @openapi
 * /store/settings/config:
 *   get:
 *     tags: [Settings]
 *     summary: Get public storefront configuration
 *     description: Store name, currency code, contact info, and operational business details.
 *     responses:
 *       200:
 *         description: Public store settings
 */

// =============================================================================
// ADMIN CATALOG & TAXONOMY
// =============================================================================

/**
 * @openapi
 * /admin/audiences:
 *   get:
 *     tags: [Catalog]
 *     summary: List all audiences (Women, Men, Kids)
 *     security:
 *       - BearerAuth: []
 *     responses:
 *       200:
 *         description: Audiences list
 *   post:
 *     tags: [Catalog]
 *     summary: Create audience
 *     security:
 *       - BearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [name, slug]
 *             properties:
 *               name: { type: string }
 *               slug: { type: string }
 *     responses:
 *       201:
 *         description: Audience created
 */

/**
 * @openapi
 * /admin/audiences/{id}:
 *   get:
 *     tags: [Catalog]
 *     summary: Get audience by ID
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - name: id
 *         in: path
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200:
 *         description: Audience details
 *   patch:
 *     tags: [Catalog]
 *     summary: Update audience
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - name: id
 *         in: path
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200:
 *         description: Audience updated
 *   delete:
 *     tags: [Catalog]
 *     summary: Delete audience
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - name: id
 *         in: path
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200:
 *         description: Audience deleted
 */

/**
 * @openapi
 * /admin/categories:
 *   get:
 *     tags: [Catalog]
 *     summary: List all categories
 *     security:
 *       - BearerAuth: []
 *     responses:
 *       200:
 *         description: Categories list
 *   post:
 *     tags: [Catalog]
 *     summary: Create category
 *     security:
 *       - BearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [name, slug, audienceId]
 *             properties:
 *               name: { type: string }
 *               slug: { type: string }
 *               audienceId: { type: string }
 *     responses:
 *       201:
 *         description: Category created
 */

/**
 * @openapi
 * /admin/categories/{id}:
 *   get:
 *     tags: [Catalog]
 *     summary: Get category by ID
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - name: id
 *         in: path
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200:
 *         description: Category details
 *   patch:
 *     tags: [Catalog]
 *     summary: Update category
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - name: id
 *         in: path
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200:
 *         description: Category updated
 *   delete:
 *     tags: [Catalog]
 *     summary: Delete category
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - name: id
 *         in: path
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200:
 *         description: Category deleted
 */

/**
 * @openapi
 * /admin/subcategories:
 *   get:
 *     tags: [Catalog]
 *     summary: List all subcategories
 *     security:
 *       - BearerAuth: []
 *     responses:
 *       200:
 *         description: Subcategories list
 *   post:
 *     tags: [Catalog]
 *     summary: Create subcategory
 *     security:
 *       - BearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [name, slug, categoryId]
 *             properties:
 *               name: { type: string }
 *               slug: { type: string }
 *               categoryId: { type: string }
 *     responses:
 *       201:
 *         description: Subcategory created
 */

/**
 * @openapi
 * /admin/subcategories/{id}:
 *   get:
 *     tags: [Catalog]
 *     summary: Get subcategory by ID
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - name: id
 *         in: path
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200:
 *         description: Subcategory details
 *   patch:
 *     tags: [Catalog]
 *     summary: Update subcategory
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - name: id
 *         in: path
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200:
 *         description: Subcategory updated
 *   delete:
 *     tags: [Catalog]
 *     summary: Delete subcategory
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - name: id
 *         in: path
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200:
 *         description: Subcategory deleted
 */

/**
 * @openapi
 * /admin/attributes:
 *   get:
 *     tags: [Catalog]
 *     summary: List all product attributes (Fabrics, Weaves, Occasions)
 *     security:
 *       - BearerAuth: []
 *     responses:
 *       200:
 *         description: Attributes list
 *   post:
 *     tags: [Catalog]
 *     summary: Create product attribute
 *     security:
 *       - BearerAuth: []
 *     responses:
 *       201:
 *         description: Attribute created
 */

/**
 * @openapi
 * /admin/attributes/{id}:
 *   get:
 *     tags: [Catalog]
 *     summary: Get attribute by ID
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - name: id
 *         in: path
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200:
 *         description: Attribute details
 *   patch:
 *     tags: [Catalog]
 *     summary: Update attribute
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - name: id
 *         in: path
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200:
 *         description: Attribute updated
 *   delete:
 *     tags: [Catalog]
 *     summary: Delete attribute
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - name: id
 *         in: path
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200:
 *         description: Attribute deleted
 */

/**
 * @openapi
 * /admin/size-charts:
 *   get:
 *     tags: [Catalog]
 *     summary: List all size charts
 *     security:
 *       - BearerAuth: []
 *     responses:
 *       200:
 *         description: Size charts list
 *   post:
 *     tags: [Catalog]
 *     summary: Create size chart
 *     security:
 *       - BearerAuth: []
 *     responses:
 *       201:
 *         description: Size chart created
 */

/**
 * @openapi
 * /admin/size-charts/{id}:
 *   get:
 *     tags: [Catalog]
 *     summary: Get size chart by ID
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - name: id
 *         in: path
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200:
 *         description: Size chart details
 *   patch:
 *     tags: [Catalog]
 *     summary: Update size chart
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - name: id
 *         in: path
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200:
 *         description: Size chart updated
 *   delete:
 *     tags: [Catalog]
 *     summary: Delete size chart
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - name: id
 *         in: path
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200:
 *         description: Size chart deleted
 */

/**
 * @openapi
 * /admin/uploads:
 *   post:
 *     tags: [Catalog]
 *     summary: Upload media image to Vais Bucket CDN
 *     security:
 *       - BearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             required: [file]
 *             properties:
 *               file:
 *                 type: string
 *                 format: binary
 *     responses:
 *       201:
 *         description: Media uploaded; secure CDN URL and publicId returned
 */

// =============================================================================
// ADMIN PRODUCTS
// =============================================================================

/**
 * @openapi
 * /admin/products:
 *   get:
 *     tags: [Products]
 *     summary: List admin products
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - name: page
 *         in: query
 *         schema: { type: integer, default: 1 }
 *       - name: limit
 *         in: query
 *         schema: { type: integer, default: 20 }
 *       - name: search
 *         in: query
 *         schema: { type: string }
 *     responses:
 *       200:
 *         description: Admin product matrix list
 *   post:
 *     tags: [Products]
 *     summary: Create new product with variant options
 *     security:
 *       - BearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [title, slug, categoryId, variants]
 *             properties:
 *               title: { type: string, example: "Rider Pro Running Shoes" }
 *               slug: { type: string, example: "rider-pro-running-shoes" }
 *               categoryId: { type: string }
 *               specifications:
 *                 type: array
 *                 items:
 *                   type: object
 *                   properties:
 *                     key: { type: string, example: "Material" }
 *                     value: { type: string, example: "Breathable Mesh" }
 *               variants:
 *                 type: array
 *                 items:
 *                   type: object
 *                   required: [sku, mrpPaise, sellingPricePaise]
 *                   properties:
 *                     sku: { type: string }
 *                     size: { type: string, default: "FREE SIZE", example: "UK 9" }
 *                     mrpPaise: { type: integer, example: 299900 }
 *                     sellingPricePaise: { type: integer, example: 249900 }
 *     responses:
 *       201:
 *         description: Product created
 */

/**
 * @openapi
 * /admin/products/{id}:
 *   get:
 *     tags: [Products]
 *     summary: Get admin product details
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - name: id
 *         in: path
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200:
 *         description: Product details
 *   patch:
 *     tags: [Products]
 *     summary: Update product
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - name: id
 *         in: path
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200:
 *         description: Product updated
 *   delete:
 *     tags: [Products]
 *     summary: Soft delete or archive product
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - name: id
 *         in: path
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200:
 *         description: Product deleted
 */

/**
 * @openapi
 * /admin/products/{id}/status:
 *   patch:
 *     tags: [Products]
 *     summary: Toggle product publishing status (DRAFT / ACTIVE / ARCHIVED)
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - name: id
 *         in: path
 *         required: true
 *         schema: { type: string }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [status]
 *             properties:
 *               status: { type: string, enum: [DRAFT, ACTIVE, ARCHIVED] }
 *     responses:
 *       200:
 *         description: Status updated
 */

/**
 * @openapi
 * /admin/products/{id}/duplicate:
 *   post:
 *     tags: [Products]
 *     summary: Clone existing product into a new DRAFT
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - name: id
 *         in: path
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       201:
 *         description: Product duplicated
 */

/**
 * @openapi
 * /admin/products/export:
 *   get:
 *     tags: [Products]
 *     summary: Export product catalog as CSV spreadsheet
 *     security:
 *       - BearerAuth: []
 *     responses:
 *       200:
 *         description: CSV stream
 */

/**
 * @openapi
 * /admin/products/import:
 *   post:
 *     tags: [Products]
 *     summary: Bulk import products via Excel / CSV spreadsheet
 *     security:
 *       - BearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             required: [file]
 *             properties:
 *               file: { type: string, format: binary }
 *     responses:
 *       200:
 *         description: Bulk import results summary
 */

// =============================================================================
// ADMIN INVENTORY & BATCHES
// =============================================================================

/**
 * @openapi
 * /admin/batches:
 *   get:
 *     tags: [Inventory & Batches]
 *     summary: List inventory batches with FIFO stock tracking
 *     security:
 *       - BearerAuth: []
 *     responses:
 *       200:
 *         description: Batches list
 *   post:
 *     tags: [Inventory & Batches]
 *     summary: Create new production or procurement batch
 *     security:
 *       - BearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [variantId, batchNo, quantityReceived, costPerUnitPaise]
 *             properties:
 *               variantId: { type: string }
 *               batchNo: { type: string, example: "YN-2026-B001" }
 *               quantityReceived: { type: integer, example: 50 }
 *               costPerUnitPaise: { type: integer, example: 750000 }
 *               supplierName: { type: string, example: "Varanasi Silk Guild" }
 *     responses:
 *       201:
 *         description: Batch created
 */

/**
 * @openapi
 * /admin/batches/search:
 *   get:
 *     tags: [Inventory & Batches]
 *     summary: Search batches by SKU or batch number
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - name: q
 *         in: query
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200:
 *         description: Matching batches
 */

/**
 * @openapi
 * /admin/batches/{id}/receive:
 *   post:
 *     tags: [Inventory & Batches]
 *     summary: Receive stock into existing batch
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - name: id
 *         in: path
 *         required: true
 *         schema: { type: string }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [quantity]
 *             properties:
 *               quantity: { type: integer, minimum: 1 }
 *     responses:
 *       200:
 *         description: Stock received and variant available balance updated
 */

/**
 * @openapi
 * /admin/batches/{id}/status:
 *   patch:
 *     tags: [Inventory & Batches]
 *     summary: Update batch status (ACTIVE / EXHAUSTED / QUARANTINED)
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - name: id
 *         in: path
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200:
 *         description: Batch status updated
 */

/**
 * @openapi
 * /admin/inventory/adjust:
 *   post:
 *     tags: [Inventory & Batches]
 *     summary: Manual inventory stock adjustment (Damage / Correction)
 *     security:
 *       - BearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [variantId, batchId, deltaQuantity, reason]
 *             properties:
 *               variantId: { type: string }
 *               batchId: { type: string }
 *               deltaQuantity: { type: integer, example: -2 }
 *               reason: { type: string, example: "Fabric snag during showroom display" }
 *     responses:
 *       200:
 *         description: Adjustment recorded in FIFO ledger
 */

/**
 * @openapi
 * /admin/inventory/movements:
 *   get:
 *     tags: [Inventory & Batches]
 *     summary: Audit stock movement ledger
 *     security:
 *       - BearerAuth: []
 *     responses:
 *       200:
 *         description: Paginated stock movements ledger
 */

/**
 * @openapi
 * /admin/inventory/low-stock:
 *   get:
 *     tags: [Inventory & Batches]
 *     summary: Low stock warning alerts
 *     security:
 *       - BearerAuth: []
 *     responses:
 *       200:
 *         description: Variants below low-stock threshold
 */

// =============================================================================
// ADMIN ORDERS & SHIPMENTS
// =============================================================================

/**
 * @openapi
 * /admin/orders:
 *   get:
 *     tags: [Checkout & Orders]
 *     summary: List all orders with status and customer filters
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - name: status
 *         in: query
 *         schema: { type: string }
 *       - name: page
 *         in: query
 *         schema: { type: integer, default: 1 }
 *     responses:
 *       200:
 *         description: Paginated admin orders list
 */

/**
 * @openapi
 * /admin/orders/{orderNo}:
 *   get:
 *     tags: [Checkout & Orders]
 *     summary: Get detailed admin order view
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - name: orderNo
 *         in: path
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200:
 *         description: Full order details with batch allocations and shipment info
 */

/**
 * @openapi
 * /admin/orders/{orderNo}/status:
 *   patch:
 *     tags: [Checkout & Orders]
 *     summary: Update order status transition
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - name: orderNo
 *         in: path
 *         required: true
 *         schema: { type: string }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [status]
 *             properties:
 *               status: { type: string, enum: [PROCESSING, SHIPPED, DELIVERED, CANCELLED] }
 *     responses:
 *       200:
 *         description: Status updated
 */

/**
 * @openapi
 * /admin/orders/{orderNo}/packing-proof:
 *   post:
 *     tags: [Checkout & Orders]
 *     summary: Attach dispatch quality packing proof photos
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - name: orderNo
 *         in: path
 *         required: true
 *         schema: { type: string }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [images]
 *             properties:
 *               images: { type: array, items: { type: string } }
 *     responses:
 *       200:
 *         description: Packing proof attached
 */

/**
 * @openapi
 * /admin/orders/manual:
 *   post:
 *     tags: [Checkout & Orders]
 *     summary: Create VIP / Showroom manual order
 *     security:
 *       - BearerAuth: []
 *     responses:
 *       201:
 *         description: Manual order placed
 */

/**
 * @openapi
 * /admin/orders/{orderNo}/invoices/{type}:
 *   get:
 *     tags: [Checkout & Orders]
 *     summary: Download admin GST tax invoice or packing slip PDF
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - name: orderNo
 *         in: path
 *         required: true
 *         schema: { type: string }
 *       - name: type
 *         in: path
 *         required: true
 *         schema: { type: string, enum: [TAX, PACKING_SLIP] }
 *     responses:
 *       200:
 *         description: Binary PDF stream
 */

/**
 * @openapi
 * /admin/orders/{orderNo}/shipment/manual-awb:
 *   post:
 *     tags: [Shipping]
 *     summary: Override manual courier AWB tracking number
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - name: orderNo
 *         in: path
 *         required: true
 *         schema: { type: string }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [courier, awb]
 *             properties:
 *               courier: { type: string, example: "BlueDart" }
 *               awb: { type: string, example: "BLD123456789" }
 *     responses:
 *       200:
 *         description: Manual AWB linked
 */

/**
 * @openapi
 * /admin/orders/{orderNo}/shipment/retry:
 *   post:
 *     tags: [Shipping]
 *     summary: Retry automated Bigship courier shipment creation
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - name: orderNo
 *         in: path
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200:
 *         description: Shipment retried
 */

/**
 * @openapi
 * /admin/shipments:
 *   get:
 *     tags: [Shipping]
 *     summary: List all shipments
 *     security:
 *       - BearerAuth: []
 *     responses:
 *       200:
 *         description: Shipments list
 */

/**
 * @openapi
 * /admin/shipments/{id}:
 *   get:
 *     tags: [Shipping]
 *     summary: Get shipment details
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - name: id
 *         in: path
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200:
 *         description: Shipment details
 */

/**
 * @openapi
 * /admin/shipments/{id}/label:
 *   get:
 *     tags: [Shipping]
 *     summary: Download courier shipping label PDF
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - name: id
 *         in: path
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200:
 *         description: PDF shipping label
 */

/**
 * @openapi
 * /admin/shipments/{id}/pickup:
 *   post:
 *     tags: [Shipping]
 *     summary: Schedule warehouse courier pickup
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - name: id
 *         in: path
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200:
 *         description: Pickup scheduled
 */

/**
 * @openapi
 * /admin/shipments/{id}/cancel:
 *   post:
 *     tags: [Shipping]
 *     summary: Cancel shipment with courier
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - name: id
 *         in: path
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200:
 *         description: Shipment cancelled
 */

// =============================================================================
// ADMIN RESELLING & PAYOUTS
// =============================================================================

/**
 * @openapi
 * /admin/resellers:
 *   get:
 *     tags: [Reselling]
 *     summary: List resellers with status filtering
 *     security:
 *       - BearerAuth: []
 *     responses:
 *       200:
 *         description: Resellers list
 */

/**
 * @openapi
 * /admin/resellers/{id}/approve:
 *   patch:
 *     tags: [Reselling]
 *     summary: Approve pending reseller application
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - name: id
 *         in: path
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200:
 *         description: Reseller approved
 */

/**
 * @openapi
 * /admin/resellers/{id}/reject:
 *   patch:
 *     tags: [Reselling]
 *     summary: Reject reseller application
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - name: id
 *         in: path
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200:
 *         description: Reseller rejected
 */

/**
 * @openapi
 * /admin/resellers/{id}/suspend:
 *   patch:
 *     tags: [Reselling]
 *     summary: Suspend reseller account
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - name: id
 *         in: path
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200:
 *         description: Reseller suspended
 */

/**
 * @openapi
 * /admin/resellers/{id}/wallet/adjust:
 *   post:
 *     tags: [Reselling]
 *     summary: Manual admin adjustment to reseller wallet balance
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - name: id
 *         in: path
 *         required: true
 *         schema: { type: string }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [amountPaise, reason]
 *             properties:
 *               amountPaise: { type: integer, example: 50000 }
 *               reason: { type: string }
 *     responses:
 *       200:
 *         description: Wallet adjusted
 */

/**
 * @openapi
 * /admin/payouts:
 *   get:
 *     tags: [Reselling]
 *     summary: List all reseller payout requests
 *     security:
 *       - BearerAuth: []
 *     responses:
 *       200:
 *         description: Payouts list
 */

/**
 * @openapi
 * /admin/payouts/{id}/mark-paid:
 *   post:
 *     tags: [Reselling]
 *     summary: Mark payout as paid with bank reference number
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - name: id
 *         in: path
 *         required: true
 *         schema: { type: string }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [utr]
 *             properties:
 *               utr: { type: string, example: "UTR2026111000918" }
 *     responses:
 *       200:
 *         description: Payout completed
 */

// =============================================================================
// ADMIN MANUAL RETURNS & RESTOCKING
// =============================================================================

/**
 * @openapi
 * /admin/manual-returns:
 *   get:
 *     tags: [Returns & Refunds]
 *     summary: List customer returns and restocking records
 *     security:
 *       - BearerAuth: []
 *     responses:
 *       200:
 *         description: Returns list
 *   post:
 *     tags: [Returns & Refunds]
 *     summary: Record manual customer return with FIFO batch restocking
 *     description: Atomically restocks undamaged garments to their original production batch or writes off damaged items.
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
 *                     qty: { type: integer, minimum: 1 }
 *                     condition: { type: string, enum: [RESELLABLE, DAMAGED] }
 *                     restock: { type: boolean, default: true }
 *               refund:
 *                 type: object
 *                 required: [mode, amount]
 *                 properties:
 *                   mode: { type: string, enum: [RAZORPAY, UPI, BANK, NONE] }
 *                   amount: { type: integer, description: "Refund amount in integer paise" }
 *     responses:
 *       201:
 *         description: Return processed and inventory restocked
 */

// =============================================================================
// ADMIN DASHBOARD & REPORTS
// =============================================================================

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
 *         description: Sales report data or CSV stream
 */

/**
 * @openapi
 * /admin/reports/batch-wise:
 *   get:
 *     tags: [Reports]
 *     summary: Batch-wise inventory valuation and lineage audit
 *     description: Supplier unit cost is strictly redacted unless user has inventory.view-cost permission.
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - name: format
 *         in: query
 *         schema: { type: string, enum: [json, csv], default: json }
 *     responses:
 *       200:
 *         description: Batch audit report data or CSV export
 */

/**
 * @openapi
 * /admin/reports/gst-invoices:
 *   get:
 *     tags: [Reports]
 *     summary: GST compliance invoice audit report
 *     security:
 *       - BearerAuth: []
 *     responses:
 *       200:
 *         description: GST tax report data
 */

/**
 * @openapi
 * /admin/reports/manual-returns:
 *   get:
 *     tags: [Reports]
 *     summary: Returns and restocking valuation report
 *     security:
 *       - BearerAuth: []
 *     responses:
 *       200:
 *         description: Returns report
 */

/**
 * @openapi
 * /admin/reports/reselling:
 *   get:
 *     tags: [Reports]
 *     summary: Reseller performance and payout audit report
 *     security:
 *       - BearerAuth: []
 *     responses:
 *       200:
 *         description: Reseller report
 */

/**
 * @openapi
 * /admin/reports/customers:
 *   get:
 *     tags: [Reports]
 *     summary: Customer acquisition and lifetime value report
 *     security:
 *       - BearerAuth: []
 *     responses:
 *       200:
 *         description: Customers report
 */

// =============================================================================
// ADMIN COUPONS, CMS, AUDIT & NOTIFICATIONS
// =============================================================================

/**
 * @openapi
 * /admin/coupons:
 *   get:
 *     tags: [Pricing & Coupons]
 *     summary: List discount coupons
 *     security:
 *       - BearerAuth: []
 *     responses:
 *       200:
 *         description: Coupons list
 *   post:
 *     tags: [Pricing & Coupons]
 *     summary: Create discount coupon
 *     security:
 *       - BearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [code, type, value]
 *             properties:
 *               code: { type: string, example: "DIWALI20" }
 *               type: { type: string, enum: [PERCENT, FLAT] }
 *               value: { type: integer, description: "Percentage or integer paise" }
 *               minOrderValuePaise: { type: integer, example: 500000 }
 *     responses:
 *       201:
 *         description: Coupon created
 */

/**
 * @openapi
 * /admin/coupons/{id}:
 *   get:
 *     tags: [Pricing & Coupons]
 *     summary: Get coupon details
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - name: id
 *         in: path
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200:
 *         description: Coupon details
 *   patch:
 *     tags: [Pricing & Coupons]
 *     summary: Update coupon
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - name: id
 *         in: path
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200:
 *         description: Coupon updated
 *   delete:
 *     tags: [Pricing & Coupons]
 *     summary: Delete coupon
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - name: id
 *         in: path
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200:
 *         description: Coupon deleted
 */

/**
 * @openapi
 * /admin/settings:
 *   get:
 *     tags: [Settings]
 *     summary: Get complete platform administrative settings
 *     security:
 *       - BearerAuth: []
 *     responses:
 *       200:
 *         description: System settings
 */

/**
 * @openapi
 * /admin/settings/{section}:
 *   patch:
 *     tags: [Settings]
 *     summary: Update settings section (general, shipping, payment, tax)
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - name: section
 *         in: path
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200:
 *         description: Settings updated
 */

/**
 * @openapi
 * /admin/audit-logs:
 *   get:
 *     tags: [Audit]
 *     summary: List immutable security audit logs
 *     security:
 *       - BearerAuth: []
 *     responses:
 *       200:
 *         description: Paginated audit logs
 */

/**
 * @openapi
 * /notifications:
 *   get:
 *     tags: [Notifications]
 *     summary: List notifications for current user
 *     security:
 *       - BearerAuth: []
 *     responses:
 *       200:
 *         description: Notifications list
 */

/**
 * @openapi
 * /notifications/unread-count:
 *   get:
 *     tags: [Notifications]
 *     summary: Get unread notifications counter
 *     security:
 *       - BearerAuth: []
 *     responses:
 *       200:
 *         description: Unread count
 */

/**
 * @openapi
 * /notifications/read-all:
 *   patch:
 *     tags: [Notifications]
 *     summary: Mark all notifications as read
 *     security:
 *       - BearerAuth: []
 *     responses:
 *       200:
 *         description: Notifications marked read
 */

/**
 * @openapi
 * /webhooks/bigship:
 *   post:
 *     tags: [Shipping]
 *     summary: Bigship courier automated tracking webhook
 *     responses:
 *       200:
 *         description: Webhook received and shipment status updated
 */

module.exports = {};
