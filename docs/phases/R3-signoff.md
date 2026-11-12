# Younora — Phase R3 Sign-Off: Checkout & Order Integration

**Date:** 12 Nov 2026  
**Status:** Signed Off  
**Tag:** `reseller-r3`  
**Spec Reference:** `docs/RESELLER_RETROFIT.md` §4 (Phase R3) & `docs/PLAN.md` v3.2 §8.1, §8.3, §9.9  

---

## 1. Scope & Implementation Summary

Phase R3 extends checkout preview, checkout placement, order persistence, and reseller activation to support Meesho-style reselling workflows:

### A. Checkout Preview & Placement Extension
- **Validation (`order.validation.js`):**
  - Added `checkoutResellerSchema`: `{ enabled: boolean, finalPrice?: integer paise }`.
  - Added optional `reseller` field to `checkoutPreviewSchema` and `checkoutPlaceSchema`.
  - Enforced client-provided `finalPrice` only; all margins and taxes are recalculated server-authoritatively.
- **Preview Endpoint (`POST /api/v1/checkout/preview`):**
  - Authenticated customer verification (`resellerStatus === 'APPROVED'`).
  - Calls `calculatePriceBreakup` with `resellerInput`, returning derived margin, `payableNow`, `codCollectAmount`, and per-line `resalePrice`.
- **Order Placement (`POST /api/v1/checkout/place`):**
  - **Online Payment:**
    - Creates Razorpay order for `pricing.payableNow` (base wholesale total, e.g. ₹360). Final customer price (e.g. ₹500) is **NEVER** charged to the reseller.
    - Sets `order.reselling.marginStatus = 'OFFLINE'`.
  - **COD Payment:**
    - Creates COD payment record for `pricing.codCollectAmount` (final customer price, e.g. ₹500) for courier collection.
    - Sets `order.reselling.marginStatus = 'PENDING'`.
  - **Order Snapshots & Persisted Fields:**
    - Persists `order.pricing.prepaidDiscount`, `order.pricing.finalPrice`, `order.pricing.payableNow`, `order.pricing.codCollectAmount`.
    - Persists `order.reselling`: `isResellerOrder: true`, `reseller: customerId`, `baseAmount`, `marginTotal`, `buyerAmount`, `marginStatus`, `holdUntil: null`.
    - Persists per-item `resalePrice` snapshot on each allocated batch line item.
  - **End-Customer Details:**
    - Recipient details are extracted directly from `shippingAddress` (buyer name, phone, line1, pincode).
  - **Abuse Prevention:**
    - Enforces daily reselling order cap (`settings.reselling.dailyOrderCap`, default 30) evaluated at IST midnight boundary. Throws `429 Too Many Requests` when exceeded.
  - **Idempotency & FIFO Reservation:**
    - Unbroken idempotency deduplication (`idempotencyKey`).
    - FIFO batch allocation and release compensation untouched.

### B. Public Reseller Settings & Customer Activation Endpoints
- **Public Settings (`GET /api/v1/reseller/settings`):**
  - Returns public configuration (`enabled`, `invoiceMode`, `senderNameEnabled`, `dailyOrderCap`, `holdDays`, `minPayout`, `defaultMaxMarginPercent`, `prepaidDiscount`).
  - Zero sensitive database secrets or internal cost figures exposed.
- **Customer Activation (`POST /api/v1/reseller/activate`):**
  - Customer-authenticated endpoint to activate reselling privileges.
  - Generates unique sequential `resellerCode` (`RSL-YYMM-XXXX`) using atomic counters.
  - Updates `customer.resellerStatus = 'APPROVED'` and optional `senderName`.
  - Publishes `EVENT_NAMES.RESELLER_ACTIVATED` event.

---

## 2. Test Verification

- **New Integration Test Suite (`resellerCheckoutIntegration.test.js`):** **13/13 passing**
  1. `GET /api/v1/reseller/settings`: Returns public settings without authentication.
  2. `POST /api/v1/reseller/activate`: Activates customer as reseller with unique `RSL-YYMM-XXXX` code.
  3. `POST /api/v1/checkout/preview (ONLINE)`: Computes 10% prepaid discount, payableNow = ₹360, derived margin = ₹140.
  4. `POST /api/v1/checkout/preview (COD)`: Computes zero prepaid discount, codCollectAmount = ₹500, derived margin = ₹100.
  5. `POST /api/v1/checkout/place (ONLINE)`: Razorpay order created for ₹360 (payableNow); order persists `marginStatus = 'OFFLINE'`, item `resalePrice = 50000`.
  6. `POST /api/v1/checkout/place (COD)`: COD Payment created for ₹500 (codCollectAmount); order persists `marginStatus = 'PENDING'`, item `resalePrice = 50000`.
  7. Rejects reselling order from unapproved customer (400 Bad Request).
  8. Rejects guest checkout attempting reselling (400 Bad Request).
  9. Rejects reselling order when final price is lower than order total (400 Bad Request).
  10. Rejects reselling order when final price exceeds cumulative MRP (400 Bad Request).
  11. Enforces daily reselling order cap (429 Too Many Requests).
  12. Deduplicates double-submit with same `idempotencyKey` without duplicate billing or stock reservation.
  13. Keeps standard non-reseller orders completely unchanged (`isResellerOrder: false`, `marginStatus: 'NONE'`, null `resalePrice`).
- **Regression Suite (`checkoutAndOrders.test.js`):** **5/5 passing**
- **Pure Unit Tests:** **91/91 passing** across 7 test suites (`resellerMeeshoPricing`, `pricingEngine`, `resellerR1Schema`, `error`, `env`, `sku`, `slug`).
- **CRM Vitest Suite:** **19/19 passing** (`npm run test:crm`).
- **Storefront Vitest Suite:** **3/3 passing** (`npm run test:storefront`).
- **ESLint Code Quality:** **0 errors, 0 warnings** (`npm run lint`).

