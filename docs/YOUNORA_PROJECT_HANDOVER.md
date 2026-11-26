# YOUNORA — Project Handover & Technical Overview

> **Document Purpose:** Concise, developer-ready technical handover for the **YOUNORA** luxury Indian ethnic & contemporary fashion e-commerce monorepo (`apps/backend`, `apps/storefront`, `apps/crm`, `packages/*`).
> **Verified Against Codebase:** `2026-11-26`. All paths, endpoints, models, and flows are directly traced from source files.

---

## 1. Project Overview

**YOUNORA** is an npm workspaces monorepo powering a luxury fashion e-commerce platform with standard B2C shopping, Meesho-style reselling, FIFO batch inventory lineage, GST invoicing, Razorpay payments, and Bigship logistics.

### Core Stack & Integrations
- **Backend (`@younora/backend`):** Node.js, Express 5, Mongoose 8 (MongoDB; Replica Set recommended for `withTransaction`, with automatic standalone fallback), Zod validation, JWT (`15m` access + rotating `7d` HTTP-only refresh cookies), Pino logging, Socket.IO, Swagger/OpenAPI (`swagger-ui-express`), PDFKit, XLSX.
- **Storefront (`@younora/storefront`):** React 18, Vite, React Router, TanStack React Query, Tailwind CSS, `@younora/shared-ui`, `@younora/shared-constants`.
- **CRM / Admin (`@younora/crm`):** React 18, Vite, React Router, TanStack React Query, Tailwind CSS, `@younora/shared-ui`, `@younora/shared-constants`.
- **Communication:** Storefront & CRM communicate with Backend over `/api/v1/*` REST APIs (Axios client in `@younora/shared-ui` with automatic JWT refresh) and Socket.IO (`/socket.io`) for real-time notifications. CRM CMS updates notify Storefront tabs via `BroadcastChannel('younora_cms_channel')`.
- **External Services:** **Razorpay** (online & COD-advance payments/refunds), **Bigship** (B2C shipping, AWB, labels, tracking webhooks), **Nodemailer/SMTP** (transactional emails), **VaisBucket / Cloudinary / Local Disk** (media upload fallback chain), **GA4 / Meta Pixel** (storefront analytics).

---

## 2. Folder Structure

```text
Younora/
├── package.json                     # Workspace scripts (dev, build, lint, test, seed)
├── .env.example                     # Root env template (no secrets committed)
├── apps/
│   ├── backend/                     # @younora/backend (Express 5 + MongoDB)
│   │   ├── .env.example             # Backend env variable template
│   │   └── src/
│   │       ├── app.js               # Express middleware, static /uploads, all route mounts
│   │       ├── server.js            # HTTP + Socket.IO server, DB connect, JobRunner, graceful shutdown
│   │       ├── config/              # env.js, db.js, cloudinary.js, vaisBucket.js, swagger.js
│   │       ├── core/                # AppError, HTTP response helpers, auth/RBAC/upload middleware,
│   │       │                        #   eventBus, socketServer, mailer, jobs/JobRunner, db/transaction
│   │       ├── jobs/                # Job handler registry (index.js) & expireUnpaidOrders.job.js
│   │       ├── routes/              # docs.routes.js (/api-docs), health.routes.js (/health)
│   │       └── modules/             # Domain modules (routes, controllers, services, models, validation)
│   │           ├── audit/           ├── auth/           ├── cart/          ├── catalog/
│   │           ├── checkout/        ├── cms/            ├── dashboard/     ├── inventory/
│   │           ├── manualReturns/   ├── notifications/  ├── orders/        ├── payments/
│   │           ├── pricing/         ├── reports/        ├── reselling/     ├── reviews/
│   │           ├── settings/        ├── shipping/       ├── users/         └── wishlist/
│   ├── storefront/                  # @younora/storefront (Customer & Reseller SPA)
│   │   └── src/
│   │       ├── App.jsx              # Routes & Providers (QueryClient, Toast, CustomerAuth, Cart)
│   │       ├── layouts/             # StorefrontLayout.jsx, AuthLayout.jsx
│   │       ├── context/             # CustomerAuthContext.jsx, CartContext.jsx
│   │       ├── services/            # api.js, storefront.service.js, analytics.service.js
│   │       ├── components/          # auth/, batch/, catalog/, checkout/, common/, layout/
│   │       └── pages/               # Home, Listing, Detail, Cart, Checkout, account/*, reseller/*, auth/*
│   └── crm/                         # @younora/crm (Admin & Operations SPA)
│       └── src/
│           ├── App.jsx              # RBAC-protected routes & Providers (QueryClient, Toast, Auth)
│           ├── layouts/             # AppLayout.jsx
│           ├── context/             # AuthContext.jsx (admin JWT + permission helpers)
│           ├── components/          # auth/ (PermissionGuard), catalog/, inventory/, layout/, notifications/
│           ├── services/            # api.js + 18 domain service modules (order, product, reselling, etc.)
│           └── pages/               # Dashboard, catalog/, inventory/, orders/, customers/, resellers/,
│                                    #   shipping/, returns/, reviews/, marketing/, settings/, reports/, audit/
├── packages/
│   ├── shared-constants/            # @younora/shared-constants (CJS & ESM enums, roles, permissions, statuses)
│   └── shared-ui/                   # @younora/shared-ui (Tailwind preset, tokens, createApiClient, money/IST utils, UI kit)
└── docs/                            # openapi.json, ENV_VARS.md, PLAN.md, handover & reseller audit docs
```

---

## 3. Backend API Endpoint Reference

All module endpoints are prefixed with `/api/v1` (configured via `API_PREFIX`) unless noted otherwise.

### 3.1 Docs, Health, Auth & Users

| Module | Method | Endpoint | Purpose | Auth / Role |
|---|---|---|---|---|
| `docs` | `GET` | `/api-docs`, `/docs`, `/api-docs.json`, `/api-docs/openapi.json` | Swagger UI & OpenAPI JSON spec | Public |
| `health` | `GET`, `HEAD` | `/`, `/health`, `/health/ready`, `/api/v1/`, `/api/v1/health`, `/api/v1/health/ready` | Liveness & DB readiness probes | Public |
| `auth` | `POST` | `/api/v1/auth/admin/login`, `/admin/logout`, `/admin/refresh` | Admin auth & cookie refresh (`authLimiter`) | Public / Refresh Cookie |
| `auth` | `POST` | `/api/v1/auth/customer/register`, `/login`, `/logout`, `/refresh` | Customer auth & cookie refresh (`authLimiter`) | Public / Refresh Cookie |
| `auth` | `POST` | `/api/v1/auth/customer/forgot-password`, `/reset-password`, `/verify-email`, `/resend-verification` | Password reset & email verification | Public |
| `users` | `GET`, `PATCH`, `POST` | `/api/v1/admin/me`, `/admin/me` (PATCH), `/admin/me/change-password` | Admin profile & password | `ADMIN` |
| `users` | `POST`, `GET`, `PATCH` | `/api/v1/admin/staff`, `/admin/staff/:id`, `/admin/staff/:id/deactivate`, `/reactivate` | Staff CRUD & status | `ADMIN` (`SUPER_ADMIN`) |
| `users` | `GET`, `PATCH`, `POST` | `/api/v1/me`, `/me` (PATCH), `/me/change-password` | Customer profile & password | `CUSTOMER` |
| `users` | `GET`, `POST`, `PATCH`, `DELETE` | `/api/v1/addresses`, `/addresses/:id`, `/addresses/:id/default` | Customer address book CRUD | `CUSTOMER` |
| `users` | `GET`, `POST`, `PATCH` | `/api/v1/admin/customers`, `/admin/customers/:id`, `/:id/block`, `/:id/cod-restriction`, `/:id/notes` | Admin customer management | `ADMIN` (`CUSTOMERS_READ` / `CUSTOMERS_MANAGE`) |

### 3.2 Catalog, Storefront Browsing, Inventory & Uploads

| Module | Method | Endpoint | Purpose | Auth / Role |
|---|---|---|---|---|
| `catalog` | `GET`, `POST`, `PATCH`, `DELETE` | `/api/v1/admin/audiences`, `/categories`, `/subcategories`, `/attributes`, `/size-charts` (+ `/:id`, `/reorder`) | Taxonomy, attributes & size charts (28 routes) | `ADMIN` (`CATEGORIES_MANAGE`) |
| `catalog` | `POST`, `DELETE` | `/api/v1/admin/uploads`, `/admin/uploads/{*publicId}` | Media upload & deletion | `ADMIN` (`CATEGORIES_MANAGE` or `PRODUCTS_WRITE`) |
| `catalog` | `GET`, `POST`, `PATCH`, `DELETE` | `/api/v1/admin/products` (`GET`/`POST`), `/export`, `/import/template`, `/import`, `/:id` (`GET`/`PATCH`/`DELETE`), `/:id/status`, `/:id/resell`, `/:id/duplicate` | Product & variant CRUD, bulk import/export | `ADMIN` (`PRODUCTS_READ` / `PRODUCTS_WRITE`) |
| `catalog` | `GET` | `/api/v1/store/products`, `/products/:slug`, `/products/:slug/similar`, `/filters`, `/search`, `/search/suggest`, `/menu`, `/size-charts/:id` | Storefront catalog, filters, search & menu | Public (`etagMiddleware`) |
| `inventory` | `GET`, `POST`, `PATCH` | `/api/v1/admin/batches` (`GET`/`POST`), `/search`, `/import/template`, `/import`, `/:id`, `/:id/receive`, `/:id/status` | FIFO batch creation & receiving | `ADMIN` (`INVENTORY_READ`/`WRITE`/`MANAGE`/`BATCHES_SEARCH`) |
| `inventory` | `POST`, `GET` | `/api/v1/admin/inventory/adjust`, `/inventory/movements`, `/inventory/low-stock`, `/reports/batch-wise` | Stock adjustments, ledger & low stock | `ADMIN` (`INVENTORY_READ`/`WRITE`/`MANAGE`) |
| `inventory` | `GET` | `/api/v1/store/batch/:batchNo` | Public batch lineage lookup (`30 req/min`) | Public |

### 3.3 Cart, Wishlist, Checkout, Payments, Orders & Shipping

| Module | Method | Endpoint | Purpose | Auth / Role |
|---|---|---|---|---|
| `cart` | `GET`, `POST`, `PATCH`, `DELETE` | `/api/v1/cart`, `/cart/items`, `/cart/items/:variantId`, `/cart/coupon`, `/cart/merge` | Customer cart & coupon ops *(guest disabled)* | `CUSTOMER` |
| `cart` | `GET` | `/api/v1/admin/cart` | Inspect customer carts | `ADMIN` (`ORDERS_READ`/`CUSTOMERS_READ`/`COUPONS_MANAGE`) |
| `wishlist` | `GET`, `POST`, `DELETE` | `/api/v1/wishlist`, `/wishlist/check/:productId`, `/wishlist/merge`, `/wishlist/:productId` | Customer wishlist ops *(guest disabled)* | `CUSTOMER` |
| `wishlist` | `GET` | `/api/v1/admin/wishlist` | Inspect customer wishlists | `ADMIN` (`ORDERS_READ`/`CUSTOMERS_READ`/`COUPONS_MANAGE`) |
| `checkout` | `POST` | `/api/v1/checkout/preview`, `/api/v1/checkout/place` | Checkout preview & order placement *(guest disabled)* | `CUSTOMER` |
| `payments` | `POST` | `/api/v1/payments/razorpay/initialize/:orderNo`, `/razorpay/verify` | Razorpay order init & verification | `CUSTOMER` |
| `payments` | `POST` | `/api/v1/payments/razorpay/webhook` | Razorpay async webhook (`payment.captured`/`failed`) | Public (HMAC signature) |
| `orders` | `GET`, `POST` | `/api/v1/orders`, `/orders/:orderNo`, `/orders/:orderNo/cancel`, `/orders/:orderNo/invoices/:type`, `/orders/:orderNo/track` | Customer orders, cancel, invoice PDF & tracking | `CUSTOMER` |
| `orders` | `GET`, `POST`, `PATCH` | `/api/v1/admin/orders` (`GET`), `/:orderNo`, `/:orderNo/status`, `/:orderNo/shipping`, `/:orderNo/packing-proof`, `/:orderNo/payments`, `/manual`, `/:orderNo/invoices/:type` (+ 3 aliases), `/:orderNo/shipment/manual-awb`, `/:orderNo/shipment/retry` | Admin order lifecycle, manual orders, offline payments & PDFs | `ADMIN` (`ORDERS_READ` / `ORDERS_WRITE` / `SHIPPING_MANAGE`) |
| `shipping` | `GET`, `POST` | `/api/v1/admin/shipments` (`GET`), `/diagnostics/bigship`, `/retry/:orderNo`, `/:id`, `/:id/label`, `/:id/manifest`, `/:id/pickup`, `/:id/cancel`, `/:id/force-sync` | Bigship shipment ops & documents | `ADMIN` (`SHIPPING_MANAGE`) |
| `shipping` | `GET`, `POST`, `PUT`, `DELETE` | `/api/v1/admin/shipping-prices` (+ `/:id`) | Pincode shipping rate rules CRUD | `ADMIN` (`SHIPPING_MANAGE`) |
| `shipping` | `GET` | `/api/v1/shipping-prices/:pincode` | Public pincode shipping rate lookup | Public |
| `shipping` | `POST` | `/api/v1/webhooks/bigship` | Bigship tracking webhook (`webhookLimiter`) | Public (`BIGSHIP_WEBHOOK_SECRET`) |

### 3.4 Reselling, Returns, Coupons, CMS, Reviews, Settings, Reports & Notifications

| Module | Method | Endpoint | Purpose | Auth / Role |
|---|---|---|---|---|
| `reselling` | `GET` | `/api/v1/reseller/settings` (also `/resellers/settings`), `/api/v1/store/share/:token` | Public reselling config & legacy share lookup | Public |
| `reselling` | `GET`, `POST`, `PATCH` | `/api/v1/reseller/*` (also `/resellers/*`): `/activate`, `/apply`, `/me` (`GET`/`PATCH`), `/shares` (`POST`/`GET`), `/shares/:id`, `/wallet`, `/payouts` (`POST`/`GET`), `/orders` | Reseller onboarding, profile, legacy shares, wallet, payouts & orders | `CUSTOMER` |
| `reselling` | `GET`, `POST`, `PATCH` | `/api/v1/admin/resellers` (`GET`, `/:id`, `/:id/{approve,reject,suspend,reactivate,kyc}`, `/:id/wallet/adjust`) | Admin reseller & KYC/wallet management | `ADMIN` (`RESELLERS_MANAGE`; sensitive fields need `RESELLERS_VIEW_SENSITIVE`) |
| `reselling` | `GET`, `POST`, `PATCH` | `/api/v1/admin/payouts` (`GET`, `/export`, `/:id/{approve,mark-paid,reject}` `POST`/`PATCH`) | Payout approval, UTR settlement & CSV export | `ADMIN` (`PAYOUTS_MANAGE`) |
| `reselling` | `GET` | `/api/v1/admin/reselling/orders`, `/admin/reselling/invoices` | Admin reselling orders & invoices | `ADMIN` (`RESELLERS_MANAGE` / `RESELLING_INVOICES_READ`) |
| `manualReturns` | `POST`, `GET` | `/api/v1/admin/manual-returns`, `/admin/manual-returns/:id` | Manual returns, refunds & restocking | `ADMIN` (`MANUAL_RETURNS_MANAGE`) |
| `pricing` | `POST`, `GET`, `PATCH`, `DELETE` | `/api/v1/admin/coupons` (+ `/:id`) | Coupon CRUD | `ADMIN` (`COUPONS_MANAGE`) |
| `reviews` | `GET`, `POST`, `PATCH`, `DELETE` | `/api/v1/store/products/:slug/reviews`, `/api/v1/reviews/*` (`product/:slug`, `/`, `/me`, `/:id`, `/:id/helpful`, `/:id/report`) | Storefront & customer reviews | Public / `CUSTOMER` |
| `reviews` | `GET`, `POST`, `PATCH`, `DELETE` | `/api/v1/admin/reviews` (`GET`, `/:id/status`, `/:id/reply`, `/:id`, `/bulk-status`) | Review moderation | `ADMIN` (`REVIEWS_MANAGE`) |
| `cms` | `GET`, `POST` | `/api/v1/store/home`, `/banners`, `/pages/:slug`, `/pincode/:pin`, `/enquiry` | Storefront CMS, pincode check & enquiry | Public |
| `cms` | `GET`, `POST`, `PATCH`, `DELETE` | `/api/v1/admin/banners/*`, `/pages/*`, `/home-sections/*`, `/enquiries/*` (20 routes) | CMS & enquiry management | `ADMIN` (`CMS_MANAGE`) |
| `settings` | `GET`, `PATCH` | `/api/v1/store/settings` (+ `/config`), `/api/v1/admin/settings` (`GET`), `/admin/settings/:section` | Public & admin settings | Public / `ADMIN` (`SETTINGS_MANAGE` or `PAYMENTS_SETTINGS`) |
| `dashboard` | `GET` | `/api/v1/admin/dashboard/summary` | Dashboard KPIs | `ADMIN` (`REPORTS_READ`) |
| `reports` | `GET` | `/api/v1/admin/reports/{sales,gst-invoices,batch-wise,manual-returns,reselling,reseller-margins,reseller-liability,customers}` | Business & GST reports | `ADMIN` (`REPORTS_READ`) |
| `audit` | `GET` | `/api/v1/admin/audit-logs`, `/api/v1/admin/audit` | Staff audit logs | `ADMIN` (`AUDIT_READ`) |
| `notifications` | `GET`, `PATCH`, `DELETE` | `/api/v1/notifications` (`GET`, `/unread-count`, `/read-all`, `/:id/read`, `/:id`) | In-app notifications (+ `/dev-emit`, `/dev-preview` in non-prod) | `ADMIN` or `CUSTOMER` |

*Total: **255 unique route definitions** (**253 in production** excluding dev-only notification emitter; **272 mounted endpoints** counting dual-mounted `/reseller` + `/resellers` and `/health`).*

---

## 4. Storefront Overview

- **State & Caching:** `CustomerAuthContext` (`ynr_cust_at`, `ynr_cust_profile`) and `CartContext` (server-backed cart/wishlist sync + `cartPricing` from `/cart`). `storefront.service.js` caches CMS/menu/banners in memory & `sessionStorage` with `BroadcastChannel` invalidation.
- **Core Pages (`apps/storefront/src/pages/`):**
  - **Discovery:** `HomePage`, `ProductListingPage` (filters, sort, pagination), `ProductDetailPage` (color/size variants, size chart modal, similar products, reviews), `BatchLookupPage` (public batch lineage lookup), `ContactPage`, `StaticCmsPage`, `ReturnPolicyPage`.
  - **Auth:** `LoginPage`, `RegisterPage`, `ForgotPasswordPage`, `ResetPasswordPage`, `VerifyEmailPage` (under `AuthLayout`).
  - **Shopping & Checkout:** `CartPage` (server-backed `cartPricing` with GST & shipping, coupon apply, navy-gold checkout CTA), `CheckoutPage` (addresses, Razorpay `ONLINE` / `COD` + COD advance, GST summary, `ResellingSheet` modal), `OrderSuccessPage`, `OrderFailedPage`.
  - **Customer Account (`/account/*`):** `AccountProfilePage`, `SavedAddressesPage`, `CustomerOrdersPage`, `CustomerOrderDetailPage`, `WishlistPage`, `CustomerNotificationsPage`.
  - **Reseller Portal (`/reseller/*`):** `ResellerDashboardPage`, `ResellerOrdersPage`, `ResellerWalletPage`, `ResellerOnboardingPage`.

---

## 5. CRM / Admin Overview

- **Auth & RBAC:** `AuthContext` (`ynr_admin_at` + proactive `/auth/admin/refresh`), `ProtectedRoute`, and `PermissionGuard` (checked against `@younora/shared-constants` `PERMISSIONS`; `SUPER_ADMIN` bypasses).
- **Modules (`apps/crm/src/pages/`):**
  - `Dashboard.jsx` — KPI summary (`/admin/dashboard/summary`).
  - **Catalog (`catalog/`):** `ProductListPage`, `ProductFormPage` (variants, media, `hsnCode`, `gstPercent`, `resellingEnabled`, `maxResellerMarginPercent`), `ProductDetailPage`, `TaxonomyPage` (audiences, categories, subcategories, attributes, size charts), `BulkImportModal`.
  - **Inventory (`inventory/`):** `BatchListPage`, `BatchDetailPage`, `ReceiveStockPage`, `StockAdjustmentsPage`, `MovementLedgerPage`, `LowStockPage`, `GlobalBatchSearchModal`.
  - **Orders & Fulfilment (`orders/`, `shipping/`, `returns/`):** `OrderListPage`, `OrderDetailPage` (status progression, manual payments, `INTERNAL`/`TAX`/`RESELLING` PDFs, reseller margin card), `ManualOrderPage`, `ShipmentListPage` (Bigship labels/manifests/cancel/sync), `PincodeShippingPage`, `ReturnListPage`, `ReturnDetailPage`.
  - **Customers & Resellers (`customers/`, `resellers/`):** `CustomerListPage`, `CustomerDetailPage`, `ResellersHubPage` (accounts, orders, payouts w/ CSV export, invoices, settings tabs), `ResellerDetailPage` (approve/reject/suspend/KYC/wallet adjust).
  - **Marketing, Reviews, Settings & Audit:** `CouponListPage`, `HomePageCms` (banners + home sections), `StaticPagesPage`, `EnquiryListPage`, `ReviewListPage`, `SettingsPage`, `ReportsPage`, `AuditLogPage`, `StaffManagement`.

---

## 6. Important Working Flows

1. **Customer Registration & Login:** `RegisterPage`/`LoginPage` -> `POST /auth/customer/register` or `/login` -> sets `ynr_cust_at` + `ynr_cust_rt` cookie -> `CustomerAuthContext` loads `GET /me` and `CartContext` syncs `GET /cart` + `GET /wishlist`.
2. **Product Creation & Publication:** CRM `ProductFormPage` uploads media (`POST /admin/uploads`) and creates/updates product + variants (`POST /admin/products`) -> Storefront reads active products via `GET /store/products` & `/store/products/:slug`.
3. **Variant, Color, Size & Stock Management:** `Variant` tracks `sellingPrice`, `mrp`, `costPrice`, `stock`, `reservedStock`. CRM receives stock into `Batch` (`POST /admin/batches` / `/:id/receive`) -> `fifoService` allocates oldest active batches on order placement and writes `StockMovement` ledger entries.
4. **Add to Cart & Checkout:** `ProductDetailPage` -> `POST /cart/items` (`CartService.getCartDetails` runs `calculatePriceBreakup`) -> `CartPage` displays server `cartPricing` -> `CheckoutPage` calls `POST /checkout/preview` on address/payment/coupon/reseller changes, then `POST /checkout/place`.
5. **Online Payment & Verification:** `placeOrder` creates `Order` (`PENDING_PAYMENT`) + Razorpay order (`razorpayService.createOrder`) -> Storefront opens Razorpay modal -> `POST /payments/razorpay/verify` (or `POST /payments/razorpay/webhook` `payment.captured`) verifies HMAC, marks `CONFIRMED`, commits FIFO stock, generates invoices, and enqueues `CREATE_FORWARD_SHIPMENT`.
6. **COD Order Placement:** `placeOrder` validates COD rules (`codEnabled`, pincode, min/max order). If `codAdvanceRequired` (20/50/80%), behaves like online payment for `payableNow`; if 0% advance, creates `CONFIRMED` (`COD_PENDING`), commits FIFO stock, and generates invoices immediately.
7. **Order Processing & Bigship Shipment:** `JobRunner` picks up `CREATE_FORWARD_SHIPMENT` -> `createForwardShipmentHandler` calls `BigshipProvider.createShipment` (`api/outbound/create-order`) -> saves `Shipment` + `awb`. CRM progresses `CONFIRMED` -> `PACKED` -> `READY_TO_SHIP` -> `SHIPPED`.
8. **Shipment Tracking & Delivery:** `POST /webhooks/bigship` (`handleBigshipWebhook`) or CRM `forceSyncTracking` calls `applyShipmentStatusToOrder` -> updates `Shipment` & `Order.status` -> on `DELIVERED`, records COD collection and triggers `resellerService.recordOrderDeliveryEarnings`.
9. **GST Invoice Generation (No E-Way Bill):** `invoiceService.generateInvoicesForOrder` creates `INTERNAL` (and `RESELLING` if reseller order) `Invoice` records using `pricing.engine.js` GST splits (CGST+SGST intra-state, IGST inter-state). PDFs are streamed on demand via PDFKit (`invoicePdf.js`). **E-Way Bill is not implemented.**
10. **Return, Cancellation & Refund:** Customer/Admin cancellation (`_handleOrderCancellation`) restocks/releases FIFO stock, refunds Razorpay if paid, and reverses pending reseller earnings. Admin returns (`POST /admin/manual-returns`) prorate refunds (`returnProration.js`), restock/write off FIFO stock, and call `resellerService.reverseMargin`.
11. **Reseller Registration & KYC:** `POST /reseller/activate` (instant `APPROVED`, used by `ResellingSheet.jsx`) or `POST /reseller/apply` (`PENDING`). KYC (`kyc.status = 'VERIFIED'`) is currently updated only by CRM admins (`PATCH /admin/resellers/:id/kyc`).
12. **Reseller Sharing & Attribution:** Backend `ResellerShare` (`/reseller/shares`, `/store/share/:token`) exists, but Storefront UI uses checkout-time `ResellingSheet.jsx` instead of share links.
13. **Reseller Margin, Wallet & Payout:** `calculatePriceBreakup` sets `margin = finalPrice - orderTotal` and allocates `marginPerUnit`/`resalePrice`. `ONLINE` orders use `marginStatus = 'OFFLINE'` (no wallet credit); `COD` orders credit `WalletTransaction` (`PENDING`) on `DELIVERED` -> `RELEASE_RESELLING_HOLDS` marks `AVAILABLE` after `holdDays` -> reseller requests `POST /reseller/payouts` -> CRM approves & marks `PAID` with UTR.
14. **Admin Order & Reseller Management:** CRM `OrderDetailPage` manages status, offline payments, shipments, and invoices; `ResellersHubPage` + `ResellerDetailPage` manage reseller accounts, KYC, wallet adjustments, and payouts.

---

## 7. Database Overview (36 Models)

- **Users & Auth:** `customers` (`Customer` — profile + reseller fields), `admin_users` (`AdminUser`), `addresses` (`Address`), `refresh_tokens` (`RefreshToken`).
- **Catalog:** `products` (`Product`), `variants` (`Variant`), `categories`, `subcategories`, `audiences`, `attributes`, `sizecharts`.
- **Inventory:** `batches` (`Batch` — FIFO stock batches), `stock_movements` (`StockMovement`), `counters` (`Counter`).
- **Cart & Commerce:** `carts` (`Cart`), `wishlists` (`Wishlist`), `coupons` (`Coupon`), `coupon_usages` (`CouponUsage`), `reseller_shares` (`ResellerShare`).
- **Orders, Payments & Invoices:** `orders` (`Order` — embeds `items[]` with `batchNo`, `baseSellingPrice`, `marginPerUnit`, `resalePrice`, `taxableValue`, `gstAmount`, plus `pricing` & `reselling`), `payments` (`Payment`), `invoices` (`Invoice`), `manual_returns` (`ManualReturn`).
- **Shipping:** `shipments` (`Shipment`), `shipping_prices` (`ShippingPrice`).
- **Reseller Wallet:** `wallettransactions` (`WalletTransaction` -> `Customer`, `Order`, `PayoutRequest`), `payoutrequests` (`PayoutRequest` -> `Customer`, `AdminUser`).
- **CMS, Engagement & System:** `banners`, `cms_pages`, `home_sections`, `enquiries`, `reviews`, `notifications`, `audit_logs`, `settings` (`Settings` singleton), `jobs` (`Job` queue).

---

## 8. Integrations and Background Jobs

- **Integrations:**
  - **Bigship (`modules/shipping/providers/bigship/`):** REST client for rate check, order creation, tracking, label/manifest download, cancellation, and webhooks. *(Note: `schedulePickup` is a local stub.)*
  - **Razorpay (`modules/payments/razorpay.service.js`):** Order creation, HMAC payment/webhook verification, refunds (auto-mocked in `test` mode).
  - **Email/SMTP (`core/mail/mailer.js`):** Nodemailer SMTP transport (Gmail-aware; `jsonTransport` in `test`).
  - **File Storage (`modules/catalog/upload.service.js`):** Multer memory upload -> **VaisBucket** (primary) -> **Cloudinary** (secondary) -> **local `public/uploads`** (fallback).
- **Background Jobs (`JobRunner` polling MongoDB `jobs` every `3000ms`):**
  - `CREATE_FORWARD_SHIPMENT` — Creates forward shipment in Bigship.
  - `RELEASE_RESELLING_HOLDS` — Promotes expired `PENDING` `WalletTransaction` earnings to `AVAILABLE` (or `REVERSED` if cancelled/RTO).
  - `EXPIRE_UNPAID_ORDERS` — Cancels `PENDING_PAYMENT` orders past expiry window and releases FIFO stock.
- **Real-Time & Event Bus:** In-process `SafeEventBus` + Socket.IO (`socketServer.js`) for live notifications. *(No Redis, BullMQ, AWS S3, or `node-cron` is used.)*

---

## 9. Setup and Deployment Reference

### Commands (Run from Repo Root)
- **Install:** `npm install`
- **Dev:** `npm run dev:backend`, `npm run dev:crm`, `npm run dev:storefront`
- **Seed:** `npm run seed:admin`, `npm run seed:demo`
- **Lint & Test:** `npm run lint`, `npm test` (or `npm run test:backend`, `npm run test:crm`, `npm run test:storefront`)
- **Build Frontends:** `npm run build:crm`, `npm run build:storefront`
- **Start Backend (Prod):** `npm start --workspace=@younora/backend` (`node src/server.js`)

### Required Environment Variables (Names Only)
- **Core & DB:** `NODE_ENV`, `PORT`, `API_PREFIX`, `CORS_ORIGIN`, `STOREFRONT_URL`, `LOG_LEVEL`, `MONGODB_URI` (Replica Set required for transactions; standalone auto-fallback exists), `RATE_LIMIT_WINDOW_MS`, `RATE_LIMIT_MAX`
- **Auth & Seed:** `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `JWT_ACCESS_EXPIRY`, `JWT_REFRESH_EXPIRY`, `BCRYPT_SALT_ROUNDS`, `MAX_LOGIN_ATTEMPTS`, `LOCKOUT_TIME_MS`, `SUPER_ADMIN_NAME`, `SUPER_ADMIN_EMAIL`, `SUPER_ADMIN_PASSWORD`
- **Media:** `VAIS_BUCKET_API_KEY`, `VAIS_BUCKET_BASE_URL`, `VAIS_PRODUCTS_FOLDER_ID`, `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`, `UPLOAD_MAX_FILE_SIZE_BYTES`
- **Payments & Shipping:** `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`, `BIGSHIP_API_URL`, `BIGSHIP_BASE_URL`, `BIGSHIP_USER_NAME`, `BIGSHIP_USERNAME`, `BIGSHIP_PASSWORD`, `BIGSHIP_ACCESS_KEY`, `BIGSHIP_WEBHOOK_SECRET`
- **Email:** `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `EMAIL_FROM`

### Deployment Notes
- Production `env.js` rejects default placeholder secrets for JWT, Super Admin, Cloudinary, Razorpay, and Bigship webhooks.
- Backend serves `/uploads` locally if VaisBucket/Cloudinary are not configured (use persistent volume or external object storage in production).
- Both `apps/storefront` and `apps/crm` build to static Vite bundles (`dist/`).

---

## 10. Known Issues and Incomplete Features

### Fully Implemented
- Core Catalog, FIFO Batch Inventory, Cart/Wishlist (authenticated), Checkout (`ONLINE` + `COD`), Razorpay Verification/Webhooks, GST Calculation & PDF Invoices (`INTERNAL`, `TAX`, `RESELLING`, `PACKING-SLIP`), CRM RBAC & Reports, Reseller Wallet Ledger & Payout Settlement.

### Partially Implemented / Buggy
- **Bigship COD Amount (`bigship.provider.js`, `mapper.js`):** `createShipment` ignores `_codAmount`; `mapper.js` sends wholesale `grandTotal` instead of `codCollectAmount`/`finalPrice` on reseller & COD-advance shipments.
- **Premature Shipment Job (`checkout.service.js`):** Enqueues `CREATE_FORWARD_SHIPMENT` on `placeOrder` even for unpaid `PENDING_PAYMENT` online orders.
- **COD Delivery Sync (`shipping.service.js`):** `COD_COLLECTED` webhook does not update `order.paidAmount` / `dueAmount`.
- **Manual Return Proration (`returnProration.js`, `manualReturn.service.js`):** Caps refunds at `grandTotal` instead of `paidAmount`, marks entire line `RETURNED` on partial-qty returns, and does not update `paidAmount`/`dueAmount` or void invoices.
- **Payout Concurrency & DB Transactions (`reseller.service.js`, `checkout.service.js`):** `_payoutLockAt` is stripped by Mongoose `strict: true` (absent from `customer.model.js`), and checkout/payout/return flows do not use Mongoose transactions.
- **Storefront/Notification Mismatches:** `ResellerWalletPage.jsx` checks `status === 'PROCESSED'` instead of `'PAID'`; `templates.js` `RESELLER_APPROVED` links to `/reseller/dashboard` (actual route `/reseller`) and lacks `RESELLER_EARNING_AVAILABLE` / `PAYOUT_REJECTED` templates; `handleWebhook` does not clear `Cart`.
- **Rate Limiter Path (`app.js:262`):** `checkoutLimiter` is mounted on `/api/v1/checkout/order` instead of `/preview` or `/place`.
- **Reselling Gaps:** `Product.maxResellerMarginPercent` is ignored by `pricing.engine.js`; `ResellerShare` Storefront UI is absent; `BigshipProvider.schedulePickup` is a stub.

### Not Implemented
- **Guest Cart / Guest Wishlist / Guest Checkout** (explicitly commented out/disabled in routes).
- **Customer-Facing KYC Submission** (only Admin CRM KYC update exists).
- **WhatsApp / Social Catalog Sharing UI** on Storefront `ProductDetailPage`.
- **E-Way Bill Generation** (no code or references found).
- **Redis / BullMQ / AWS S3 / `node-cron`** (uses MongoDB `JobRunner` and VaisBucket/Cloudinary/local disk).

### Needs Verification
- End-to-end **live Bigship sandbox/production** `create-order` -> `place-order` -> `webhook` round-trip with real credentials (`Needs verification` in live environment; only code paths & unit tests were inspected).
- **CA/Tax compliance** for `RESELLING` invoice `FINAL_PRICE` GST vs `Order.pricing.gstTotal` wholesale GST (`Needs verification`).
