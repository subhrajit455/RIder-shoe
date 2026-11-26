# YOUNORA Reselling System — Meesho Benchmark Gap Analysis

> **Audit Date:** `2026-11-26`
> **Scope:** Evidence-based audit of the existing YOUNORA reselling system across Storefront (`apps/storefront`), CRM (`apps/crm`), and Backend (`apps/backend`), benchmarked against a **Meesho-style reselling model**.
> **Companion Reference:** [YOUNORA_CURRENT_RESELLING_WORKFLOW.md](file:///c:/D%20Drive/Sakirul/projects/Younora/docs/YOUNORA_CURRENT_RESELLING_WORKFLOW.md)

---

## 1. Executive Summary & Classification Matrix

YOUNORA's codebase contains a **checkout-time Meesho-style reselling flow** (`ResellingSheet.jsx` + `calculatePriceBreakup`) layered over an older **share-link affiliate model** (`ResellerShare` / `shareToken`). While the core checkout margin math, wallet ledger, payout workflow, and retail invoice generation are built, several **P0 financial/fulfillment bugs** (most notably Bigship COD `collectableAmount`, premature shipment creation, return proration, and missing KYC submission) prevent end-to-end Meesho parity in production.

### Feature Status Overview

| # | Audit Area | Status | Key Evidence |
|---|---|---|---|
| 1 | Reseller Registration, Approval & Account Mgmt | **Partially Implemented** | 1-click activate (`POST /reseller/activate`) & formal apply (`POST /reseller/apply`) exist; customer KYC submission & `senderName` edit UI/API are missing. |
| 2 | Product Selection & WhatsApp/Social Sharing | **Missing** | `ProductDetailPage.jsx` only copies `window.location.href`; no WhatsApp/catalog image+text share kit or reseller margin share UI. |
| 3 | Reseller-Specific Product Links & Attribution | **Partially Implemented** | Backend `ResellerShare` CRUD & `/store/share/:token` exist, but are unused by Storefront UI and marked "dormant" in `pricing.engine.js`. |
| 4 | Custom Selling Price & Margin Calculation | **Partially Implemented** | Checkout-time `finalPrice` works (`pricing.engine.js`), but `Product.maxResellerMarginPercent` is ignored and `ResellingSheet` lacks client-side cap/MRP checks. |
| 5 | Margin Locking & Historical Order Pricing | **Implemented** | Placed `Order` snapshots `baseSellingPrice`, `marginPerUnit`, `resalePrice`, `marginTotal`, and `finalPrice` in integer paise. |
| 6 | Customer Ordering & Checkout | **Partially Implemented** | Reseller places order on behalf of customer via `CheckoutPage.jsx`, but `CartPage.jsx` has no reseller toggle and `DAILY_ORDER_CAP` counts cancelled orders. |
| 7 | GST Calculation & Invoice Generation | **Implemented (with caveat)** | `INTERNAL` (wholesale) & `RESELLING` (`finalPrice`) PDFs work; `Order.pricing.gstTotal` (wholesale) vs `Invoice` (`finalPrice`) GST differ by margin tax, and cancellations do not issue credit notes. |
| 8 | Payment Processing (Prepaid & COD) | **Partially Implemented** | Razorpay `ONLINE` + COD advance + pure COD work; `handleWebhook` fails to clear `Cart`, and Bigship `DELIVERED` COD fails to update `paidAmount`/`dueAmount`. |
| 9 | Order Lifecycle & Bigship Integration | **Buggy / Broken** | `mapper.js` sends wholesale `grandTotal` instead of `codCollectAmount`/`finalPrice` to Bigship; `CREATE_FORWARD_SHIPMENT` runs before online payment capture; `schedulePickup` is a stub. |
| 10 | Reseller Wallet, Pending & Available Balance | **Implemented** | Dynamic aggregation over `WalletTransaction` (`PENDING` -> `AVAILABLE` via `releaseHolds.job.js`). |
| 11 | Withdrawal Requests & Admin Approval | **Partially Implemented** | Backend & CRM payout flow works, but `_payoutLockAt` is stripped by Mongoose `strict: true`, KYC submission is missing, and Storefront checks `PROCESSED` instead of `PAID`. |
| 12 | Cancellation, Returns, Refunds & RTO | **Buggy / Incomplete** | `returnProration.js` caps refunds at `grandTotal` instead of `paidAmount`; partial-qty returns mark entire line `RETURNED`; cancellations do not cancel Bigship shipments. |
| 13 | Automatic Margin Reversal & Wallet Adjustments | **Implemented (with caveat)** | `reverseMargin` reverses `PENDING` or debits `AVAILABLE` via `EARNING_RETURN`; admin `adjustWallet` works. No Mongoose transaction wraps mutations. |
| 14 | Reseller Notifications & Order Updates | **Partially Implemented** | Only `RESELLER_APPROVED` (broken deep link `/reseller/dashboard`) and `PAYOUT_PAID` templates exist; `RESELLER_EARNING_AVAILABLE`, rejections, and reversals have no templates. |
| 15 | Admin/CRM Reseller Management & Reporting | **Implemented** | `ResellersHubPage.jsx` + `ResellerDetailPage.jsx` cover accounts, orders, payouts (with CSV export), invoices, and settings. |

---

## 2. End-to-End Flow Summaries (Verified)

### 2.1 Existing User-Side Reseller Workflow
1. Customer logs in (`CustomerAuthContext.jsx`).
2. Activates as reseller via `/reseller/activate` (`ResellerOnboardingPage.jsx`) or inline inside `ResellingSheet.jsx` (`POST /api/v1/reseller/activate` -> immediate `APPROVED`), or applies via `POST /api/v1/reseller/apply` (`PENDING`).
3. Adds products to cart (`CartPage.jsx`) at wholesale `Variant.sellingPrice`.
4. Opens `CheckoutPage.jsx` -> enters customer's shipping address -> clicks **Configure Reselling** (`ResellingSheet.jsx`) -> enters **Customer Collection Price (`finalPrice`)**.
5. Selects `ONLINE` (pays wholesale `orderTotal` to YOUNORA; `marginStatus = 'OFFLINE'`) or `COD` (pays `0%` or `20/50/80%` wholesale advance; courier collects `codCollectAmount = finalPrice - payableNow`; `marginStatus = 'PENDING'`).
6. Places order (`POST /api/v1/checkout/place`) -> completes Razorpay if `payableNow > 0` -> downloads `RESELLING` retail invoice on `OrderSuccessPage.jsx`.
7. Tracks orders in `/reseller/orders` (`ResellerOrdersPage.jsx`), checks earnings in `/reseller/wallet` (`ResellerWalletPage.jsx`), and requests payouts (`POST /api/v1/reseller/payouts`) once `kyc.status === 'VERIFIED'`.

### 2.2 Existing Admin/CRM-Side Reseller Workflow
1. **Programme & Rules:** `ResellersHubPage.jsx` & `ResellerSettingsPage.jsx` (`GET/PATCH /api/v1/admin/settings/reselling`).
2. **Account & KYC Mgmt:** `ResellerListPage.jsx` & `ResellerDetailPage.jsx` (`approve`, `reject`, `suspend`, `reactivate`, `kyc`, `wallet/adjust`).
3. **Catalog:** `ProductFormPage.jsx` sets `gstPercent`, `hsnCode`, `resellingEnabled`, `maxResellerMarginPercent`.
4. **Orders, Shipments & Invoices:** `OrderDetailPage.jsx` (shows Reseller card + `INTERNAL`/`TAX`/`RESELLING` PDFs), `ShipmentListPage.jsx`, `ReturnDetailPage.jsx`.
5. **Payouts:** `PayoutListPage.jsx` (`GET /admin/payouts`, CSV export, `approve`, `mark-paid` with UTR, `reject`).

### 2.3 Order-to-Delivery, Margin, GST, Wallet & Refund Mechanics
- **Margin Formula (`pricing.engine.js`):**
  `orderTotal = netGoodsTotal - prepaidDiscount + shippingFee + codFee` (when `pricesInclusiveOfTax = true`).
  `resellerMargin = resellerFinalPrice - orderTotal`. Allocated proportionally across items by `lineBaseTotal / itemsBaseTotal` into `item.marginPerUnit` and `item.resalePrice`.
- **GST & Invoice (`pricing.engine.js` & `invoice.service.js`):**
  Order-level `gstTotal` is extracted from wholesale `netBuyerLineTotal`. `RESELLING` `Invoice` in `FINAL_PRICE` mode recomputes GST backwards from `item.resalePrice` with `shippingFee = 0`. PDFs are streamed via PDFKit (`invoicePdf.js`), not stored on disk.
- **Wallet & Withdrawal (`reseller.service.js` & `releaseHolds.job.js`):**
  On `DELIVERED` (for non-`OFFLINE` orders), `recordOrderDeliveryEarnings` creates `WalletTransaction` (`EARNING`, `PENDING`, `availableOn = +holdDays`). `RELEASE_RESELLING_HOLDS` promotes to `AVAILABLE`. `withdrawableBalance = availableBalance - requestedPayoutsBalance`.
- **Database Models & APIs:**
  `Customer`, `Settings`, `Product`, `Variant`, `ResellerShare`, `Order`, `Payment`, `Invoice`, `Shipment`, `WalletTransaction`, `PayoutRequest`, `ManualReturn`. Full endpoint and schema tables are documented in [YOUNORA_CURRENT_RESELLING_WORKFLOW.md](file:///c:/D%20Drive/Sakirul/projects/Younora/docs/YOUNORA_CURRENT_RESELLING_WORKFLOW.md).

---

## 3. Detailed 15-Area Meesho Benchmark Gap Analysis

### Area 1: Reseller Registration, Approval & Account Management

#### Gap 1.1 — No Customer-Facing KYC Submission Flow
- **Current implementation:** `requestPayout` (`apps/backend/src/modules/reselling/reseller.service.js`) strictly requires `customer.kyc?.status === 'VERIFIED'`. However, `PATCH /api/v1/reseller/me` (`updateResellerProfile`) only updates `businessName` and `payoutDetails`, and `GET /api/v1/reseller/me` omits `kyc`, `senderName`, and `resellerStats`. Only admin `PATCH /api/v1/admin/resellers/:id/kyc` exists.
- **Expected Meesho-style behaviour:** Resellers should be able to submit PAN / bank details in their Reseller Profile/Wallet UI, moving `kyc.status` to `PENDING` for admin verification (or auto-verifying via KYC API).
- **What's missing or incorrect:** No customer endpoint or Storefront UI exists to submit `kyc.panNumber` or `senderName`, blocking payouts unless an admin manually edits KYC in CRM.
- **Suggested solution:** Add `kyc.panNumber` + `senderName` support to `PATCH /api/v1/reseller/me` (transitioning `kyc.status` to `'PENDING'` with `submittedAt`), return `kyc` & `senderName` in `GET /api/v1/reseller/me`, and add a KYC/Bank form in `ResellerWalletPage.jsx` / `ResellerOnboardingPage.jsx`.
- **Priority:** **P0**

#### Gap 1.2 — Onboarding & Activation Ignore `settings.reselling.enabled`
- **Current implementation:** `activateReseller`, `applyForReseller`, `createShareLink`, and `requestPayout` in `reseller.service.js` do not check `settings.reselling?.enabled`.
- **Expected Meesho-style behaviour:** When the reseller programme is paused/disabled by admin, new reseller activations and applications should be blocked server-side.
- **What's missing or incorrect:** Server-side feature flag check is only enforced in `pricing.engine.js`, not in `reseller.service.js`.
- **Suggested solution:** Check `settings.reselling?.enabled` at the start of `activateReseller`, `applyForReseller`, and `createShareLink`.
- **Priority:** **P2**

---

### Area 2: Product Selection & Product Sharing (WhatsApp / Social Media)

#### Gap 2.1 — No Meesho-Style WhatsApp / Social Catalog Sharing
- **Current implementation:** `ProductDetailPage.jsx` (`handleShare`, line 790) only shares `window.location.href` via `navigator.share` / `navigator.clipboard`. `analytics.service.js` defines `resellerShare()`, which is never called in UI.
- **Expected Meesho-style behaviour:** Approved resellers see a **"Share & Earn"** / **"Share on WhatsApp"** action on product cards and `ProductDetailPage.jsx` that downloads/shares product images + clean description (with optional custom reseller price, stripping YOUNORA's wholesale price) via WhatsApp/social media.
- **What's missing or incorrect:** No reseller share modal, no WhatsApp `wa.me` deep-link with pre-formatted product copy, and no image-bundle download for WhatsApp statuses/groups.
- **Suggested solution:** Add a reseller share drawer on `ProductDetailPage.jsx` allowing resellers to copy formatted catalog text + custom selling price and share directly to WhatsApp (`wa.me`) or download product images.
- **Priority:** **P1**

---

### Area 3: Reseller-Specific Product Links & Order Attribution

#### Gap 3.1 — Dormant / Disconnected `ResellerShare` Attribution
- **Current implementation:** Backend provides `POST/GET/PATCH /api/v1/reseller/shares` and `GET /api/v1/store/share/:token` (`reseller.routes.js`, `storeProduct.routes.js`), and `CartContext.jsx` accepts `itemToAdd.shareToken`. However, `App.jsx` has no `/share/:token` route, `ProductDetailPage.jsx` does not parse `?ref=`/`shareToken`, and `storefront.service.js`'s `createResellerShare` / `listResellerShares` / `getPublicShare` are completely unused. Additionally, `checkout.service.js:244-250, 494-500` omits `resellerId` when constructing `resellerShareData`.
- **Expected Meesho-style behaviour:** Either (a) pure Meesho model where resellers place orders directly for their customers in checkout (making `ResellerShare` unnecessary), or (b) active affiliate link attribution where `?ref=`/`/share/:token` attributes customer self-checkouts to the reseller.
- **What's missing or incorrect:** Having half-wired legacy `ResellerShare` endpoints alongside Meesho-style checkout causes architectural confusion and dead service methods.
- **Suggested solution:** Decide whether affiliate links are needed; if not, deprecate `ResellerShare` UI/routes cleanly, or if needed, wire `/share/:token` in `App.jsx` and fix `resellerId` population in `checkout.service.js`.
- **Priority:** **P2**

---

### Area 4: Custom Selling Price & Margin Calculation

#### Gap 4.1 — `Product.maxResellerMarginPercent` Ignored by Pricing Engine
- **Current implementation:** `Product` schema (`product.model.js`) and CRM `ProductFormPage.jsx` expose `maxResellerMarginPercent` (0–100%). However, `calculatePriceBreakup` (`pricing.engine.js:407-425`) only reads `settings.reselling.marginLimitsByCategory` and `settings.reselling.defaultMaxMarginPercent`.
- **Expected Meesho-style behaviour:** Product-level max margin overrides (configured in CRM) should take precedence over category/global defaults.
- **What's missing or incorrect:** `checkout.service.js` and `pricing.engine.js` never pass or evaluate `product.maxResellerMarginPercent`.
- **Suggested solution:** Pass `maxResellerMarginPercent` on each item in `checkout.service.js` and apply it in `pricing.engine.js` Step 8 before falling back to category/global limits.
- **Priority:** **P1**

#### Gap 4.2 — `ResellingSheet.jsx` Missing Client-Side Margin Cap & MRP Guidance + `minMarginPaise` Schema Mismatch
- **Current implementation:** `ResellingSheet.jsx` only checks `currentFinalPaise > orderTotalPaise` client-side; it does not fetch `getResellerSettings()` to show/enforce `defaultMaxMarginPercent`, `minMarginPaise`, or MRP ceiling before hitting `POST /checkout/preview`. Also, `pricing.engine.js:432` checks `settings.reselling?.minMarginPaise` which does not exist in `settings.model.js` (only `marginLimitsByCategory[catId].minPaise` exists, and that field is never checked).
- **Expected Meesho-style behaviour:** Resellers should see the allowed min/max price range and MRP ceiling live inside `ResellingSheet.jsx`, and backend settings schema should match the pricing engine.
- **What's missing or incorrect:** Schema mismatch (`minMarginPaise`) and missing client-side guidance in `ResellingSheet.jsx`.
- **Suggested solution:** Add `minMarginPaise` to `settings.model.js` (and `ResellerSettingsPage.jsx`), and pass settings limits into `ResellingSheet.jsx` for instant inline feedback.
- **Priority:** **P1**

---

### Area 5: Margin Locking & Historical Order Pricing

#### Status: **Implemented** (No critical gap)
- `Order` (`order.model.js`) snapshots `items[].baseSellingPrice`, `items[].marginPerUnit`, `items[].resalePrice`, `pricing.finalPrice`, and `reselling.marginTotal` at checkout. Subsequent product price or margin-rule changes do not alter placed orders.

---

### Area 6: Customer Ordering & Checkout

#### Gap 6.1 — `DAILY_ORDER_CAP` Counts Cancelled & Expired Orders
- **Current implementation:** `checkout.service.js:454-457` enforces `dailyOrderCap` via `Order.countDocuments({ 'reselling.reseller': customerId, createdAt: { $gte: startOfTodayUtc } })`.
- **Expected Meesho-style behaviour:** Only active/confirmed orders (excluding `CANCELLED` and abandoned `PENDING_PAYMENT` orders) should count toward a reseller's daily order limit.
- **What's missing or incorrect:** Failed/cancelled attempts prematurely consume the reseller's daily quota.
- **Suggested solution:** Filter out `status: ORDER_STATUS.CANCELLED` (and expired `PENDING_PAYMENT`) in the `Order.countDocuments` query.
- **Priority:** **P2**

---

### Area 7: GST Calculation & Invoice Generation

#### Gap 7.1 — Wholesale Order GST vs Retail Invoice GST & Missing Credit Notes
- **Current implementation:** `pricing.engine.js` computes `Order.pricing.gstTotal` on wholesale `baseSellingPrice`. `invoice.service.js` (`RESELLING` invoice in `FINAL_PRICE` mode) recomputes GST backwards from `item.resalePrice` with `shippingFee = 0`. PDFs are streamed on-the-fly (`invoicePdf.js`), and cancellations/returns do not void `Invoice` docs or create credit notes.
- **Expected Meesho-style behaviour:** Clear tax accounting separation (reseller margin vs supplier GST) and automatic credit note generation on full/partial returns or cancellations.
- **What's missing or incorrect:** `Invoice` records remain active after cancellation/return, and the accounting rule for GST on reseller margin vs wholesale price should be explicitly verified with CA/tax compliance.
- **Suggested solution:** Add credit-note / voided status handling on `Invoice` when orders are cancelled or returned, and confirm whether `RESELLING` invoice should show `FINAL_PRICE` or `BASE_PRICE` per CA guidance.
- **Priority:** **P1**

---

### Area 8: Payment Processing (Prepaid & COD)

#### Gap 8.1 — Razorpay Webhook Does Not Clear Cart
- **Current implementation:** `payment.service.js` `verifyPayment` clears the customer's `Cart` (lines 156–166), whereas `handleWebhook` (`payment.captured`, lines 202–310) does **not** clear `Cart`.
- **Expected Meesho-style behaviour:** Cart should be cleared regardless of whether payment confirmation arrives via frontend `verifyPayment` or async Razorpay webhook.
- **What's missing or incorrect:** If a customer closes the browser right after paying via UPI/Razorpay, the webhook confirms the order but leaves items in their cart.
- **Suggested solution:** Clear `Cart` inside `handleWebhook` (`payment.captured`) when transitioning from `PENDING_PAYMENT` to `CONFIRMED`.
- **Priority:** **P1**

#### Gap 8.2 — Bigship `DELIVERED` COD Webhook Does Not Update `paidAmount` / `dueAmount`
- **Current implementation:** `shipping.service.js:592-604` sets `order.payment.status = 'COD_COLLECTED'` and `Payment.status = 'CAPTURED'` on `DELIVERED`, but never updates `order.paidAmount` or `order.dueAmount`.
- **Expected Meesho-style behaviour:** Once COD cash is collected on delivery, `order.paidAmount` should reflect the collected amount and `order.dueAmount` should become `0`.
- **What's missing or incorrect:** `order.dueAmount` remains non-zero on delivered COD orders, distorting order accounting and return refund checks.
- **Suggested solution:** Update `order.paidAmount` and `order.dueAmount = 0` inside `applyShipmentStatusToOrder` when marking `COD_COLLECTED`.
- **Priority:** **P0**

---

### Area 9: Order Lifecycle & Bigship Integration

#### Gap 9.1 — Bigship Receives Wholesale `grandTotal` Instead of `codCollectAmount` / `finalPrice`
- **Current implementation:** `createForwardShipmentHandler` (`apps/backend/src/modules/shipping/jobs/createShipment.job.js:114-117`) computes `codAmount = order.pricing.codCollectAmount || order.pricing.grandTotal` and passes it to `BigshipProvider.createShipment`. However, `BigshipProvider.createShipment` (`bigship.provider.js:230`) ignores `_codAmount`, and `buildDomesticB2CCreateOrderPayload` (`mapper.js:136, 155-189`) hardcodes `item.sellingPrice` and `order.pricing.grandTotal` for `MasterOrderInvoiceAmount` and `collectableAmount`.
- **Expected Meesho-style behaviour:** For COD reseller orders, Bigship **must** collect `codCollectAmount` (`reseller.finalPrice - payableNow`), and invoice amount on the AWB/shipment should reflect `finalPrice` (or `codCollectAmount`), never the wholesale price when a reseller margin exists.
- **What's missing or incorrect:** Couriers will collect the wholesale amount instead of the customer's `finalPrice` (causing short collection and wrong reseller margin), and will ignore any COD advance already paid online.
- **Suggested solution:** Pass `codAmount` through `BigshipProvider.createShipment` into `buildDomesticB2CCreateOrderPayload`, and use `order.pricing.codCollectAmount` for `collectableAmount` and `item.resalePrice || item.sellingPrice` / `order.pricing.finalPrice || order.pricing.grandTotal` for reseller shipments.
- **Priority:** **P0**

#### Gap 9.2 — `CREATE_FORWARD_SHIPMENT` Enqueued Before Online Payment Capture
- **Current implementation:** `checkout.service.js:795-803` enqueues `CREATE_FORWARD_SHIPMENT` immediately in `placeOrder`, even when `requiresOnlinePayment === true` (`status: 'PENDING_PAYMENT'`).
- **Expected Meesho-style behaviour:** Shipments should only be created in Bigship **after** payment is confirmed (`CONFIRMED`), never for unpaid/abandoned online checkouts.
- **What's missing or incorrect:** Unpaid orders can generate live draft orders in Bigship.
- **Suggested solution:** Remove the `CREATE_FORWARD_SHIPMENT` enqueue from `placeOrder` when `requiresOnlinePayment` is true (it is already enqueued in `verifyPayment` and `handleWebhook` upon capture).
- **Priority:** **P0**

#### Gap 9.3 — `schedulePickup` Is a Stub & Cancellations Do Not Cancel Bigship Shipments
- **Current implementation:** `BigshipProvider.schedulePickup` (`bigship.provider.js:340-346`) returns a mock timestamp without calling Bigship. Neither `orderService._handleOrderCancellation` nor `paymentService.expirePendingOrders` calls `shippingService.cancelShipment`.
- **Expected Meesho-style behaviour:** Cancelling an order before dispatch should cancel its Bigship shipment, and `schedulePickup` should integrate with Bigship's pickup API (or be clearly disabled if Bigship auto-schedules on `place-order`).
- **What's missing or incorrect:** Orphaned active shipments remain in Bigship after order cancellation.
- **Suggested solution:** Call `shippingService.cancelShipment` inside `_handleOrderCancellation` (and `expirePendingOrders`) when an active `Shipment` exists.
- **Priority:** **P1**

---

### Area 10: Reseller Wallet, Pending Earnings & Available Balance

#### Status: **Implemented** (with minor UX gap)
- `WalletTransaction` ledger, `getWalletBalances`, and `releaseHolds.job.js` (`PENDING` -> `AVAILABLE` after `holdDays`) are implemented.
- **Minor Gap (`ResellerLayout.jsx` & `ResellerWalletPage.jsx`):** UI FAQ/validation copy hardcodes `7-day hold` and `₹500` min payout instead of reading `GET /api/v1/reseller/settings` (`holdDays`, `minPayout`). **Priority: P2**.

---

### Area 11: Withdrawal Requests & Admin Approval

#### Gap 11.1 — Broken Concurrency Lock (`_payoutLockAt`) & Missing DB Transactions
- **Current implementation:** `reseller.service.js:969-971, 1026` uses `_payoutLockAt` on `Customer` to prevent concurrent payout requests, but `_payoutLockAt` is **not** defined in `customer.model.js`, so Mongoose `strict: true` strips it. `requestPayout`, `markPayoutPaid`, `rejectPayout`, and `adjustWallet` also run without Mongoose transactions.
- **Expected Meesho-style behaviour:** Concurrent payout clicks must be atomically blocked, and payout/wallet state transitions must run inside MongoDB transactions.
- **What's missing or incorrect:** Double-click / race-condition requests could create duplicate `PayoutRequest` documents before the first is committed.
- **Suggested solution:** Add `_payoutLockAt` (Date) to `customerSchema` and wrap `requestPayout`, `markPayoutPaid`, and `adjustWallet` in Mongoose sessions/transactions.
- **Priority:** **P0**

#### Gap 11.2 — Payout Status String Mismatch in Storefront (`PROCESSED` vs `PAID`)
- **Current implementation:** `ResellerWalletPage.jsx:100` checks `status === 'PROCESSED'`, while `PayoutRequest` schema (`PAYOUT_STATUS`) and CRM `PayoutListPage.jsx` use `'PAID'`.
- **Expected Meesho-style behaviour:** Storefront wallet payout history should accurately badge and filter `'PAID'` payouts.
- **What's missing or incorrect:** Paid payouts do not match the `'PROCESSED'` UI check.
- **Suggested solution:** Update `ResellerWalletPage.jsx` to use `'PAID'` (aligned with `@younora/shared-constants` `PAYOUT_STATUS.PAID`).
- **Priority:** **P1**

---

### Area 12: Cancellation, Returns, Refunds & RTO

#### Gap 12.1 — Return Proration Caps at `grandTotal` Instead of `paidAmount` & Breaks Partial-Qty Returns
- **Current implementation:** `returnProration.js:82` sets `orderTotalPaid = order.pricing?.grandTotal ?? 0` instead of `order.paidAmount`. `manualReturn.service.js:108, 136` compares `totalRefundedOnPayment` against `grandTotal`. Line `178` sets `orderItem.itemStatus = 'RETURNED'` even when returning 1 of N units, and `returnProration.js` does not track `alreadyReturnedQty` per line.
- **Expected Meesho-style behaviour:** Refunds must never exceed actual `paidAmount` collected from the buyer/reseller; partial-quantity returns must track remaining returnable qty per line item; and `order.paidAmount`/`dueAmount` must update after refund.
- **What's missing or incorrect:** An admin recording a return on an unpaid COD order can trigger a Razorpay refund or over-refund, and partial-qty returns lock the entire line item or allow duplicate returns.
- **Suggested solution:** Cap proration at `order.paidAmount`, track `returnedQty` per `Order.items[]`, update `paidAmount`/`dueAmount` on `Order`, and wrap `createManualReturn` in a Mongoose transaction.
- **Priority:** **P0**

#### Gap 12.2 — `expirePendingOrders` Does Not Reset `reselling.marginStatus`
- **Current implementation:** `payment.service.js:427-482` marks expired `PENDING_PAYMENT` orders `CANCELLED` without setting `order.reselling.marginStatus = 'CANCELLED'`.
- **Expected Meesho-style behaviour:** Expired reseller orders should cleanly mark `marginStatus = 'CANCELLED'`.
- **What's missing or incorrect:** Expired reseller orders retain `marginStatus = 'PENDING'` or `'OFFLINE'`.
- **Suggested solution:** Set `order.reselling.marginStatus = 'CANCELLED'` inside `expirePendingOrders()`.
- **Priority:** **P2**

---

### Area 13: Automatic Margin Reversal & Wallet Adjustments

#### Status: **Implemented (with transaction caveat)**
- `resellerService.reverseMargin` (`reseller.service.js`) reverses `PENDING` `WalletTransaction` earnings on cancellation/RTO/return, and creates `EARNING_RETURN` (`AVAILABLE`) debits if earnings were already released.
- **Minor Gap:** `WALLET_TRANSACTION_TYPE.EARNING_CANCEL` is unused, and `reverseMargin` + `createManualReturn` do not run inside a Mongoose transaction. **Priority: P1**.

---

### Area 14: Reseller Notifications & Order Updates

#### Gap 14.1 — Missing Notification Templates & Broken `RESELLER_APPROVED` Deep Link
- **Current implementation:** `apps/backend/src/modules/notifications/templates/templates.js` only defines `RESELLER_APPROVED` (with `deepLink: '/reseller/dashboard'`, whereas `App.jsx` mounts `ResellerDashboardPage` at `/reseller`) and `PAYOUT_PAID` (`deepLink: '/reseller/wallet'`). Events like `RESELLER_EARNING_AVAILABLE` (published in `releaseHolds.job.js`) have **no** template, so `renderTemplate` returns `null`. No templates exist for `RESELLER_REJECTED`, `RESELLER_SUSPENDED`, `PAYOUT_REQUESTED`, `PAYOUT_REJECTED`, or margin reversals.
- **Expected Meesho-style behaviour:** Resellers receive timely in-app/WhatsApp/email notifications when earnings become available, payouts are approved/paid/rejected, or margins are reversed on RTO/returns, with working deep links.
- **What's missing or incorrect:** `RESELLER_EARNING_AVAILABLE` silently drops at `renderTemplate`, and `RESELLER_APPROVED` links to a non-existent `/reseller/dashboard` route.
- **Suggested solution:** Fix `RESELLER_APPROVED` `deepLink` to `'/reseller'` (or add a `/reseller/dashboard` route alias in `App.jsx`), and add templates for `RESELLER_EARNING_AVAILABLE`, `PAYOUT_REJECTED`, `RESELLER_REJECTED`, and margin reversals.
- **Priority:** **P1**

---

### Area 15: Admin/CRM Reseller Management & Reporting

#### Status: **Implemented**
- `ResellersHubPage.jsx`, `ResellerDetailPage.jsx`, `PayoutListPage.jsx` (with CSV export), `ResellerOrderListPage.jsx`, `ResellerInvoiceListPage.jsx`, and `ResellerSettingsPage.jsx` are all implemented and wired to `/api/v1/admin/*`.
- **Minor Gap:** `Customer.resellerStats` (`totalOrders`, `deliveredOrders`, `lifetimeMarginPaise`) is defined on `customer.model.js` but never updated or displayed. **Priority: P2**.

---

## 4. Prioritized Remediation Roadmap & File Map

### P0 — Critical Financial & Fulfillment Fixes (Must Fix Before Production Scaling)
1. **Bigship COD Collectable Amount (`apps/backend/src/modules/shipping/providers/bigship/bigship.provider.js`, `mapper.js`)**: Pass `codAmount` (`codCollectAmount`) and use `resalePrice`/`finalPrice` on reseller shipments.
2. **Premature Shipment Job (`apps/backend/src/modules/checkout/checkout.service.js`)**: Do not enqueue `CREATE_FORWARD_SHIPMENT` for `PENDING_PAYMENT` online orders.
3. **COD Delivery `paidAmount`/`dueAmount` Sync (`apps/backend/src/modules/shipping/shipping.service.js`)**: Update `order.paidAmount` and `order.dueAmount = 0` on `COD_COLLECTED`.
4. **Customer KYC Submission (`apps/backend/src/modules/reselling/reseller.service.js`, `apps/storefront/src/pages/reseller/ResellerWalletPage.jsx`)**: Allow resellers to submit PAN/KYC so payouts are reachable without manual DB/CRM intervention.
5. **Payout Concurrency Lock & Transactions (`apps/backend/src/modules/users/models/customer.model.js`, `reseller.service.js`)**: Add `_payoutLockAt` to `customerSchema` and wrap payout/wallet/checkout/return mutations in Mongoose transactions.
6. **Manual Return Proration & Partial-Qty Bug (`apps/backend/src/modules/manualReturns/returnProration.js`, `manualReturn.service.js`)**: Cap refunds at `paidAmount`, track `returnedQty` per item, and update `paidAmount`/`dueAmount`.

### P1 — High-Priority Meesho UX & Consistency Fixes
1. **WhatsApp / Social Catalog Sharing (`apps/storefront/src/pages/ProductDetailPage.jsx`)**: Add Meesho-style "Share & Earn" WhatsApp share + image download.
2. **Product-Level `maxResellerMarginPercent` & `minMarginPaise` (`apps/backend/src/modules/pricing/pricing.engine.js`, `settings.model.js`, `apps/storefront/src/components/checkout/ResellingSheet.jsx`)**: Enforce product-level caps and show live min/max/MRP bounds in `ResellingSheet.jsx`.
3. **Payout Status UI Mismatch (`apps/storefront/src/pages/reseller/ResellerWalletPage.jsx`)**: Fix `'PROCESSED'` -> `'PAID'`.
4. **Webhook Cart Clear & Cancellation Shipment Cleanup (`apps/backend/src/modules/payments/payment.service.js`, `orders/order.service.js`)**: Clear cart in `handleWebhook`; cancel Bigship shipment and void/credit-note `Invoice` on cancellation/return.
5. **Reseller Notifications (`apps/backend/src/modules/notifications/templates/templates.js`)**: Fix `/reseller/dashboard` -> `/reseller` deep link and add `RESELLER_EARNING_AVAILABLE` / `PAYOUT_REJECTED` templates.

### P2 — Cleanup & Polish
1. Dynamic `holdDays` & `minPayout` in `ResellerLayout.jsx` / `ResellerWalletPage.jsx` via `GET /reseller/settings`.
2. Exclude `CANCELLED` / expired orders from `DAILY_ORDER_CAP` in `checkout.service.js`.
3. Enforce `settings.reselling.enabled` in `activateReseller` / `applyForReseller`.
4. Clean up or wire dormant `ResellerShare` UI/routes, `Customer.resellerStats`, and `EARNING_CANCEL`.
