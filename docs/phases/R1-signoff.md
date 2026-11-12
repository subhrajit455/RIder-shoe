# Younora — Phase R1 Sign-Off: Data Model, Settings, Permissions & Feature Flag

**Date:** 12 Nov 2026  
**Status:** Signed Off  
**Tag:** `reseller-r1`  
**Spec Reference:** `docs/RESELLER_RETROFIT.md` §4 (Phase R1) & `docs/PLAN.md` v3.2  

---

## 1. Scope & Implementation Summary

Phase R1 introduces all foundational data schemas, configuration keys, audit sanitization, and event constants required for the Meesho-style reselling retrofit. All modifications are strictly additive with safe defaults. With the feature flag `settings.reselling.enabled = false`, existing endpoints and flows behave identically to the baseline.

### A. Customer Model (`apps/backend/src/modules/users/models/customer.model.js`)
- Added optional `senderName` (`{ type: String, trim: true, default: null }`).
- Added optional `kyc` subdocument (strictly PAN + Bank/UPI, zero Aadhaar):
  ```javascript
  kyc: {
    panNumber: { type: String, trim: true, uppercase: true, default: null },
    status: {
      type: String,
      enum: ['NOT_SUBMITTED', 'PENDING', 'VERIFIED', 'REJECTED'],
      default: 'NOT_SUBMITTED',
    },
    submittedAt: { type: Date, default: null },
    verifiedAt: { type: Date, default: null },
    rejectedReason: { type: String, trim: true, default: null },
  }
  ```
- Added optional `resellerStats` subdocument:
  ```javascript
  resellerStats: {
    totalOrders: { type: Number, default: 0 },
    deliveredOrders: { type: Number, default: 0 },
    lifetimeMarginPaise: { type: Number, default: 0 },
  }
  ```

### B. Settings Model & Service (`apps/backend/src/modules/settings/`)
- Added `payments.prepaidDiscount` (`{ enabled: Boolean, percent: Number, maxPaise: Number }`).
- Configured `reselling` settings with conservative retrofit defaults:
  - `enabled`: defaults to `false` (Non-negotiable retrofit rule 2).
  - `invoiceMode`: enum `['FINAL_PRICE', 'BASE_PRICE']`, default `'FINAL_PRICE'` (pending CA opinion).
  - `senderNameEnabled`: `{ type: Boolean, default: false }`.
  - `dailyOrderCap`: `{ type: Number, default: 30 }` (PLAN §9.9 velocity abuse guard).
  - `holdDays`: default updated to `10` (return window + buffer).
  - `minPayout`: default `50000` (₹500.00 in integer paise, per PLAN §7.2).
- Extended `settingsService.getPublicConfig()` to expose `prepaidDiscount` and `senderNameEnabled`.

### C. Product Model (`apps/backend/src/modules/catalog/models/product.model.js`)
- Ensured `resellingEnabled` has explicit schema definition with indexing (`{ type: Boolean, default: true, index: true }`).

### D. Order Model (`apps/backend/src/modules/orders/models/order.model.js`)
- Extended `pricing` with additive fields for split Meesho accounting:
  - `prepaidDiscount`: `{ type: Number, default: 0 }`
  - `finalPrice`: `{ type: Number, default: null }`
  - `payableNow`: `{ type: Number, default: null }`
  - `codCollectAmount`: `{ type: Number, default: null }`
- Extended line `items` schema with optional `resalePrice`: `{ type: Number, default: null }`.
- Extended `reselling` tracking subdocument:
  - `marginStatus`: enum `['NONE', 'PENDING', 'AVAILABLE', 'CANCELLED', 'REVERSED', 'OFFLINE']`, default `'NONE'`, indexed.
  - `holdUntil`: `{ type: Date, default: null }`.

### E. Shared Constants & Event Names (`packages/shared-constants/`)
- Added missing reselling lifecycle events in both CJS (`index.js`) and ESM (`index.mjs`):
  - `RESELLER_ACTIVATED: 'reseller.activated'`
  - `RESELLER_MARGIN_PENDING: 'reseller.margin.pending'`
  - `RESELLER_MARGIN_REVERSED: 'reseller.margin.reversed'`
  - `PAYOUT_APPROVED: 'payout.approved'`
  - `PAYOUT_REJECTED: 'payout.rejected'`
  - `RESELLER_KYC_VERIFIED: 'reseller.kyc.verified'`
  - `RESELLER_KYC_REJECTED: 'reseller.kyc.rejected'`
- Added `APPROVED: 'APPROVED'` to `PAYOUT_STATUS`.

### F. Audit & Redaction Sanitization (`apps/backend/src/core/utils/redact.js`)
- Added `pan`, `pannumber`, and `accountnumber` to `SENSITIVE_KEYS` to ensure complete redaction across logs and audit trails.

---

## 2. Test Verification

- **New Unit Suite (`resellerR1Schema.test.js`):** 13/13 passing
  - Settings default assertions (`enabled: false`, `invoiceMode: 'FINAL_PRICE'`, `holdDays: 10`, `minPayout: 50000`, `dailyOrderCap: 30`).
  - Customer KYC and reseller stats validation.
  - Product `resellingEnabled` default.
  - Order `pricing` and `items.resalePrice` additive field validation.
  - Audit logger deep redaction for PAN and account numbers.
  - Shared constant event and payout status checks.
- **Backend Unit Tests:** 103/103 tests passing across 11 suites.
- **CRM Tests:** 19/19 tests passing (`npm run test:crm`).
- **Storefront Tests:** 3/3 tests passing (`npm run test:storefront`).
- **Linter:** 0 errors, 0 warnings (`npm run lint`).
- **Zero Breaking Changes:** Flag defaults to OFF; baseline checkout and orders continue uninterrupted.

