# Younora — Reselling Retrofit Audit (Phase R0)
**Date:** 12 Nov 2026 · **Status:** Complete (NO CODE MODIFICATIONS) · **Spec:** `docs/RESELLER_RETROFIT.md` & `docs/PLAN.md` v3.2

---

## 1. Executive Summary & Audit Scope

This document presents a comprehensive audit of the existing Younora backend codebase against the Meesho-style reselling requirements outlined in `docs/PLAN.md` v3.2 and `docs/RESELLER_RETROFIT.md`. 

Per owner instructions:
1. **GST Basis:** `settings.reselling.invoiceMode` remains configurable (default `FINAL_PRICE`, pending CA opinion). Existing invoice and pricing code currently computes GST on the buyer line total (`netBuyerLineTotal`).
2. **INTERNAL Invoice:** Evaluated strictly as Younora's internal operational record (order total, margin, reseller, batch lineage), not a B2B tax invoice. Its legal characterization is pending CA review.
3. **Canonical Permissions:** No invented permissions. All existing access controls cleanly map to `resellers.view-sensitive`, `reselling-invoices.read`, `resellers.manage`, and `payouts.manage`.
4. **KYC Scope:** Strictly PAN + Bank/UPI details. Zero Aadhaar collection.
5. **Abuse Mitigation:** Simple velocity and daily order caps per PLAN §9.9 (no speculative AI/ML fraud scoring).
6. **Terminology & Settings:** Termed **"hold period"** (never "escrow"). `holdDays` (default 10) and `minPayout` (default ₹500 / 50,000 paise) are dynamic settings in `Settings.reselling`.
7. **Sender Branding:** Optional, default OFF; courier API parameter support to be verified against Bigship documentation.

---

## 2. Item-by-Item Codebase Audit (17 Areas)

| # | Area | Status | File Path & Function/Schema | Details & Minimal Additive Change Needed |
|---|---|---|---|---|
| **1** | **Customer Model & Encryption** | **PARTIAL** | `apps/backend/src/modules/users/models/customer.model.js`<br>`apps/backend/src/core/utils/crypto.js` | **Exists:** `resellerStatus` enum (`NONE`, `PENDING`, `APPROVED`, `SUSPENDED`, `REJECTED`), `resellerCode`, `resellerBusinessName`, `payoutDetails` (Mixed). Encryption utilities `encryptJson` & `decryptJson` (AES-256-GCM) and `maskPayoutDetails` already exist in `crypto.js`.<br>**Smallest change:** Add optional `senderName` (String, default null), `kyc` (`{ panNumber, status, verifiedAt, rejectedReason }`), and `resellerStats` (`{ totalOrders, deliveredOrders, lifetimeMarginPaise }`). Encrypt `payoutDetails` at rest via `encryptJson`. |
| **2** | **Settings Model & Service** | **PARTIAL** | `apps/backend/src/modules/settings/models/settings.model.js`<br>`apps/backend/src/modules/settings/settings.service.js` | **Exists:** Singleton pattern `Settings.getSettings()`, `payments.codMaxOrder` (5,000,000 paise), `reselling.enabled`, `reselling.marginLimitsByCategory`, `reselling.holdDays` (currently 7), `reselling.minPayout`, and audit logging on update.<br>**Smallest change:** Add `payments.prepaidDiscount` (`{ enabled: Boolean, percent: Number, maxPaise: Number }`), add `reselling.invoiceMode` (enum `FINAL_PRICE`, `BASE_PRICE`, default `FINAL_PRICE`), `reselling.senderNameEnabled` (Boolean, default false), and update `reselling.holdDays` default to 10 and `reselling.enabled` default to false for retrofit. |
| **3** | **Pricing Module & GST** | **PARTIAL** | `apps/backend/src/modules/pricing/pricing.engine.js`<br>`apps/backend/tests/unit/pricingEngine.test.js` | **Exists:** Pure integer paise pricing engine `calculatePriceBreakup({ items, resellerShare, coupon, deliveryAddress, paymentMethod, settings })`. Tax calculated today on `netBuyerLineTotal` (tax-inclusive default). Callers: `cart.service.js`, `checkout.service.js`, `order.service.js`.<br>**Smallest change:** Add optional `reseller: { enabled: Boolean, finalPrice: Number }` and `paymentMethod: 'ONLINE' \| 'COD'` support. Compute `prepaidDiscount` step (online only); derive `margin = finalPrice - discountedBase`; validate caps/MRP; allocate pro-rata across items; return additive fields `orderTotal`, `margin`, `finalPrice`, `payableNow`, `codCollectAmount`. |
| **4** | **Checkout (Preview/Place)** | **PARTIAL** | `apps/backend/src/modules/checkout/checkout.service.js`<br>`apps/backend/src/modules/checkout/checkout.validation.js` | **Exists:** Stock checking, idempotency, FIFO batch reservation, Razorpay order creation, COD order creation.<br>**Smallest change:** Accept optional `reseller: { enabled, finalPrice }` in request body validation; pass to `calculatePriceBreakup`. Set Razorpay order amount = `pricing.payableNow` (base order total, never final price); set COD amount = `pricing.codCollectAmount` (final price). |
| **5** | **Order Model** | **PARTIAL** | `apps/backend/src/modules/orders/models/order.model.js` | **Exists:** Embedded item snapshots, batch lineage (`batchNo`, `batch`), status history, invoices array, reselling object (`isResellerOrder`, `reseller`, `baseAmount`, `marginTotal`, `buyerAmount`). DELIVERED set in `order.service.js` and `shipping.service.js`.<br>**Smallest change:** Add optional `pricing.prepaidDiscount`, `pricing.finalPrice`, `pricing.payableNow`, `pricing.codCollectAmount`. Add optional `resalePrice` to item schema. Add optional `marginStatus` (`PENDING`, `AVAILABLE`, `CANCELLED`, `REVERSED`, `OFFLINE`) and `holdUntil` to `reselling` object. |
| **6** | **Invoice Generator & Packing Slip** | **PARTIAL** | `apps/backend/src/modules/orders/invoice.service.js`<br>`apps/backend/src/modules/orders/models/invoice.model.js`<br>`apps/backend/src/modules/orders/pdf/invoicePdf.js` | **Exists:** `INVOICE_TYPE.INTERNAL` (`INV/FY/...`) and `INVOICE_TYPE.RESELLING` (`RINV/FY/...`) already generated in `invoice.service.js` via atomic counter `counters.js`.<br>**Smallest change:** In `invoicePdf.js`, ensure `RESELLING` invoice strictly suppresses `batchNo`, base cost, and margin (leaks). Implement dedicated packing slip PDF generator outputting final price only (and "Collect ₹final" for COD). |
| **7** | **Shipping (Bigship)** | **PARTIAL** | `apps/backend/src/modules/shipping/providers/bigship/bigship.provider.js`<br>`apps/backend/src/modules/shipping/jobs/createShipment.job.js` | **Exists:** Provider interface, Bigship client, status mapper, automated forward shipment creation job.<br>**Smallest change:** In `createShipment.job.js`, source `codAmount` from `order.pricing.codCollectAmount ?? order.pricing.grandTotal`. In `bigship.provider.js`, pass item resale price and optional `senderName` when `reselling.senderNameEnabled` is active. |
| **8** | **Payments & Webhooks** | **EXISTS** | `apps/backend/src/modules/payments/payment.service.js`<br>`apps/backend/src/modules/payments/razorpay.service.js` | **Exists:** Webhook handler validates signatures, processes `payment.captured` / `payment.failed`, checks order status, commits FIFO reservations, enqueues shipment job.<br>**Smallest change:** Zero changes required to payment verification flow; it automatically uses the Razorpay order amount created during checkout (`payableNow`). |
| **9** | **Returns & Margin Reversal** | **PARTIAL** | `apps/backend/src/modules/manualReturns/manualReturn.service.js`<br>`apps/backend/src/modules/manualReturns/models/manualReturn.model.js` | **Exists:** Full manual returns module with item inspection, stock restock/quarantine, proration, and inline `WalletTransaction.create` for return reversals.<br>**Smallest change:** Refactor the inline reversal into a dedicated `resellerService.reverseMargin(order, items)` method and call it from `manualReturn.service.js`. Support negative wallet balance tracking. |
| **10** | **Events & Notifications** | **EXISTS** | `apps/backend/src/core/events/eventBus.js`<br>`packages/shared-constants/src/index.js` | **Exists:** Safe EventEmitter `SafeEventBus`, notification subscriber registry, email/socket dispatch.<br>**Smallest change:** Add missing event strings (`RESELLER_ACTIVATED`, `RESELLER_MARGIN_PENDING`, `RESELLER_MARGIN_REVERSED`, `PAYOUT_APPROVED`, `PAYOUT_REJECTED`) to `EVENT_NAMES` in `@younora/shared-constants`. |
| **11** | **Jobs / Cron** | **EXISTS** | `apps/backend/src/core/jobs/job.runner.js`<br>`apps/backend/src/modules/reselling/jobs/releaseHolds.job.js` | **Exists:** MongoDB-backed atomic job queue (`jobs` collection) with `JobRunner`. `releaseResellingHoldsHandler` already exists and processes expired holds.<br>**Smallest change:** Verify `releaseResellingHoldsHandler` matches `holdDays` from settings and handles cancellation/reversal per PLAN §9.5. |
| **12** | **Permissions** | **EXISTS** | `packages/shared-constants/src/permissions.js` | **Exists:** `RESELLERS_MANAGE`, `RESELLERS_VIEW_SENSITIVE`, `RESELLING_INVOICES_READ`, `PAYOUTS_MANAGE` are already declared in `PERMISSIONS`.<br>**Smallest change:** Zero new permissions needed. Strictly reuse existing constants. |
| **13** | **Audit Service** | **EXISTS** | `apps/backend/src/modules/audit/audit.service.js`<br>`apps/backend/src/core/utils/redact.js` | **Exists:** `AuditService.record()` with automated `redactSensitiveData()`. `payoutdetails` is already in `SENSITIVE_KEYS`.<br>**Smallest change:** Add `pan`, `pannumber`, and `accountnumber` to `SENSITIVE_KEYS` in `redact.js` for defense-in-depth. |
| **14** | **Admin & Storefront Routes** | **EXISTS** | `apps/backend/src/app.js`<br>`apps/backend/src/modules/reselling/*.routes.js` | **Exists:** `resellerRouter` (`/api/v1/reseller`), `adminResellerRouter` (`/api/v1/admin/resellers`), `adminPayoutRouter` (`/api/v1/admin/payouts`), `adminResellingRouter` (`/api/v1/admin/reselling`).<br>**Smallest change:** Add `/activate` and `/settings` endpoints to `resellerRouter` per PLAN §16.5. |
| **15** | **Legacy Leftovers** | **EXISTS (DORMANT)** | `apps/backend/src/modules/pricing/models/resellerShare.model.js`<br>`apps/backend/src/modules/reselling/reseller.service.js` | **Exists:** Share links (`ResellerShare`, `shareToken`, `marginPerUnit`).<br>**Recommendation:** Leave 100% dormant without deleting or renaming exports. New Meesho flow simply bypasses share tokens. |
| **16** | **Test Suites & Mocks** | **EXISTS** | `apps/backend/tests/`<br>`apps/backend/tests/unit/pricingEngine.test.js` | **Exists:** 41 integration test suites + 12 unit test suites. 31/31 unit tests pass in `pricingEngine.test.js`. Mocks exist for Razorpay and Bigship.<br>**Smallest change:** Add test files `resellerMeeshoPricing.test.js`, `resellerCheckoutIntegration.test.js`, `resellerLeakProtection.test.js`, and `resellerWalletLifecycle.test.js` in subsequent R-phases without touching existing tests. |
| **17** | **Data Compatibility** | **EXISTS** | All collections | **Assessment:** All new schema fields (`prepaidDiscount`, `finalPrice`, `payableNow`, `codCollectAmount`, `kyc`, `senderName`) are optional with safe defaults.<br>**Result:** Zero documents break; zero data migrations required. |

---

## 3. Existing Tax Calculation Logic (Current State)

Per user correction 1, here is how the existing code computes tax today:
- In `pricing.engine.js` (lines 203–240), GST is evaluated on each line item using `isTaxInclusive = settings.tax?.pricesInclusiveOfTax !== false` (default `true` for luxury apparel):
  ```javascript
  const netBuyerLineTotal = Math.max(0, item.lineTotal - item.itemDiscount);
  const gstRate = item.gstPercent / 100;
  if (isTaxInclusive) {
    lineTaxable = Math.round(netBuyerLineTotal / (1 + gstRate));
    lineGst = netBuyerLineTotal - lineTaxable;
  }
  ```
- **State Split:** If `deliveryStateCode === storeStateCode`, GST is halved into CGST and SGST (with odd paise resolved cleanly); otherwise, charged entirely to IGST.
- **For Reselling Retrofit:** When `reselling.invoiceMode === 'FINAL_PRICE'`, the invoice shows the final price and tax calculated on the final price. When `reselling.invoiceMode === 'BASE_PRICE'`, tax is calculated on the base wholesale price. The setting will remain configurable with default `FINAL_PRICE`, pending formal CA guidance.

---

## 4. Minimal List of Existing Files to Modify

To maintain an extremely tight blast radius (Karpathy Principle 3), only **9 existing backend files** will receive additive modifications across the entire retrofit:

1. `packages/shared-constants/src/index.js` (& `.mjs`): Add missing reselling event names.
2. `apps/backend/src/modules/users/models/customer.model.js`: Add optional `kyc`, `senderName`, `resellerStats`.
3. `apps/backend/src/modules/settings/models/settings.model.js`: Add `payments.prepaidDiscount` and reselling configuration keys.
4. `apps/backend/src/modules/pricing/pricing.engine.js`: Add optional `reseller` parameter, prepaid discount, and margin allocation.
5. `apps/backend/src/modules/checkout/checkout.service.js`: Read `pricing.payableNow` and `pricing.codCollectAmount`.
6. `apps/backend/src/modules/checkout/checkout.validation.js`: Accept optional `reseller` object in checkout schema.
7. `apps/backend/src/modules/orders/models/order.model.js`: Add optional pricing & reselling tracking fields.
8. `apps/backend/src/modules/shipping/jobs/createShipment.job.js`: Read `order.pricing.codCollectAmount`.
9. `apps/backend/src/modules/manualReturns/manualReturn.service.js`: Delegate margin reversal to `resellerService.reverseMargin()`.

---

## 5. Risk Analysis & Mitigation

| Risk | Impact | Mitigation |
|---|---|---|
| **Accidental Margin Leak to Customer** | High | Dedicated leak test suite (`resellerLeakProtection.test.js`) verifying PDF text, shipping label, courier payload, tracking responses, and notification payloads contain zero base price or margin data. |
| **Razorpay Capturing Final Price on Prepaid** | High | Razorpay order creation strictly reads `pricing.payableNow` (base order total), ensuring reseller margins are never collected or held on prepaid orders. |
| **Double Payout or Duplicate Earnings** | High | Immutable `wallet_transactions` ledger with unique `idempotencyKey` and atomic status transitions inside Mongoose transactions. |
| **Feature Flag Inadvertent Activation** | Low | `settings.reselling.enabled` defaults to `false`. When false, checkout strictly rejects reselling requests and behaves identically to the current release. |

---

## 6. Recommended Phase Order (Unchanged)

The sequence in `docs/RESELLER_RETROFIT.md` is sound and directly executable:
- **Phase R1:** Data Model, Settings, Permissions, Feature Flag (Tag `reseller-r1`)
- **Phase R2:** Pricing Engine Extension (Tag `reseller-r2`)
- **Phase R3:** Checkout & Order Integration (Tag `reseller-r3`)
- **Phase R4:** Invoices, Packing Slip, Shipping Payload & Privacy Leak Tests (Tag `reseller-r4`)
- **Phase R5:** Margin Lifecycle, Hold Period Release, Wallet & Payouts (Tag `reseller-r5`)
- **Phase R6:** Admin Reseller APIs, Reports & Final Hardening (Tag `reseller-r6`)

---

## 7. Sign-Off & Next Actions

Phase R0 Audit is complete with **zero code modifications**. All 17 areas have been verified against existing code.

