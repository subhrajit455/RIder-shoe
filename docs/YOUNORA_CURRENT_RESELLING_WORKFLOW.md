# YOUNORA — Complete Documentation of Existing Reselling Workflow

> **Document Purpose:** Technical and business-level reference of the **currently implemented** reselling system in YOUNORA across Storefront, CRM, Backend, Database, Payments, GST, Invoices, Bigship Shipping, Wallet/Earnings, and Returns.
> **Scope:** Strictly reflects existing source code as of `2026-11-26`. No new features or Meesho-style refactorings are proposed or assumed. Where behavior is partially implemented, unimplemented, or buggy, it is explicitly marked.

---

## Table of Contents

1. [Overview of the Existing Reseller System](#1-overview-of-the-existing-reseller-system)
2. [Existing Architecture](#2-existing-architecture)
3. [User Registration and Reseller Access](#3-user-registration-and-reseller-access)
4. [Complete User-Side Workflow](#4-complete-user-side-workflow)
5. [Complete Admin-Side Workflow](#5-complete-admin-side-workflow)
6. [Product Selection and Pricing](#6-product-selection-and-pricing)
7. [Reseller Margin Calculation](#7-reseller-margin-calculation)
8. [Cart and Checkout Workflow](#8-cart-and-checkout-workflow)
9. [Payment Processing](#9-payment-processing)
10. [Order Processing and Fulfillment](#10-order-processing-and-fulfillment)
11. [Bigship Integration](#11-bigship-integration)
12. [Invoice Generation](#12-invoice-generation)
13. [GST Calculation](#13-gst-calculation)
14. [Wallet and Earnings](#14-wallet-and-earnings)
15. [Withdrawal and Settlement](#15-withdrawal-and-settlement)
16. [Returns, Cancellation and Refunds](#16-returns-cancellation-and-refunds)
17. [Database Structure and Relationships](#17-database-structure-and-relationships)
18. [API Documentation](#18-api-documentation)
19. [Frontend Component Mapping](#19-frontend-component-mapping)
20. [Backend Service Mapping](#20-backend-service-mapping)
21. [Existing Limitations and Missing Functionality](#21-existing-limitations-and-missing-functionality)

---

## 1. Overview of the Existing Reseller System

YOUNORA currently contains **two overlapping reselling paradigms** in its codebase:

1. **Checkout-Time "Meesho-Style" Reselling (Active in Storefront UI & Backend):**
   - A logged-in customer activates as an approved reseller (1-click activation at checkout or via `/reseller/activate`, or submits a formal application via `/reseller/apply`).
   - During **Checkout** (`CheckoutPage.jsx` + `ResellingSheet.jsx`), the reseller toggles **"Reselling the order?"** and enters a single **Customer Collection Price (`finalPrice`)** for the entire cart.
   - The backend (`calculatePriceBreakup` in `pricing.engine.js`) derives `margin = finalPrice - orderTotal` and allocates it proportionally across cart items as `resalePrice` and `marginPerUnit`.
   - **Online / Prepaid (`ONLINE`):** The reseller pays YOUNORA the wholesale `orderTotal` online; `marginStatus` is set to `OFFLINE` (reseller collects `finalPrice` directly from their end-customer outside YOUNORA, so no wallet earning is credited).
   - **Cash on Delivery (`COD`):** The courier collects `codCollectAmount` (`finalPrice - payableNow`) from the end-customer. On `DELIVERED`, YOUNORA credits `marginTotal` to the reseller's `WalletTransaction` ledger (`PENDING` -> `AVAILABLE` after `holdDays`).

2. **Legacy Share-Link Reselling (`ResellerShare` / `shareToken`) (Backend Active, Storefront UI Unwired):**
   - Backend routes (`POST/GET/PATCH /api/v1/reseller/shares`, `GET /api/v1/store/share/:token`) and `ResellerShare` schema still exist, and `CartService` / `CheckoutService` / `pricing.engine.js` still accept `shareToken`.
   - However, `pricing.engine.js` comments mark this as *"Legacy share token & margin details (dormant)"*, and **no Storefront UI** creates share links or reads `?ref=` / `shareToken` from URLs.

### Implementation Status Summary

| Capability | Status | Notes |
|---|---|---|
| 1-Click Reseller Activation (`POST /reseller/activate`) | **Implemented** | Auto-approves (`resellerStatus: 'APPROVED'`) immediately |
| Formal Reseller Application (`POST /reseller/apply`) | **Implemented** | Sets `resellerStatus: 'PENDING'` for CRM admin approval |
| Checkout Reselling Sheet (`finalPrice` & Margin Preview) | **Implemented** | Works for `ONLINE` and `COD` |
| Proportional Line-Item Margin & `resalePrice` Allocation | **Implemented** | `pricing.engine.js` Step 8 |
| Reseller Wallet Ledger & Hold-Days Release Job | **Implemented** | `WalletTransaction` + `releaseHolds.job.js` |
| Payout Request & CRM Payout Settlement | **Implemented** | `PayoutRequest` (`REQUESTED` -> `APPROVED` -> `PAID`/`REJECTED`) |
| Reselling Retail Invoice PDF (`RESELLING` type) | **Implemented** | Uses `resalePrice`, hides wholesale price/margin/batches |
| Customer KYC Submission (`panNumber` / `PENDING`) | **Unimplemented** | Only admin `PATCH /admin/resellers/:id/kyc` exists |
| Storefront Share-Link UI (`?ref=` / `shareToken`) | **Unimplemented** | Backend endpoints exist; Storefront UI does not use them |
| Bigship COD `collectableAmount` for Reseller `finalPrice` | **Buggy / Mismatch** | `mapper.js` sends wholesale `grandTotal`, ignoring `codCollectAmount` |
| Return Proration for COD / Partial Qty Returns | **Buggy / Incomplete** | Uses `grandTotal` instead of `paidAmount`; marks entire line `RETURNED` |

---

## 2. Existing Architecture

### High-Level Data & Money Flow

```
+-------------------------------------------------------------------------+
| STOREFRONT (apps/storefront)                                            |
| - CartPage.jsx: Server-backed cart pricing (incl. GST, no reseller UI)  |
| - CheckoutPage.jsx + ResellingSheet.jsx:                                |
|     Toggles reseller mode -> enters Customer Collection Price (paise)   |
|     Calls POST /checkout/preview -> displays wholesale + margin + GST   |
|     Calls POST /checkout/place   -> creates Order (+ Razorpay if due)   |
| - Reseller Portal (/reseller/*): Dashboard, Orders, Wallet, Onboarding  |
+-------------------------------------------------------------------------+
                                    |
                                    v
+-------------------------------------------------------------------------+
| BACKEND CORE API (apps/backend)                                         |
| - checkout.service.js -> pricing.engine.js (calculatePriceBreakup)      |
| - fifo.service.js     -> reserves/commits Variant & Batch stock         |
| - payment.service.js  -> Razorpay order create / verify / webhook       |
| - order.service.js    -> status transitions, cancellation, delivery     |
| - invoice.service.js  -> creates INTERNAL & RESELLING Invoice docs/PDFs |
| - shipping.service.js -> enqueues Bigship CREATE_FORWARD_SHIPMENT job   |
| - reseller.service.js -> WalletTransaction ledger & PayoutRequest flow  |
| - manualReturn.service.js -> refunds, restocking, reverseMargin()       |
+-------------------------------------------------------------------------+
                                    |
                                    v
+-------------------------------------------------------------------------+
| CRM / ADMIN PORTAL (apps/crm)                                           |
| - /resellers (ResellersHubPage): Accounts, Orders, Payouts, Invoices,   |
|   Settings tabs                                                         |
| - /resellers/:id (ResellerDetailPage): Approve/Reject/Suspend/KYC/Wallet|
| - /orders/:orderNo (OrderDetailPage): Reseller card, 4 Invoice buttons  |
| - /catalog/products/* (ProductFormPage): gstPercent, hsnCode,           |
|   resellingEnabled, maxResellerMarginPercent                            |
+-------------------------------------------------------------------------+
```

### Monetary & Timezone Conventions
- **Integer Paise (Rule 7):** Every price, margin, GST amount, shipping fee, wallet balance, and payout amount is stored and computed in **integer paise** (`1 INR = 100 paise`).
- **Timezone:** Daily order caps (`DAILY_ORDER_CAP`) and operational boundaries evaluate **IST (UTC+05:30)**.

---

## 3. User Registration and Reseller Access

### Step 1: Standard Customer Account
- **Routes:** `POST /api/v1/auth/customer/register`, `POST /api/v1/auth/customer/login` (`apps/backend/src/modules/auth/auth.routes.js`).
- **Model:** `Customer` (`apps/backend/src/modules/users/models/customer.model.js`), collection `customers`.
- New customers start with:
  - `resellerStatus: 'NONE'` (`RESELLER_STATUS.NONE`)
  - `kyc.status: 'NOT_SUBMITTED'`
  - Virtual `isReseller`: `this.resellerStatus === 'APPROVED'`.
- **Storefront Auth Context:** `apps/storefront/src/context/CustomerAuthContext.jsx` exposes `isReseller = customer?.resellerStatus === 'APPROVED' || customer?.isReseller === true`.

### Step 2: Reseller Programme Feature Gate
- Controlled by `Settings.reselling.enabled` (and mirrored to `Settings.features.reseller` in `settings.service.js`).
- Publicly exposed via `GET /api/v1/store/settings` (and `/store/settings/config`).
- `AccountLayout.jsx` and `CheckoutPage.jsx` check `s?.features?.reseller ?? s?.reselling?.enabled` before showing reseller navigation or the `"Reselling the order?"` checkout card.

### Step 3: Two Paths to Become a Reseller

#### Path A — 1-Click Instant Activation (Used by Checkout & Onboarding)
- **Endpoint:** `POST /api/v1/reseller/activate` (requires `TOKEN_AUDIENCE.CUSTOMER`).
- **Service:** `resellerService.activateReseller(customerId, { senderName, businessName })` in `apps/backend/src/modules/reselling/reseller.service.js`.
- **Behavior:**
  - Rejects if `resellerStatus === 'SUSPENDED'`.
  - Sets `resellerStatus = 'APPROVED'` immediately (no admin review required).
  - Generates unique `resellerCode` (e.g., `YNR-XXXXXX`) if missing.
  - Saves `senderName` and `resellerBusinessName`.
  - **Gap:** Does **not** check `settings.reselling.enabled`.

#### Path B — Formal Application (Pending Admin Approval)
- **Endpoint:** `POST /api/v1/reseller/apply` (requires `TOKEN_AUDIENCE.CUSTOMER`).
- **Service:** `resellerService.applyForReseller(customerId, { businessName, payoutDetails })`.
- **Behavior:**
  - Rejects if already `APPROVED` or `SUSPENDED`.
  - Sets `resellerStatus = 'PENDING'`, `resellerBusinessName`, encrypts `payoutDetails` into `Customer.payoutDetails` (via `encryptPayoutDetails`), and generates `resellerCode`.
  - **Gap:** Does **not** check `settings.reselling.enabled`, and does **not** set `kyc.panNumber` or `kyc.status = 'PENDING'`.

---

## 4. Complete User-Side Workflow

1. **Register / Login:** User authenticates via `/login` or `/register`; JWT stored for `TOKEN_AUDIENCE.CUSTOMER`. `CustomerAuthContext` loads `GET /api/v1/me` and sets `isReseller`.
2. **Access Reseller Functionality:**
   - **Via Account Sidebar (`AccountLayout.jsx`):** Shows `"Reseller Hub"` (`/reseller`) if approved, or `"Apply as Reseller"` (`/reseller/activate`) if not.
   - **Via Checkout (`CheckoutPage.jsx`):** Displays the `"Reselling the order?"` card with **"CONFIGURE RESELLING"** button whenever `isResellerProgrammeEnabled` is true.
3. **Select Product & Add to Cart:**
   - User browses `/products` and `/products/:slug` (`ProductDetailPage.jsx`), selects color/size variant, and clicks Add to Cart (`POST /api/v1/cart/items`).
   - **Important:** There is **no** reseller price/margin input on `ProductDetailPage.jsx` or `CartPage.jsx`. `ProductDetailPage.jsx`'s Share button only copies `window.location.href`.
4. **Configure Reseller Selling Price / Margin (at Checkout):**
   - On `CheckoutPage.jsx`, clicking **"CONFIGURE RESELLING"** opens `ResellingSheet.jsx` (`apps/storefront/src/components/checkout/ResellingSheet.jsx`).
   - If the user is not yet `APPROVED`, `ResellingSheet` provides an inline **1-Click Activate Reseller Account** input (`businessName`), calling `POST /reseller/activate` and refreshing profile.
   - Once approved, the reseller toggles **"Sell to my customer"** ON and enters **Customer Collection Price (`finalPriceRupees`)**.
   - `ResellingSheet` validates `currentFinalPaise > orderTotalPaise` locally and calls `onConfirm({ enabled: true, finalPrice: finalPaise })`.
   - `CheckoutPage.jsx` calls `POST /api/v1/checkout/preview` with `reseller: { enabled: true, finalPrice }`. Any backend margin-cap or MRP-ceiling violation is returned as `previewError` (`apiWarning`).
5. **Enter Customer Delivery Details:**
   - Reseller selects or adds their end-customer's delivery address in Step 1 (`Delivery Coordinates & Address`) on `CheckoutPage.jsx`.
   - Changing `stateCode` or `pincode` triggers `fetchCheckoutPreview()` to recalculate shipping & GST.
6. **Select Payment Method:**
   - **Pay Online (`ONLINE`):** Reseller pays wholesale `orderTotal` to YOUNORA via Razorpay.
   - **Cash on Delivery (`COD`):** If `codAdvanceRequired` is true in `Settings`, reseller chooses an advance percentage (`20%`, `50%`, `80%`) paid via Razorpay now, and the courier collects `finalPrice - payableNow` from the end-customer. If `codAdvanceRequired` is false, `payableNow = 0` and courier collects full `finalPrice`.
7. **Place Order & Complete Payment:**
   - `CheckoutPage.jsx` calls `POST /api/v1/checkout/place`.
   - If `payableNow > 0`, `Order` is created in `PENDING_PAYMENT`, Razorpay Checkout modal opens (`POST /payments/razorpay/initialize/:orderNo` -> user pays -> `POST /payments/razorpay/verify`).
   - If pure COD (`payableNow === 0`), `Order` is created directly in `CONFIRMED`.
   - Redirects to `/order-success/:orderNo` (`OrderSuccessPage.jsx`), which shows the `"Reseller Margin Recorded"` banner and a button to download the **Reselling Retail Invoice** (`GET /orders/:orderNo/invoices/reselling`).
8. **Track Order:**
   - Reseller views orders in `/reseller/orders` (`ResellerOrdersPage.jsx` -> `GET /api/v1/reseller/orders`) or `/account/orders/:orderNo` (`CustomerOrderDetailPage.jsx` -> `GET /api/v1/orders/:orderNo` and `GET /api/v1/orders/:orderNo/track`).
9. **Receive Reseller Earnings:**
   - **Prepaid (`ONLINE`):** `marginStatus` is `OFFLINE` — **no** wallet earning is credited (reseller is assumed to collect `finalPrice` offline from their customer).
   - **COD:** When the order reaches `DELIVERED`, `resellerService.recordOrderDeliveryEarnings(order._id)` creates a `WalletTransaction` (`type: 'EARNING'`, `status: 'PENDING'`) for `marginTotal` with `availableOn = deliveredAt + holdDays`.
   - After `holdDays` (default `10`), the `RELEASE_RESELLING_HOLDS` job (`jobs/releaseHolds.job.js`) moves `PENDING` -> `AVAILABLE`.
10. **Check Wallet Balance & Transaction History:**
    - `/reseller/wallet` (`ResellerWalletPage.jsx`) calls `GET /api/v1/reseller/wallet`, displaying `pendingBalance`, `availableBalance`, `withdrawableBalance`, `lifetimeEarnings`, `totalPaidOut`, and the `WalletTransaction` ledger.
11. **Request Withdrawal:**
    - On `/reseller/wallet`, if `kyc.status === 'VERIFIED'` and `payoutDetails` are saved, reseller submits `POST /api/v1/reseller/payouts` with `{ amount, notes }`.
    - **Blocker in Current Implementation:** There is **no** Storefront UI or customer API endpoint to submit KYC (`panNumber` / `kyc.status = 'PENDING'`), nor does `PATCH /reseller/me` expose KYC submission. A reseller's KYC must currently be verified manually by an Admin in CRM before they can request a payout.

---

## 5. Complete Admin-Side Workflow

All reseller administration is consolidated in **`ResellersHubPage.jsx`** (`/resellers`) and **`ResellerDetailPage.jsx`** (`/resellers/:id`), protected by `PERMISSIONS.RESELLERS_MANAGE` / `PERMISSIONS.PAYOUTS_MANAGE` / `PERMISSIONS.RESELLING_INVOICES_READ`.

| Admin Task | CRM Page / Component | Backend Endpoint & Service |
|---|---|---|
| Toggle Programme On/Off | `ResellersHubPage.jsx` | `PATCH /api/v1/admin/settings/reselling` -> `settingsService` |
| Configure Rules (margin %, holdDays, minPayout, invoiceMode, COD, coupons) | `ResellerSettingsPage.jsx` (`/resellers?tab=settings`) | `PATCH /api/v1/admin/settings/reselling` -> `settingsService.updateSection` |
| List & Filter Resellers | `ResellerListPage.jsx` (`/resellers?tab=accounts`) | `GET /api/v1/admin/resellers` -> `resellerService.listResellers` |
| Approve / Reject / Suspend / Reactivate Reseller | `ResellerDetailPage.jsx` (`/resellers/:id`) | `PATCH /api/v1/admin/resellers/:id/{approve,reject,suspend,reactivate}` -> `resellerService` |
| Verify / Reject KYC (`panNumber`, `status`) | `ResellerDetailPage.jsx` | `PATCH /api/v1/admin/resellers/:id/kyc` -> `resellerService.updateResellerKyc` |
| Manual Wallet Credit / Debit Adjustment | `ResellerDetailPage.jsx` | `POST /api/v1/admin/resellers/:id/wallet/adjust` -> `resellerService.adjustWallet` |
| View Reselling Orders & Margin Status | `ResellerOrderListPage.jsx` (`/resellers?tab=orders`) | `GET /api/v1/admin/reselling/orders` -> `resellerService.getAdminResellingOrders` |
| View & Download Reselling Invoices | `ResellerInvoiceListPage.jsx` (`/resellers?tab=invoices`) | `GET /api/v1/admin/reselling/invoices` + `GET /api/v1/admin/orders/:id/invoices/RESELLING` |
| Manage Payout Requests (Approve, Mark Paid w/ UTR, Reject, CSV Export) | `PayoutListPage.jsx` (`/resellers?tab=payouts`) | `GET /api/v1/admin/payouts`, `GET /export`, `POST /:id/{approve,mark-paid,reject}` |
| Product Reselling & Tax Config | `ProductFormPage.jsx` (`/catalog/products/:id/edit`) | `POST/PATCH /api/v1/admin/products` (`resellingEnabled`, `maxResellerMarginPercent`, `gstPercent`, `hsnCode`) |
| Order Management, Status Progression & Invoices | `OrderDetailPage.jsx` (`/orders/:orderNo`) | `adminOrder.routes.js` -> `orderService` & `invoiceService` |
| Shipment & Bigship Retry / Label / Cancel | `OrderListPage.jsx`, `ShipmentListPage.jsx` | `adminShipment.routes.js` -> `shippingService` |
| Record Returns & Reverse Reseller Margin | `ReturnListPage.jsx`, `ReturnDetailPage.jsx` | `POST /api/v1/admin/manual-returns` -> `manualReturnService.createManualReturn` |

---

## 6. Product Selection and Pricing

### Product & Variant Fields
- **`Product`** (`apps/backend/src/modules/catalog/models/product.model.js`):
  - `resellingEnabled` (Boolean, default `true`, indexed)
  - `maxResellerMarginPercent` (Number, `0–100`, default `null`)
  - `gstPercent` (Number, `0–100`, default `0`)
  - `hsnCode` (String, default `''`)
- **`Variant`** (`apps/backend/src/modules/catalog/models/variant.model.js`):
  - `mrp` (Integer paise, `>= 0`)
  - `sellingPrice` (Integer paise, `>= 0`, validated `<= mrp`) — **this is the wholesale base price** for both standard customers and resellers.
  - `costPrice` (Integer paise, `>= 0`, redacted unless `inventory.view-cost` or `SUPER_ADMIN`).
  - `stock`, `reservedStock`.

### Reselling Eligibility Check
- In `pricing.engine.js` Step 1:
  - `isItemResellable = item.resellingEnabled !== false && settings.reselling?.enabled === true`.
- In Step 8 (Meesho-style):
  - If **any** item in the cart has `isItemResellable === false`, `calculatePriceBreakup` throws `400 Bad Request`: `'One or more items in your cart are not eligible for reselling'`.

---

## 7. Reseller Margin Calculation

All price and margin calculations live in **`calculatePriceBreakup`** (`apps/backend/src/modules/pricing/pricing.engine.js`).

### Worked Example (Verified Against `pricing.engine.js` Formulas)

Assume:
- **1 unit** of a garment with `variant.sellingPrice = 100000` (₹1,000), `variant.mrp = 150000` (₹1,500), `product.gstPercent = 12` (12%), `pricesInclusiveOfTax = true`.
- **Shipping:** `shippingFee = 15000` (₹150, below ₹5,000 free-shipping threshold).
- **Coupon:** None (`couponsAllowedOnResellerOrders = false` by default).
- **Reseller enters Customer Collection Price:** `reseller.finalPrice = 135000` (₹1,350).

#### Step-by-Step Calculation in `pricing.engine.js`
1. **Base Goods Total (Wholesale):**
   - `itemsBaseTotal = 100000 * 1 = 100000` (₹1,000.00).
2. **Prepaid Discount (if `ONLINE` and `prepaidDiscount.enabled === true`, e.g., 0% here):**
   - `prepaidDiscount = 0`.
3. **Shipping Fee:**
   - `netGoodsTotal = 100000 < 500000` -> `shippingFee = 15000` (₹150.00).
4. **GST (Computed on Wholesale `netBuyerLineTotal`, NOT on Reseller Margin):**
   - `lineTaxable = Math.round(100000 / 1.12) = 89286` paise (₹892.86).
   - `lineGst = 100000 - 89286 = 10714` paise (₹107.14).
5. **Wholesale Order Total (`orderTotal` / `grandTotal`):**
   - Since `isTaxInclusive = true`:
     `orderTotal = netGoodsTotal - prepaidDiscount + shippingFee + codFee = 100000 - 0 + 15000 + 0 = 115000` paise (₹1,150.00).
6. **Reseller Margin Derivation (Step 8):**
   - `resellerFinalPrice = 135000` paise (₹1,350.00).
   - `resellerMargin = resellerFinalPrice - orderTotal = 135000 - 115000 = 20000` paise (**₹200.00**).
   - Must satisfy `resellerMargin > 0`.
7. **Validation Checks:**
   - **MRP Ceiling** (when `settings.reselling.priceMayExceedMrp === false`):
     `resellerFinalPrice <= itemsMrpTotal + shippingFee + codFee` (`135000 <= 150000 + 15000` -> passes).
   - **Max Margin Cap** (per-category `marginLimitsByCategory[catId]` or `defaultMaxMarginPercent`, default `40%`):
     `maxAllowedMarginPaise = Math.round(100000 * 40 / 100) = 40000` paise (₹400). `20000 <= 40000` -> passes.
     *(Note: `Product.maxResellerMarginPercent` is stored on the `Product` schema and editable in CRM, but `pricing.engine.js` reads `settings.reselling.marginLimitsByCategory` and `defaultMaxMarginPercent`, **not** `product.maxResellerMarginPercent`!)*
8. **Proportional Allocation Across Items:**
   - Single item: `lineAllocatedMargin = 20000`, `marginPerUnit = 20000` (₹200), `resalePrice = Math.round(135000 / 1) = 135000` (₹1,350).
   - Multiple items: allocated by `item.lineBaseTotal / itemsBaseTotal`, with any integer-division remainder added to the item with the largest `lineBaseTotal`.
9. **Payment & Settlement Split:**
   - **If `ONLINE`:** `payableNow = 115000` (₹1,150 paid to YOUNORA via Razorpay), `codCollectAmount = 0`, `marginStatus = 'OFFLINE'`. No wallet credit is created.
   - **If `COD` (with 20% advance required):** `payableNow = Math.round(115000 * 20 / 100) = 23000` (₹230 paid to YOUNORA via Razorpay), `codCollectAmount = 135000 - 23000 = 112000` (₹1,120 to be collected by courier), `marginStatus = 'PENDING'`. Upon `DELIVERED`, ₹200.00 (`20000` paise) is credited to `WalletTransaction` (`PENDING` -> `AVAILABLE` after `holdDays`).
   - **If `COD` (0% advance / `codAdvanceRequired: false`):** `payableNow = 0`, `codCollectAmount = 135000` (₹1,350 collected by courier), `marginStatus = 'PENDING'`. Upon `DELIVERED`, ₹200.00 is credited to `WalletTransaction`.

### Where Margin Is Stored
- On `Order`: `order.reselling.marginTotal`, `order.reselling.baseAmount`, `order.reselling.buyerAmount`, `order.reselling.marginStatus`, `order.reselling.holdUntil`.
- On `Order.items[]`: `marginPerUnit` (paise/unit) and `resalePrice` (paise/unit).
- On `WalletTransaction`: `amount` (paise), `type: 'EARNING'`, `status: 'PENDING' | 'AVAILABLE' | 'PAID' | 'REVERSED'`.

---

## 8. Cart and Checkout Workflow

### Cart (`CartContext.jsx`, `CartPage.jsx`, `cart.service.js`)
- Guest cart is disabled; authenticated customer JWT is required (`POST /api/v1/cart/items`, `GET /api/v1/cart`).
- `CartService.getCartDetails` calls `calculatePriceBreakup` and returns `pricing` (`itemsTotal`, `discount`, `couponDiscount`, `taxableAmount`, `pricesInclusiveOfTax`, `gstTotal`, `shippingFee`, `grandTotal`).
- `CartPage.jsx` displays `cartPricing` (subtotal, shipping, GST rate & amount, coupon discount, total) and has **no** reseller margin UI.

### Checkout (`CheckoutPage.jsx`, `ResellingSheet.jsx`, `checkout.service.js`)
- `POST /api/v1/checkout/preview` (`authenticate(CUSTOMER)`, validated by `checkoutPreviewSchema`):
  - Re-validates items, stock (warnings), reseller approval, coupons, pincode `ShippingPrice`, and calls `calculatePriceBreakup`.
  - Returns `pricing` preview to `CheckoutPage.jsx`.
- `POST /api/v1/checkout/place` (`authenticate(CUSTOMER)`, validated by `checkoutPlaceSchema`):
  - Checks `idempotencyKey` on `Order` (returns existing order with `isDuplicate: true`, HTTP 200).
  - Verifies `customer.resellerStatus === 'APPROVED'` and IST daily order cap (`Order.countDocuments({ 'reselling.reseller': customerId, createdAt: { $gte: startOfTodayUtc } }) < dailyOrderCap`).
  - Re-runs `calculatePriceBreakup` on server-authoritative prices/settings.
  - Reserves stock via `fifoService.reserveStock` (compensates via `fifoService.releaseReservation` on error).
  - Splits order line items per FIFO batch allocation.
  - **Note:** Does **not** wrap order creation + FIFO reservation in a Mongoose transaction (`mongoose.startSession()`).

---

## 9. Payment Processing

Module: `apps/backend/src/modules/payments/` (`payment.routes.js`, `payment.service.js`, `razorpay.service.js`).

### Online Payment (`ONLINE`) & COD Advance (`COD` with `payableNow > 0`)
1. `checkoutService.placeOrder` creates `Order` with `status: 'PENDING_PAYMENT'`, `payment.status: 'PENDING'`, `expiresAt = now + 15 min`.
2. Calls `razorpayService.createOrder({ orderNo, amount: chargeAmount })` where `chargeAmount = pricing.payableNow || pricing.grandTotal` (wholesale amount or COD advance).
3. Creates `Payment` record (`status: 'CREATED'`, `provider: 'RAZORPAY'`, `amount: chargeAmount`).
4. Storefront opens Razorpay modal; if user retries, `POST /api/v1/payments/razorpay/initialize/:orderNo` creates a fresh Razorpay order for `payableNow || grandTotal`.
5. On completion:
   - Storefront calls `POST /api/v1/payments/razorpay/verify` (HMAC verified; bypassed when `NODE_ENV === 'test'`).
   - Razorpay webhook `POST /api/v1/payments/razorpay/webhook` (`payment.captured`, rawBody HMAC verified, idempotent via `Payment.webhookEvents.eventId`).
   - Both set `order.status = 'CONFIRMED'`, `capturedAmount = pricing.payableNow || pricing.grandTotal`, `totalPayable = isCod ? (pricing.finalPrice || pricing.grandTotal) : pricing.grandTotal`, `dueAmount = Math.max(0, totalPayable - capturedAmount)`, `payment.status = (isCod && dueAmount > 0) ? 'PARTIALLY_PAID' : 'PAID'`.
   - Commits FIFO reservations (`fifoService.commitReservationToSale`), generates invoices (`invoiceService.generateInvoicesForOrder`), enqueues `CREATE_FORWARD_SHIPMENT`, records coupon usage.
   - **Discrepancy:** `verifyPayment` clears the customer's `Cart`, whereas `handleWebhook` (`payment.captured`) does **not** clear the `Cart`.

### Pure Cash on Delivery (`COD` with `payableNow === 0`)
- `checkoutService.placeOrder` creates `Order` directly in `status: 'CONFIRMED'`, `payment.status: 'COD_PENDING'`, `paidAmount: 0`, `dueAmount: pricing.codCollectAmount ?? pricing.grandTotal`.
- Creates `Payment` (`provider: 'COD'`, `status: 'CREATED'`, `amount: codCollectAmount ?? grandTotal`).
- Commits FIFO reservations and generates invoices immediately.

### Failed & Expired Payments
- Webhook `payment.failed` sets `order.payment.status = 'FAILED'` and `Payment.status = 'FAILED'`, but does **not** release stock immediately.
- `paymentService.expirePendingOrders()` finds `PENDING_PAYMENT` orders past `expiresAt` (15m), releases FIFO reservations, and marks `order.status = 'CANCELLED'`.
- **Gap:** `expirePendingOrders()` does not cancel any `Shipment` enqueued prematurely at `placeOrder`, nor does it set `order.reselling.marginStatus = 'CANCELLED'`.

---

## 10. Order Processing and Fulfillment

Module: `apps/backend/src/modules/orders/` (`order.service.js`, `order.controller.js`, `order.model.js`).

### Order Visibility & Filtering
- Unpaid/abandoned `ONLINE` orders (`PENDING_PAYMENT`, or `PENDING`/`FAILED` payment with `PENDING_PAYMENT`/`CANCELLED` status) are filtered out from `getCustomerOrders`, `getAdminOrders`, and `getAdminResellingOrders`.

### Status Progression (`transitionOrderStatus`)
- Validated against `ALLOWED_TRANSITIONS` (`CONFIRMED` -> `PACKED` -> `READY_TO_SHIP` -> `SHIPPED` -> `DELIVERED` / `RTO` / `CANCELLED`).
- Moving to `SHIPPED` requires `courier` and `awb` (syncs `Shipment` doc).
- `DELIVERED` is locked against further edits unless `SUPER_ADMIN` provides a `note`.
- On `DELIVERED`:
  - Updates `Shipment` status to `DELIVERED`.
  - Calls `resellerService.recordOrderDeliveryEarnings(order._id)` to record `PENDING` `WalletTransaction` (skipped if `marginStatus === 'OFFLINE'`).

### Order Serializers (`resellingView.js`)
- `serializeOrderForCustomer`: hides `marginTotal`, `baseAmount`, `reseller`; substitutes `resalePrice` for `sellingPrice`.
- `serializeOrderForReseller`: exposes `baseSellingPrice`, `resalePrice`, `marginPerUnit`, `wholesaleTotal`, `buyerTotal`, `reselling.marginTotal`, `reselling.marginStatus`, `reselling.holdUntil`.
- `serializeOrderForStaff`: redacts `costPrice` unless `inventory.view-cost` / `SUPER_ADMIN`; redacts reseller margin/wholesale fields unless `resellers.view-sensitive` / `SUPER_ADMIN`.

---

## 11. Bigship Integration

Module: `apps/backend/src/modules/shipping/` (`shipping.service.js`, `jobs/createShipment.job.js`, `providers/bigship/bigship.provider.js`, `providers/bigship/mapper.js`).

### Flow
1. `checkoutService.placeOrder` enqueues `CREATE_FORWARD_SHIPMENT` (`idempotencyKey: shipment-${orderNo}`).
   - **Bug:** This job is enqueued **immediately on `placeOrder` even for `PENDING_PAYMENT` online orders**, before Razorpay payment is captured.
2. `createForwardShipmentHandler` (`createShipment.job.js`):
   - Computes package weight/dimensions from `Variant`.
   - Computes `codAmount = order.payment.method === 'COD' ? (order.pricing.codCollectAmount || order.pricing.grandTotal) : 0`.
   - Calls `shippingService.provider.createShipment({ order, shipment, pickupLocation, codAmount })`.
   - Updates `Shipment` and `order.shipment`. Transitions order to `READY_TO_SHIP` only if `settings.features.autoShipping === true`.
3. `BigshipProvider` endpoints:
   - `createShipment` -> `api/outbound/create-order`
   - `getShipmentCost` -> `api/outbound/courier-wise-shipment-cost`
   - `placeOrder` -> `api/outbound/place-order`
   - `generateLabel` / `generateManifest` -> `api/outbound/download-shipment-documents`
   - `track` -> `api/outbound/track-order`
   - `cancel` -> `api/outbound/cancel-order`
   - `schedulePickup` -> **Stub** (returns local timestamp without calling Bigship API).
4. **Webhook (`POST /api/v1/shipping/bigship`):**
   - Validates `BIGSHIP_WEBHOOK_SECRET` via `x-bigship-secret`, `x-bigship-signature`, or `authorization` header.
   - Calls `applyShipmentStatusToOrder`:
     - On `DELIVERED`: calls `resellerService.recordOrderDeliveryEarnings(order._id)`. If `COD` & `COD_PENDING`, sets `order.payment.status = 'COD_COLLECTED'` and `Payment.status = 'CAPTURED'` (**Bug:** does **not** update `order.paidAmount` or `order.dueAmount`).
     - On `RTO`: marks `PENDING` `WalletTransaction` as `REVERSED` and sets `order.reselling.marginStatus = 'CANCELLED'`.

### Critical Bigship Bug for Reseller & COD-Advance Orders
- `createForwardShipmentHandler` passes `codAmount = order.pricing.codCollectAmount || order.pricing.grandTotal` to `BigshipProvider.createShipment`.
- However, `BigshipProvider.createShipment` (`bigship.provider.js:230`) ignores `_codAmount`, and `buildDomesticB2CCreateOrderPayload` (`mapper.js:136, 155-189`) uses `item.sellingPrice` and `order.pricing.grandTotal` for `MasterOrderInvoiceAmount` and `collectableAmount`.
- **Consequence:** For a COD reseller order (or COD-advance order), Bigship is instructed to collect the wholesale `grandTotal` rather than `codCollectAmount` (`finalPrice - advance`).

---

## 12. Invoice Generation

Modules: `apps/backend/src/modules/orders/models/invoice.model.js`, `invoice.service.js`, `pdf/invoicePdf.js`, `order.controller.js`.

### When Invoices Are Generated
- Generated by `invoiceService.generateInvoicesForOrder(order, session)` at:
  - Pure COD order placement (`checkout.service.js`)
  - Online / COD-advance payment capture (`payment.service.js` `verifyPayment` & `handleWebhook`)
  - Admin manual order creation (`order.service.js`)

### Invoice Types & Formats
1. **`INTERNAL` Invoice (Always Generated):**
   - `issuedTo`: `order.billingAddress` (reseller/buyer).
   - `totals`: from `order.pricing` (wholesale `grandTotal`, `shippingFee`, `discount`, `gstTotal`, `taxableAmount`).
   - `generateInternalInvoicePdf`: uses `item.baseSellingPrice || item.sellingPrice`, displays GST breakdown, `grandTotal`, `paidAmount`, `dueAmount`.
   - **Access Control:** Customers are **forbidden** from downloading `INTERNAL` invoices on reseller orders (`orderController.downloadInvoice`). Staff require `resellers.view-sensitive`, `reselling-invoices.read`, or `SUPER_ADMIN`.
2. **`RESELLING` Invoice (Generated When `order.reselling.isResellerOrder === true`):**
   - Prefix configured via `Settings.invoice.resellingPrefix` (default `RINV`).
   - `issuedTo`: `order.shippingAddress` (end-customer).
   - `invoiceService.generateInvoicesForOrder`: when `settings.reselling.invoiceMode === 'FINAL_PRICE'` and `order.pricing.finalPrice` exists, sets `grandTotal = order.pricing.finalPrice`, `shippingFee = 0`, `codFee = 0`, `discount = 0`, and recomputes GST backwards from `item.resalePrice || item.sellingPrice`.
   - `generateResellingInvoicePdf`:
     - Seller header: uses `order.reselling.senderName` if `settings.reselling.senderNameEnabled === true`; otherwise YOUNORA store details.
     - Line item price: `item.resalePrice || item.sellingPrice || item.unitPrice`.
     - **Hides:** supplier batch codes, `baseSellingPrice`, wholesale `grandTotal`, and `resellerMargin`.
     - Total shown: `order.pricing.finalPrice || invoice.totals.grandTotal`.
3. **`TAX` & `PACKING-SLIP` PDFs:**
   - `TAX` is available in CRM `OrderDetailPage`.
   - `PACKING-SLIP` shows SKU, FIFO `batchNo`, and `COD TO COLLECT: order.dueAmount ?? order.pricing.codCollectAmount ?? order.pricing.grandTotal`.

### PDF Storage & Cancellation
- PDFs are **generated on-the-fly** as streams/buffers by `pdf/invoicePdf.js` (PDFKit) when requested; PDF binary files are **not** persisted to disk or S3. Only metadata (`Invoice` collection) is stored in MongoDB.
- **Limitation:** Cancelling or returning an order does **not** void, adjust, or issue a credit note on `Invoice` records.

---

## 13. GST Calculation

### Checkout & Order GST (`pricing.engine.js` Step 6)
- Controlled by `Settings.tax.pricesInclusiveOfTax` (default `true`) and `Settings.store.stateCode` vs `deliveryAddress.stateCode`.
- Per item:
  - `netBuyerLineTotal = Math.max(0, item.lineTotal - item.itemDiscount)` (where `item.lineTotal = effectiveSellingPrice * qty` — the **wholesale** price in Meesho-style reselling, **not** `resalePrice`).
  - `gstRate = item.gstPercent / 100`.
  - If `isTaxInclusive === true`:
    - `lineTaxable = Math.round(netBuyerLineTotal / (1 + gstRate))`
    - `lineGst = netBuyerLineTotal - lineTaxable`
  - If `isTaxInclusive === false`:
    - `lineTaxable = netBuyerLineTotal`
    - `lineGst = Math.round(lineTaxable * gstRate)`
- Intra-state (`deliveryStateCode === storeStateCode`): `cgst = Math.round(lineGst / 2)`, `sgst = lineGst - cgst`.
- Inter-state (`deliveryStateCode !== storeStateCode`): `igst = lineGst`.
- **Important:** For Meesho-style reseller orders, **YOUNORA's wholesale `Order.pricing.gstTotal` is calculated on the wholesale price (`baseSellingPrice`), NOT on `resellerMargin`**.

### Reselling Invoice GST (`invoice.service.js`)
- For the customer-facing `RESELLING` `Invoice` in `FINAL_PRICE` mode, `invoiceService` recomputes GST backwards from `item.resalePrice || item.sellingPrice` using the same inclusive formula so the customer-facing retail invoice reflects the customer's `finalPrice`.
- **Unclear / Legal Note:** Because `Order.pricing.gstTotal` holds wholesale GST while `Invoice` (`RESELLING`) holds retail-price GST, the two `gstTotal` values intentionally differ by the tax portion of the reseller's margin.

---

## 14. Wallet and Earnings

Module: `apps/backend/src/modules/reselling/` (`reseller.service.js`, `models/walletTransaction.model.js`, `jobs/releaseHolds.job.js`).

### Earning Creation (`recordOrderDeliveryEarnings(orderId)`)
- Triggered on `DELIVERED` from `order.service.js` and `shipping.service.js`.
- **Guards:** Skips if `!order.reselling?.isResellerOrder`, `marginStatus === 'OFFLINE'` (prepaid Meesho-style), order is `CANCELLED`/`RTO`, or `marginTotal <= 0`.
- Creates/upserts `WalletTransaction` (`idempotencyKey: earning-${order._id}`, `type: 'EARNING'`, `status: 'PENDING'`, `amount: marginTotal`, `availableOn: now + holdDays * 86400000`).
- Sets `order.reselling.marginStatus = 'PENDING'` and `holdUntil = availableOn`.

### Hold Release (`releaseResellingHoldsHandler`)
- Queries `WalletTransaction` (`type: 'EARNING'`, `status: 'PENDING'`, `availableOn <= cutoff`).
- If order is `CANCELLED` or `RTO`: sets `tx.status = 'REVERSED'`, `order.reselling.marginStatus = 'CANCELLED'`.
- Otherwise: sets `tx.status = 'AVAILABLE'`, `order.reselling.marginStatus = 'AVAILABLE'`, emits `RESELLER_EARNING_AVAILABLE`.

### Dynamic Balance Calculation (`getWalletBalances(resellerId)`)
Computed dynamically by aggregating `WalletTransaction` and `PayoutRequest` (there is no cached wallet balance field):
- `pendingBalance` = sum of `EARNING` (`status === 'PENDING'`)
- `availableCredits` = sum of `EARNING` (`AVAILABLE`) + `ADJUSTMENT_CREDIT` (`AVAILABLE`)
- `settledDebits` = sum of `PAYOUT` (`PAID`) + `ADJUSTMENT_DEBIT` + `EARNING_RETURN` (`status !== 'REVERSED'`)
- `availableBalance = availableCredits - settledDebits`
- `requestedPayoutsBalance` = sum of `PayoutRequest.amount` (`status` in `['REQUESTED', 'APPROVED']`)
- `withdrawableBalance = Math.max(0, availableBalance - requestedPayoutsBalance)`
- `lifetimeEarnings` = sum of `EARNING` (`PENDING` | `AVAILABLE` | `PAID`)
- `totalPaidOut` = sum of `PAYOUT` (`PAID`)

### Admin Manual Wallet Adjustments
- `POST /api/v1/admin/resellers/:id/wallet/adjust` (`adjustWallet`) creates `ADJUSTMENT_CREDIT` (`status: 'AVAILABLE'`) or `ADJUSTMENT_DEBIT` (`status: 'AVAILABLE'`).

---

## 15. Withdrawal and Settlement

Module: `apps/backend/src/modules/reselling/` (`payoutRequest.model.js`, `reseller.service.js`).

### Payout State Machine
1. **Request (`POST /api/v1/reseller/payouts` -> `requestPayout`):**
   - Requires: `resellerStatus === 'APPROVED'`, `kyc.status === 'VERIFIED'`, non-empty `payoutDetails`, no existing `REQUESTED`/`APPROVED` `PayoutRequest`, `amount >= settings.reselling.minPayout` (default `50000` paise / ₹500), and `withdrawableBalance >= amount`.
   - Creates `PayoutRequest` (`status: 'REQUESTED'`, `accountSnapshot: maskPayoutDetails(...)`).
   - **Bug:** Uses `_payoutLockAt` on `Customer` which is not in `customerSchema`, so Mongoose `strict: true` strips it (no concurrency lock). Also does not use a Mongoose transaction.
2. **Approve (`POST /api/v1/admin/payouts/:id/approve` -> `approvePayout`):**
   - Transitions `REQUESTED` -> `APPROVED`.
3. **Mark Paid (`POST /api/v1/admin/payouts/:id/mark-paid` -> `markPayoutPaid`):**
   - Transitions `REQUESTED` or `APPROVED` -> `PAID`, stores `utr`, `paymentMode`, `settledAt`, `processedBy`.
   - Creates `WalletTransaction` (`type: 'PAYOUT'`, `status: 'PAID'`, `payoutRequest: payout._id`).
4. **Reject (`POST /api/v1/admin/payouts/:id/reject` -> `rejectPayout`):**
   - Transitions `REQUESTED` or `APPROVED` -> `REJECTED`, freeing `requestedPayoutsBalance` back to `withdrawableBalance`.
5. **UI Mismatch:** Storefront `ResellerWalletPage.jsx` checks `status === 'PROCESSED'` for completed payouts, whereas backend & CRM use `'PAID'`.

---

## 16. Returns, Cancellation and Refunds

### Order Cancellation (`orderService._handleOrderCancellation`)
- Triggered by customer (`POST /orders/:orderNo/cancel` in `PENDING_PAYMENT`, `CONFIRMED`, `PACKED`, `READY_TO_SHIP`) or admin (`PATCH /admin/orders/:orderNo/status` -> `CANCELLED`).
- Marks `ACTIVE` items `CANCELLED` and releases/restocks FIFO stock (`releaseReservation` or `restockCancelledSale`).
- If `payment.status` is `PAID` or `PARTIALLY_PAID` and `razorpayPaymentId` exists: calls `razorpayService.createRefund` for `order.paidAmount > 0 ? order.paidAmount : order.pricing.grandTotal` and sets `payment.status = 'REFUNDED'`.
- If `order.reselling.isResellerOrder`: sets `order.reselling.marginStatus = 'CANCELLED'` and marks `PENDING` `WalletTransaction` as `REVERSED`.
- **Gaps:** Does **not** cancel active Bigship shipments, does **not** void invoices, and `WALLET_TRANSACTION_TYPE.EARNING_CANCEL` is never used.

### Manual Returns (`manualReturnService.createManualReturn`)
- Admin-only (`POST /api/v1/admin/manual-returns`).
- Prorates refund via `calculateReturnProration` (`returnProration.js`), restocks/writes off FIFO stock, optionally issues Razorpay/UPI/Bank refund, and calls `resellerService.reverseMargin`.
- **`reverseMargin` Behavior:**
  - Skips if `marginStatus === 'OFFLINE'` (prepaid Meesho-style: no wallet margin was credited).
  - Sums `orderItem.marginPerUnit * returnQty`.
  - If a `PENDING` `EARNING` tx exists: marks it `REVERSED` (if full) or decrements `amount` and creates `EARNING_RETURN` (`REVERSED`).
  - If earnings were already `AVAILABLE`: creates `EARNING_RETURN` (`status: 'AVAILABLE'`), which deducts from `availableBalance` in `getWalletBalances` (can drive `availableBalance` negative if already withdrawn).
- **Bugs in `manualReturnService` / `returnProration.js`:**
  1. `returnProration.js:82` caps refunds at `order.pricing.grandTotal` instead of `order.paidAmount` (can attempt Razorpay refund on unpaid COD orders).
  2. Sets `orderItem.itemStatus = 'RETURNED'` even on **partial quantity** returns and does not track `alreadyReturnedQty` per line.
  3. Does not update `order.dueAmount` / `order.paidAmount` or generate credit notes.

---

## 17. Database Structure and Relationships

| Collection / Model | Key Reseller / Pricing / Financial Fields | Relationships |
|---|---|---|
| `customers` (`Customer`) | `resellerStatus`, `resellerCode`, `resellerBusinessName`, `senderName`, `kyc` (`panNumber`, `status`), `payoutDetails` (encrypted), `resellerStats` (unused) | Referenced by `Order.reselling.reseller`, `WalletTransaction.reseller`, `PayoutRequest.reseller`, `ResellerShare.reseller` |
| `settings` (`Settings`) | `reselling` (`enabled`, `invoiceMode`, `senderNameEnabled`, `dailyOrderCap`, `marginLimitsByCategory`, `defaultMaxMarginPercent`, `priceMayExceedMrp`, `couponsAllowedOnResellerOrders`, `holdDays`, `minPayout`), `tax.pricesInclusiveOfTax`, `payments`, `shipping`, `features.reseller` | Singleton (`key: 'default'`) read by `pricing.engine`, `cart`, `checkout`, `reselling`, `invoice` |
| `products` (`Product`) & `variants` (`Variant`) | `Product`: `resellingEnabled`, `maxResellerMarginPercent`, `gstPercent`, `hsnCode`. `Variant`: `sellingPrice`, `mrp`, `costPrice`, `stock`, `reservedStock` | `Variant.product -> Product` |
| `reseller_shares` (`ResellerShare`) | `token`, `marginPerUnit`, `isActive`, `clicks`, `ordersCount` | `reseller -> Customer`, `product -> Product` (legacy/dormant in UI) |
| `orders` (`Order`) | `items[]` (`baseSellingPrice`, `marginPerUnit`, `sellingPrice`, `resalePrice`, `taxableValue`, `gstAmount`, `lineTotal`), `pricing` (`finalPrice`, `payableNow`, `codCollectAmount`, `grandTotal`, `gstTotal`), `paidAmount`, `dueAmount`, `reselling` (`isResellerOrder`, `reseller`, `share`, `baseAmount`, `marginTotal`, `buyerAmount`, `marginStatus`, `holdUntil`) | `reselling.reseller -> Customer`, `reselling.share -> ResellerShare`, `shipment -> Shipment`, `invoices[] -> Invoice` |
| `payments` (`Payment`) | `provider` (`RAZORPAY`/`COD`), `amount`, `status`, `razorpayOrderId`, `razorpayPaymentId`, `refunds[]`, `webhookEvents[]` | `order -> Order` |
| `invoices` (`Invoice`) | `invoiceNo`, `type` (`INTERNAL`/`RESELLING`/`TAX`), `issuedTo`, `totals`, `reselling` (`isResellerOrder`, `senderName`) | `order -> Order` |
| `shipments` (`Shipment`) | `provider` (`BIGSHIP`), `awb`, `status`, `codAmount`, `type` (`FORWARD`) | `order -> Order` |
| `wallettransactions` (`WalletTransaction`) | `type` (`EARNING`, `EARNING_RETURN`, `PAYOUT`, `ADJUSTMENT_CREDIT`, `ADJUSTMENT_DEBIT`), `amount`, `status` (`PENDING`, `AVAILABLE`, `PAID`, `REVERSED`), `availableOn`, `idempotencyKey` | `reseller -> Customer`, `order -> Order`, `payoutRequest -> PayoutRequest` |
| `payoutrequests` (`PayoutRequest`) | `payoutNo`, `amount`, `status` (`REQUESTED`, `APPROVED`, `PAID`, `REJECTED`), `accountSnapshot`, `utr`, `paymentMode`, `settledAt` | `reseller -> Customer`, `processedBy -> AdminUser` |
| `manualreturns` (`ManualReturn`) | `returnNo`, `items[]`, `refundAmount`, `refundMode`, `resellerReversal` | `order -> Order` |

---

## 18. API Documentation

### Customer & Public Reseller APIs
- `GET /api/v1/store/settings` — Public store/reselling config.
- `GET /api/v1/store/share/:token` — Public legacy share lookup (rate-limited).
- `GET /api/v1/reseller/settings` — Public reselling settings (mounted at both `/reseller` and `/resellers`).
- `POST /api/v1/reseller/activate` — 1-click reseller activation (`CUSTOMER` JWT).
- `POST /api/v1/reseller/apply` — Formal reseller application (`CUSTOMER` JWT).
- `GET /api/v1/reseller/me`, `PATCH /api/v1/reseller/me` — Reseller profile & `payoutDetails` (`CUSTOMER` JWT).
- `POST /api/v1/reseller/shares`, `GET /api/v1/reseller/shares`, `PATCH /api/v1/reseller/shares/:id` — Legacy share CRUD (`CUSTOMER` JWT).
- `GET /api/v1/reseller/wallet` — Wallet balances & paginated `WalletTransaction` ledger (`CUSTOMER` JWT).
- `POST /api/v1/reseller/payouts`, `GET /api/v1/reseller/payouts` — Request & list payouts (`CUSTOMER` JWT).
- `GET /api/v1/reseller/orders` — List reseller orders (`CUSTOMER` JWT).
- `POST /api/v1/checkout/preview`, `POST /api/v1/checkout/place` — Checkout preview & order placement (`CUSTOMER` JWT).
- `POST /api/v1/payments/razorpay/initialize/:orderNo`, `POST /api/v1/payments/razorpay/verify`, `POST /api/v1/payments/razorpay/webhook` — Razorpay flows.
- `GET /api/v1/orders/:orderNo/invoices/:type` — Download `RESELLING` invoice (`INTERNAL` forbidden on reseller orders).

### Admin / CRM APIs (`ADMIN` JWT + RBAC)
- `GET /api/v1/admin/resellers`, `GET /:id` (`RESELLERS_MANAGE`; sensitive fields require `RESELLERS_VIEW_SENSITIVE`).
- `PATCH /api/v1/admin/resellers/:id/{approve,reject,suspend,reactivate,kyc}` (`RESELLERS_MANAGE`).
- `POST /api/v1/admin/resellers/:id/wallet/adjust` (`RESELLERS_MANAGE`).
- `GET /api/v1/admin/payouts`, `GET /export`, `POST /:id/{approve,mark-paid,reject}` (`PAYOUTS_MANAGE`).
- `GET /api/v1/admin/reselling/orders` (`RESELLERS_MANAGE`), `GET /api/v1/admin/reselling/invoices` (`RESELLING_INVOICES_READ`).
- `PATCH /api/v1/admin/settings/:section` (`SETTINGS_MANAGE` / `PAYMENTS_SETTINGS`).
- `POST /api/v1/admin/manual-returns` (`MANUAL_RETURNS_MANAGE`).

---

## 19. Frontend Component Mapping

### Storefront (`apps/storefront/src/`)
- **Checkout & Cart:** `pages/CartPage.jsx`, `context/CartContext.jsx`, `pages/CheckoutPage.jsx`, `components/checkout/ResellingSheet.jsx`, `pages/OrderSuccessPage.jsx`.
- **Reseller Portal:** `pages/reseller/ResellerLayout.jsx`, `ResellerDashboardPage.jsx`, `ResellerOrdersPage.jsx`, `ResellerWalletPage.jsx`, `ResellerOnboardingPage.jsx`.
- **Account Integration:** `pages/account/AccountLayout.jsx`, `services/storefront.service.js`.

### CRM (`apps/crm/src/`)
- **Reseller Hub:** `pages/resellers/ResellersHubPage.jsx`, `ResellerListPage.jsx`, `ResellerDetailPage.jsx`, `PayoutListPage.jsx`, `ResellerOrderListPage.jsx`, `ResellerInvoiceListPage.jsx`, `ResellerSettingsPage.jsx`, `services/reselling.service.js`.
- **Catalog, Orders, Shipments, Returns, Settings:** `pages/catalog/ProductFormPage.jsx`, `ProductDetailPage.jsx`, `pages/orders/OrderDetailPage.jsx`, `OrderListPage.jsx`, `pages/shipments/ShipmentListPage.jsx`, `pages/returns/ReturnDetailPage.jsx`, `pages/settings/SettingsPage.jsx`.

---

## 20. Backend Service Mapping

- `apps/backend/src/modules/reselling/reseller.service.js` — Onboarding, shares, wallet ledger, payouts, hold release, return margin reversal.
- `apps/backend/src/modules/reselling/jobs/releaseHolds.job.js` — `RELEASE_RESELLING_HOLDS` background job.
- `apps/backend/src/modules/reselling/serializers/resellingView.js` — Role-based order/product redaction.
- `apps/backend/src/modules/pricing/pricing.engine.js` — `calculatePriceBreakup` (margins, GST, coupons, COD advance, wholesale vs customer split).
- `apps/backend/src/modules/checkout/checkout.service.js` — `previewCheckout`, `placeOrder`.
- `apps/backend/src/modules/payments/payment.service.js` — Razorpay order init, verify, webhook, `expirePendingOrders`.
- `apps/backend/src/modules/orders/order.service.js` — Status transitions, cancellation, delivery earnings trigger.
- `apps/backend/src/modules/orders/invoice.service.js` & `pdf/invoicePdf.js` — `INTERNAL` and `RESELLING` invoice generation & PDF rendering.
- `apps/backend/src/modules/shipping/shipping.service.js` & `providers/bigship/` — Forward shipment creation, Bigship API, webhooks.
- `apps/backend/src/modules/manualReturns/manualReturn.service.js` & `returnProration.js` — Proration, refunds, restocking, `reverseMargin`.

---

## 21. Existing Limitations and Missing Functionality

1. **Bigship COD Amount Mismatch:** `mapper.js` sends wholesale `grandTotal` instead of `codCollectAmount` / `finalPrice`, causing Bigship to collect the wrong amount on COD reseller and COD-advance orders.
2. **Premature Shipment Job on Unpaid Online Orders:** `checkout.service.js` enqueues `CREATE_FORWARD_SHIPMENT` before Razorpay payment is captured.
3. **No Customer KYC Submission Flow:** `requestPayout` requires `kyc.status === 'VERIFIED'`, but customers have no UI or API endpoint to submit PAN/KYC for verification.
4. **Hardcoded Storefront Reseller Constants & Status Mismatch:** `ResellerLayout.jsx` / `ResellerWalletPage.jsx` hardcode `7-day hold` and `₹500` min payout instead of reading `GET /reseller/settings`, `ResellerWalletPage` checks `status === 'PROCESSED'` instead of `'PAID'`, and `ResellingSheet` does not enforce max-margin/MRP caps client-side.
5. **Product-Level `maxResellerMarginPercent` Ignored:** Saved on `Product`, but `pricing.engine.js` only reads `Settings.reselling.marginLimitsByCategory` and `defaultMaxMarginPercent`.
6. **Payout Concurrency Lock Stripped by Mongoose:** `_payoutLockAt` in `reseller.service.js` is missing from `customerSchema`, so Mongoose `strict: true` ignores it.
7. **No Mongoose DB Transactions:** `checkout.service.js`, `order.service.js`, `manualReturn.service.js`, and `reseller.service.js` perform multi-document updates without `mongoose.startSession()` transactions.
8. **Manual Return Bugs:** `returnProration.js` caps refunds at `grandTotal` instead of `paidAmount`, marks entire lines `RETURNED` on partial-qty returns, and does not update `paidAmount`/`dueAmount` or void invoices.
9. **COD Collection & Cancellation Gaps:** Bigship `DELIVERED` COD webhook does not update `order.paidAmount`/`dueAmount`; order cancellation & payment expiry do not cancel Bigship shipments; `DAILY_ORDER_CAP` counts cancelled/expired orders; `handleWebhook` does not clear `Cart`.
10. **Dormant / Unused Artifacts:** Legacy `ResellerShare` UI is absent on Storefront; `Customer.resellerStats` and `WALLET_TRANSACTION_TYPE.EARNING_CANCEL` are unused; `BigshipProvider.schedulePickup` is a stub; `minMarginPaise` in `pricing.engine.js` is absent from `settings.model.js`.

---

## Scenario Reference Matrix

| Scenario | Current Behavior |
|---|---|
| **Normal vs Reseller Order** | Normal: `reselling.isResellerOrder: false`, `INTERNAL`/`TAX` invoice, `sellingPrice` used. Reseller: `isResellerOrder: true`, `resalePrice` + `marginPerUnit` stored, `RESELLING` invoice generated. |
| **Multiple Resellers on Same Product** | Supported. Reseller pricing is computed per order (`CheckoutPage` `finalPrice`), not mutated on `Product`/`Variant`. |
| **Multiple Colors & Sizes** | Supported. Margin is allocated proportionally across all cart line items by `lineBaseTotal / itemsBaseTotal`. |
| **Stock Unavailable / Price Change** | `previewCheckout` returns stock warnings; `placeOrder` throws `409 Conflict` if `variant.stock < qty` and always re-reads live `Variant.sellingPrice`. |
| **Reseller Margin Changes** | Only affects future orders; placed orders snapshot `marginPerUnit`, `resalePrice`, and `marginTotal`. |
| **Online Payment (Reseller)** | Reseller pays wholesale `orderTotal` to YOUNORA; `marginStatus = 'OFFLINE'`; no wallet credit. |
| **COD Order (Reseller)** | Courier collects `codCollectAmount` (`finalPrice - payableNow`); on `DELIVERED`, `marginTotal` is credited to wallet (`PENDING` -> `AVAILABLE`). *(Affected by Bigship `mapper.js` bug #1 above.)* |
| **Failed Payment / Duplicate Order** | Duplicate `idempotencyKey` returns existing order (`isDuplicate: true`). Failed payments expire after 15m via `expirePendingOrders()`. |
| **Order Cancellation / RTO** | Marks `PENDING` `WalletTransaction` as `REVERSED`, `marginStatus = 'CANCELLED'`. |
| **Product Return (Partial / Full)** | `manualReturn.service` calls `reverseMargin`; reverses `PENDING` earning or creates `EARNING_RETURN` (`AVAILABLE`) debit. *(Affected by partial-qty & `paidAmount` bugs #8 above.)* |
| **Reseller Wallet Adjustments** | Admin can issue `ADJUSTMENT_CREDIT` or `ADJUSTMENT_DEBIT` in `ResellerDetailPage` (`POST /admin/resellers/:id/wallet/adjust`). |
