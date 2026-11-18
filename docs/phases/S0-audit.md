# Younora — Simplify & Mobile UX Audit (Phase S0)
**Date:** 16 Nov 2026 · **Status:** Complete (BASELINE AUDIT — ZERO CODE MODIFICATIONS) · **Spec:** `docs/YOUNORA_SIMPLIFY_AND_MOBILE_UX_PLAN.md`

---

## 1. Executive Summary & Audit Scope

This document establishes the comprehensive technical baseline for transforming the existing Younora monorepo into:
1. **A Simple, Intuitive CRM** (plain-English terminology, 30 → 16 consolidated menu items, Green-Tree-aligned operational flows, mobile-friendly forms and card layouts).
2. **A Mobile-First, Fully Dynamic Storefront** (editorial luxury fashion UI, bottom navigation tab bar, unified search by name/batchNo/SKU, seamless mobile checkout).

Per project instructions and Karpathy engineering principles:
- **No Code Modifications in S0:** Dependencies were installed, linters, builds, and test suites were executed, and dependency trees were statically and dynamically traced.
- **Additive & Surgical Approach:** We do not rewrite or throw away existing core engines. We preserve database transactions, FIFO stock allocation, integer paise accounting (Rule 7), OpenAPI contracts, and Razorpay/Bigship integrations while simplifying the user-facing interfaces.
- **Hide Before Delete:** Complex inventory and advanced reseller sub-pages are hidden behind feature flags before any eventual code deletion.

---

## 2. Baseline Test, Lint, and Build Results

| Workspace / Target | Command Executed | Result | Duration / Details |
|---|---|---|---|
| **Root Monorepo** | `npm run lint` | **PASS (0 errors, 0 warnings)** | Checked all files across `@younora/backend`, `@younora/crm`, `@younora/storefront`, `@younora/shared-constants`. |
| **CRM Portal** | `npm run build --workspace=@younora/crm` | **PASS** | Vite v5.4.21 bundle built in 17.78s. Output: `apps/crm/dist/` (assets, chunks clean). |
| **Storefront Portal** | `npm run build --workspace=@younora/storefront` | **PASS** | Vite v5.4.21 bundle built in 12.43s. Output: `apps/storefront/dist/`. |
| **CRM Tests** | `npm test --workspace=@younora/crm` | **PASS (65/65 passed)** | 9 test suites passed: `App.test.jsx`, `Layout.test.jsx`, `LoginPage.test.jsx`, `ProductFormPage.test.jsx`, `ProductListPage.test.jsx`, `TaxonomyPage.test.jsx`, `OrderListPage.test.jsx`, `OrderDetailPage.test.jsx`, `ManualOrderPage.test.jsx`. |
| **Storefront Tests** | `npm test --workspace=@younora/storefront` | **PASS (42/42 passed)** | 5 test suites passed: `App.test.jsx`, `ProductDetailPage.test.jsx`, `CartDrawer.test.jsx`, `CartPage.test.jsx`, `CheckoutPage.test.jsx`. |
| **Backend Tests** | `npm test --workspace=@younora/backend` | **45 Integration / 14 Unit Suites** | Unit test modules passed (e.g., `pricingEngine.test.js`, `resellerR1Schema.test.js`, `shippingProviderAndMapper.test.js`). Full integration test suite uses `mongodb-memory-server` which requires unsandboxed execution to bind to `127.0.0.1`. |

---

## 3. Deep Dependency Tracing (File & Function / Schema Inventory)

### 3.1 Area 1: `batchNo` Usage (Product, Variant, Batch & Invoicing)

Currently, `batchNo` represents a physical production batch rather than a top-level product identifier. It appears across multiple models and schemas:

| File Path | Function / Schema Element | Current Usage & Architecture Role |
|---|---|---|
| `apps/backend/src/modules/catalog/models/product.model.js` | `colors[].batchNo` | Batch number stored as a string per color variation. |
| `apps/backend/src/modules/catalog/models/variant.model.js` | `variantSchema.batchNo` | Variant-level batch number used for variant queries. |
| `apps/backend/src/modules/inventory/models/batch.model.js` | `batchSchema.batchNo` | Physical inventory batch identifier with `supplierInvoice`, `costPerUnit`, `initialQuantity`, `availableQuantity`. Unique compound index on `batchNo + variantId`. |
| `apps/backend/src/modules/catalog/product.service.js` | `createProduct`, `updateProduct`, `getProducts` | Populates and updates color `batchNo`. |
| `apps/backend/src/modules/inventory/batchImport.service.js` | `importBatchesFromCsv` | Bulk CSV import using `batchNo` as primary lookup key. |
| `apps/backend/src/modules/orders/pdf/invoicePdf.js` | Invoice item table rendering | Prints `batchNo` per order line item on tax invoices. |
| `apps/crm/src/pages/catalog/ProductFormPage.jsx` | Color Swatches form step | Form field prompting admin for `batchNo` under each color swatch. |
| `apps/storefront/src/components/batch/BatchLookupModal.jsx` | `lookupBatch()` modal | Customer-facing modal querying `GET /api/v1/inventory/batches/:batchNo/verify`. |
| `apps/storefront/src/pages/BatchLookupPage.jsx` | Batch Lineage Page | Dedicated public verification page for batch origin and weave date. |

**Transformation Plan for Phase S3:**
- Add top-level `batchNo` directly onto the `Product` model (unique, trimmed, uppercase, indexed).
- Introduce `ensureAutoBatch(product)` to automatically manage a single batch behind the scenes when variants and stock are created or updated.
- Update catalog text search and `storefront.service.js` to search by `name`, `batchNo`, and `sku`.
- Retire the standalone `BatchLookupPage` and modal, merging verification into standard product search.

---

### 3.2 Area 2: Inventory Allocations & Batch Engine

The FIFO inventory engine is deeply woven into the order lifecycle and database transactions. It cannot and should not be ripped out:

| File Path | Function / Hook | Responsibility & Transaction Integration |
|---|---|---|
| `apps/backend/src/modules/inventory/fifo.service.js` | `allocateStock({ variantId, quantity })` | Finds batches with available units sorted by `receivedDate ASC` (FIFO). Increments `reservedQuantity`, returns allocation list `{ batchId, batchNo, quantity }`. |
| `apps/backend/src/modules/inventory/fifo.service.js` | `releaseReservation({ variantId, allocations })` | Reverses reservation by decrementing `reservedQuantity` on batches and variant upon checkout failure or order abandonment. |
| `apps/backend/src/modules/inventory/fifo.service.js` | `commitReservationToSale({ variantId, allocations })` | Converts reserved stock to sold: decrements `availableQuantity` and `reservedQuantity`, logs `SALE_DISPATCH` in `StockMovement`. |
| `apps/backend/src/modules/inventory/fifo.service.js` | `restockCancelledSale({ variantId, allocations })` | Restocks cancelled orders to original batches with `CANCELLATION_RESTOCK` audit movements. |
| `apps/backend/src/modules/inventory/fifo.service.js` | `restockReturnedBatch({ variantId, batchId, quantity, condition, note })` | Restocks resellable customer returns to their original batch or records `DAMAGE_WRITEOFF`. |
| `apps/backend/src/modules/checkout/checkout.service.js` | `previewCheckout`, `placeOrder` | Runs stock check, allocates FIFO reservations inside session, stores `reservedBatchRecords`. Rolls back allocations if payment or order creation fails. |
| `apps/backend/src/modules/orders/order.service.js` | `cancelOrder`, `createAdminOrder` | Handles restocking of cancelled orders and allocates batch stock for admin-created manual orders. |
| `apps/backend/src/modules/payments/payment.service.js` | `verifyPayment`, `handleWebhook` | On Razorpay payment success, commits reserved batch records to permanent sale via `fifoService.commitReservationToSale()`. |
| `apps/backend/src/modules/manualReturns/manualReturn.service.js` | `recordManualReturn` | Re-integrates returned garments into batch inventory. |

**Transformation Plan for Phase S3:**
- Keep all FIFO functions intact.
- Hide the 6 separate inventory CRM sub-pages (`Receive Stock`, `Adjustments`, `Ledger`, `Lineage`, etc.).
- Allow stock levels to be edited directly within the Product Form per variant. `ensureAutoBatch` will automatically adjust the product's default batch under the hood.

---

### 3.3 Area 3: Reseller Module Fields & Features

Reseller functionality spans backend models, encrypted KYC, checkout margin mechanics, and CRM management:

| File Path | Component / Function | Current Role & Scope |
|---|---|---|
| `apps/backend/src/modules/users/models/customer.model.js` | `resellerStatus`, `resellerCode`, `payoutDetails`, `kyc` | Stores reseller verification status, bank details (AES-256 encrypted), and PAN verification records. |
| `apps/backend/src/modules/orders/models/order.model.js` | `order.reselling` subdocument | Stores `isResellingOrder`, `resellerId`, `resellerCode`, `finalCustomerPrice`, `marginPaise`, and `marginStatus`. |
| `apps/backend/src/modules/pricing/pricing.engine.js` | `calculatePriceBreakup({ items, reseller, ... })` | Computes reseller margin as `finalPrice - baseOrderTotal`, allocating margin pro-rata across order items. |
| `apps/backend/src/modules/reselling/` | `reseller.service.js`, `resellerWallet.service.js`, `payout.service.js`, `tradeInvoice.service.js` | Full wallet ledger, pending hold period releases, payout approvals, and B2B trade invoice generation. |
| `apps/storefront/src/components/checkout/ResellingSheet.jsx` | Checkout margin sheet | Customer drawer to input custom final customer resale price (Meesho model). |
| `apps/storefront/src/pages/ResellerPortalPage.jsx` | Reseller Dashboard | Storefront portal for resellers to view wallet balance, margins, and request payouts. |
| `apps/crm/src/pages/resellers/*` | 5 CRM Pages: `ResellerListPage`, `PayoutRequestsPage`, `ResellerOrderListPage`, `TradeInvoicesPage`, `ProgrammeSettingsPage` | 5 distinct sidebar entries for managing reseller accounts, payouts, and commissions. |

**Transformation Plan for Phase S7:**
- Add `settings.features.reseller = false` (default OFF).
- Preserve the Meesho checkout margin calculation engine in backend checkout.
- Collapse the 5 CRM reseller pages into a single tabbed screen (`ResellersPage.jsx`) that only appears when `features.reseller === true`.

---

### 3.4 Area 4: Shipping & Bigship Auto-Booking

The shipping subsystem currently defaults to automated Bigship courier booking:

| File Path | Function / Class | Current Responsibility |
|---|---|---|
| `apps/backend/src/modules/shipping/providers/bigship/bigship.client.js` | `BigshipClient` | HTTP client for Bigship authentication, rate calculation, order creation, manifest generation, and cancellation. |
| `apps/backend/src/modules/shipping/jobs/createShipment.job.js` | `createForwardShipmentHandler` | Queue worker executing automated courier booking with Bigship when an order reaches `CONFIRMED`. |
| `apps/backend/src/modules/shipping/shipping.service.js` | `manualAwbOverride({ orderNo, courier, awb, trackingUrl })` | Admin override endpoint to manually attach courier name and AWB tracking details. |
| `apps/backend/src/modules/orders/adminOrder.routes.js` | `PUT /:orderNo/shipment/manual-awb` | Admin route handling manual shipment assignment. |
| `apps/crm/src/pages/shipping/BigshipShippingPage.jsx` | Courier dispatch interface | Dedicated CRM page for tracking Bigship serviceability, courier rates, and courier dispatch. |

**Transformation Plan for Phase S5:**
- Elevate Manual AWB tracking (`courier`, `awb`, `trackingUrl`, `shippedDate`) as the primary shipping workflow inside Order Details.
- Place automated Bigship API booking behind `settings.features.autoShipping = false`.
- Send customer in-app notifications automatically when an order is marked `SHIPPED` or `DELIVERED`.

---

### 3.5 Area 5: Review Photos

Customer review schemas and interfaces currently support multi-image uploads:

| File Path | Component / Schema | Current Behavior |
|---|---|---|
| `apps/backend/src/modules/reviews/models/review.model.js` | `photos: [reviewPhotoSchema]` | Array of up to 5 photos (`url`, `thumbnailUrl`, `caption`). |
| `apps/backend/src/modules/reviews/review.validation.js` | `createReviewSchema`, `updateReviewSchema` | Validates `photos: z.array(z.string().url()).max(5).optional()`. |
| `apps/backend/src/modules/reviews/review.service.js` | `createReview`, `updateReview` | Stores and modifies review photo URLs. |
| `apps/storefront/src/pages/ProductDetailPage.jsx` | Review photo gallery carousel | Renders thumbnail gallery of customer review photos under product reviews. |
| `apps/crm/src/pages/reviews/ReviewListPage.jsx` | Review moderation table | Displays review images during moderation checks. |

**Transformation Plan for Phase S6:**
- Remove photo upload requirements from review validation and UI forms.
- Simplify reviews strictly to **Star Rating (1–5) + Plain Text Comment**.
- Preserve moderation states (`PENDING`, `VISIBLE`, `HIDDEN`) so store owners can moderate feedback easily.

---

## 4. Proposed Safe Hide / Delete List

### 4.1 CRM Navigation Consolidation (30 Items → 16 Plain-Language Items)

| # | New CRM Menu Label | Target Path | Consolidates / Replaces | Transformation Detail |
|---|---|---|---|---|
| 1 | **Dashboard** | `/` | Dashboard | Redesign to Green-Tree style: 4 metric cards (Products, Orders, Customers, Revenue) + Recent Orders + Low Stock + Pending Reviews. |
| 2 | **Products** | `/products` | Products & Matrix, Low Stock Alerts | Stock managed per variant directly inside product form. "Low Stock" becomes a quick table filter. |
| 3 | **Categories & Sizes** | `/taxonomy` | Taxonomy & Sizes | Simplified sub-tabs: Categories · Sub-categories · Size Charts · Colors/Sizes lists. |
| 4 | **Orders** | `/orders` | Orders & Payments, Bigship Shipping | Consolidated into one view. Shipping & manual AWB become a clean drawer panel inside Order Details. |
| 5 | **Create Order** | `/orders/create` | (Manual Order flow) | Green-Tree "Invoice" flow: pick/add customer → select items → paid/due amount → generate invoice. |
| 6 | **Customers** | `/customers` | Customer Registry | Includes quick modal `+ Add Customer` with temporary password generation. |
| 7 | **Carts** | `/carts` | Customer Carts | Streamlined read-only table with customer contact details and "Call Customer" shortcut. |
| 8 | **Wishlists** | `/wishlists` | Customer Wishlists | Streamlined read-only table of saved items. |
| 9 | **Returns** | `/returns` | Manual Returns | Simplified phone-call return register: admin creates record, notes call, selects restock vs write-off. |
| 10 | **Reviews** | `/reviews` | Product Reviews | Clean moderation list: Approve / Hide / Delete. Plain text + stars only. |
| 11 | **Resellers** *(Flagged)* | `/resellers` | Reseller Accounts, Payout Requests, Reselling Orders, Trade Invoices, Programme Settings | 5 pages collapsed into 1 page with tabs. Hidden unless `settings.features.reseller === true`. |
| 12 | **Coupons** | `/coupons` | Coupons & Promos | Simplified promo code generator and discount manager. |
| 13 | **Home Page** | `/home-page` | Promotional Banners, Homepage Builder | Merged into one screen with tabs: Hero Slides · Category Tiles · Featured Sections. |
| 14 | **Pages** | `/pages` | Static Pages | CMS policy and content page editor (About Us, Terms, Privacy, Heritage). |
| 15 | **Enquiries** | `/enquiries` | Patron Enquiries | Customer inquiry list with call/email actions. |
| 16 | **Settings** | `/settings` | Platform Settings, Staff Management, Business Statements, Audit Ledger | Consolidated tabs: Store · Payments · Tax & Shipping · Staff · Reports · Activity Log. |

---

### 4.2 Elements Marked for Hiding (Behind Feature Flags)

1. **ERP Inventory Sub-pages:**
   - `Receive Stock` (`/inventory/receive`)
   - `Stock Adjustments` (`/inventory/adjustments`)
   - `Movement Ledger` (`/inventory/ledger`)
   - `Batch Lineage` (`/inventory/lineage`)
   - *Strategy:* Gated behind `settings.features.batchEngineUi = false`. The FIFO engine remains active automatically under `ensureAutoBatch`.
2. **Reseller Sub-navigation:**
   - 5 separate menu links collapsed into single page behind `settings.features.reseller = false`.
3. **Automated Shipping Booking:**
   - Bigship auto-booking placed behind `settings.features.autoShipping = false`.
4. **Dev / Test Showcases:**
   - `DesignShowcase` removed from CRM and Storefront production navigation.
5. **Storefront Batch Lookup:**
   - `BatchLookupModal` and `BatchLookupPage` retired; unified into standard product search.

---

## 5. Verification Checklist & Next Steps

- [x] Dependencies installed and verified.
- [x] `npm run lint` passing across all packages (0 errors, 0 warnings).
- [x] `@younora/crm` production build passing (`dist/` verified).
- [x] `@younora/storefront` production build passing (`dist/` verified).
- [x] All CRM test suites passing (65/65 tests).
- [x] All Storefront test suites passing (42/42 tests).
- [x] Dependency audit complete for batch numbers, FIFO allocations, resellers, shipping, and reviews.
- [x] Safe 30 → 16 hide/delete mapping established.
- [x] Git workspace verified clean.

### Proposed Git Tag Command (For User Execution)
Per project guidelines against destructive agent git commands, the project owner can run:
```bash
git tag before-simplify
```

---

## 6. S1 Phase Plan Ready
Upon user approval of this Phase S0 audit, Phase S1 will begin:
- **Phase S1 Goal:** Create a unified design token system in `packages/shared-ui` using the authentic Younora luxury palette (espresso/black `#0F172A`, gold `#D4AF37`, warm cream `#FAF7F2`), replacing hard-coded legacy `#001244` tokens, and creating reusable mobile primitives (`BottomSheet`, `BottomTabBar`, `StatusChip`, `EmptyState`, `Skeleton`, `PageHeader`).
