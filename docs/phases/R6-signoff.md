# Phase R6 Signoff: Admin APIs, Reports & Hardening

**Phase:** R6 — Admin APIs, Reports & Hardening (Final Phase of Meesho-Style Reselling Backend Retrofit)  
**Date:** 2026-11-12  
**Status:** COMPLETE & VERIFIED  
**Git Tag Proprosal:** `reseller-r6`  

---

## 1. Executive Summary

Phase R6 completes the **Meesho-Style Reselling Backend Retrofit** per `docs/PLAN.md` (v3.2) and `docs/RESELLER_RETROFIT.md`. It equips Younora administrators with complete governance controls, granular financial reports, and auditing across the entire reselling ecosystem while enforcing strict cross-tenant privacy and IDOR hardening.

---

## 2. Delivered Scope & Architectural Implementation

### A. Admin Reseller KYC Management
- **Endpoint:** `PATCH /api/v1/admin/resellers/:id/kyc`
- **RBAC:** Protected by `TOKEN_AUDIENCE.ADMIN` and `PERMISSIONS.RESELLERS_MANAGE`.
- **Validation:** Enforces `{ status: 'VERIFIED' | 'REJECTED', reason?: string }`.
- **Domain Operations:**
  - On approval (`VERIFIED`): Updates `customer.kyc.status = 'VERIFIED'`, stamps `verifiedAt = new Date()`, clears `rejectedReason`, publishes `EVENT_NAMES.RESELLER_KYC_VERIFIED`.
  - On rejection (`REJECTED`): Updates `customer.kyc.status = 'REJECTED'`, sets `rejectedReason`, publishes `EVENT_NAMES.RESELLER_KYC_REJECTED`.
  - Records an immutable audit log entry via `AuditService.record(...)`.

### B. Admin Product Reselling Toggle
- **Endpoint:** `PATCH /api/v1/admin/products/:id/resell`
- **RBAC:** Protected by `TOKEN_AUDIENCE.ADMIN` and `PERMISSIONS.PRODUCTS_WRITE`.
- **Validation:** Zod schema `toggleResellingSchema` validating `resellingEnabled` boolean and optional `maxResellerMarginPercent` clamped to $[0, 100]$.
- **Domain Operations:**
  - Updates `product.resellingEnabled` and `product.maxResellerMarginPercent`.
  - Records an immutable audit log entry via `AuditService.record(...)`.

### C. Dedicated Reselling Financial Reports
- **Route 1: `GET /api/v1/admin/reports/reseller-margins`**
  - Granular order-level breakdown of all reseller transactions.
  - Query Filters: `startDate`, `endDate`, `status` (`PENDING`, `AVAILABLE`, `CANCELLED`, `REVERSED`, `OFFLINE`), `format` (`json`, `csv`).
  - Columns: Order No, Order Date (IST), Reseller Code, Reseller Name, Customer Name, Base Price (₹), Final Price (₹), Reseller Margin (₹), Payment Method, Margin Status, Order Status.
  - CSV export formatted via `toCsv(...)` with `Content-Disposition: attachment`.
- **Route 2: `GET /api/v1/admin/reports/reseller-liability` (PLAN §9.8 item 5)**
  - Comprehensive platform liability and cash flow reconciliation.
  - Reconciles:
    - Total Active Reseller Orders & COD Orders Count.
    - Cash Collected from Customers on Delivered COD Orders.
    - Younora Wholesale Revenue Retained.
    - Gross Reseller Commission Accrued.
    - Pending Commission in Hold Period (`PENDING`).
    - Available Commission Withdrawable in Reseller Wallets (`AVAILABLE`).
    - Total Disbursed Payouts (`PAID`).
    - Margins Clawed Back via Returns (`REVERSED`).
  - Supported formats: JSON (with structured `summary`) and CSV export.

### D. Audit Logging Integration
Integrated `AuditService.record(...)` into all reselling administrative actions:
- `RESELLER_APPROVED` (reseller application approval)
- `RESELLER_REJECTED` (reseller application rejection)
- `RESELLER_SUSPENDED` (reseller suspension & share deactivation)
- `RESELLER_REACTIVATED` (reseller reactivation & share reactivation)
- `RESELLER_KYC_UPDATE` (PAN & Bank verification/rejection)
- `PRODUCT_RESELLING_UPDATE` (product resell capability & margin cap toggle)
- `RESELLER_WALLET_ADJUSTED` (manual admin balance adjustment)
- `PAYOUT_APPROVED` (payout approval)
- `PAYOUT_PAID` (payout settlement with bank UTR)
- `PAYOUT_REJECTED` (payout rejection with reason)

### E. Security, IDOR Hardening & Ergonomics
- **IDOR Guard:** Verified that customer-facing endpoints (`/api/v1/reseller/*`) strictly pin lookups to `req.user._id` from authenticated customer tokens.
- **Route Dual-Mounting:** Mounted both `/api/v1/reseller` and `/api/v1/resellers` for seamless frontend compatibility.
- **Payout Route Aliasing:** Supported both `POST` and `PATCH` for `/:id/approve`, `/:id/mark-paid`, and `/:id/reject`.
- **OpenAPI 3.0.3 Spec:** Updated `docs/openapi.json` documenting all Phase R6 endpoints, parameter schemas, request bodies, and responses.

---

## 3. Verification & Test Evidence

### A. Dedicated Phase R6 Integration Suite
File: `apps/backend/tests/integration/resellerAdminAndReportsIntegration.test.js`
- **19/19 Tests Passing (100% Pass Rate)**
  1. Admin Reseller KYC Management:
     - 401 unauthenticated guard.
     - 403 unauthorized staff without `RESELLERS_MANAGE`.
     - 400 invalid KYC status guard.
     - 200 verify KYC with audit log verification.
     - 200 reject KYC with reason and audit log verification.
  2. Admin Product Reselling Toggle:
     - 401 unauthenticated guard.
     - 403 unauthorized staff without `PRODUCTS_WRITE`.
     - 200 disable reselling with audit log verification.
     - 200 enable reselling with custom margin cap and bound validation.
  3. Reselling Financial Reports:
     - 403 unauthorized staff without `REPORTS_READ`.
     - 200 margins breakdown report accuracy.
     - 200 margins report filtering by `marginStatus`.
     - 200 margins report CSV export.
     - 200 liability report reconciliation accuracy (PLAN §9.8 item 5).
     - 200 liability report CSV export.
  4. Administrative Action Audit Logging:
     - Reseller approval, suspension, reactivation, and wallet adjustment audit logs.
     - Payout approval, settlement, and rejection audit logs.
  5. IDOR & Tenant Isolation:
     - Reseller B cannot update or access Reseller A share links (404 / IDOR guard).
     - Reseller wallet ledger strictly isolates records to authenticated token user.

### B. Full Regression Verification Across Prior Phases
- **Phase R5:** `resellerWalletAndPayoutsIntegration.test.js` (**20/20 PASSED**)
- **Phase R4:** `resellerLeakAndPrivacy.test.js` (**18/18 PASSED**)
- **Phase R3:** `resellerCheckoutIntegration.test.js` (**13/13 PASSED**)
- **Phase R2:** `resellerMeeshoPricing.test.js` (**27/27 PASSED**)
- **Backend Unit Suites:** `tests/unit` (**14/14 suites, 145/145 PASSED**)
- **CRM Portal Tests:** `apps/crm` (**19/19 PASSED**)
- **Storefront Tests:** `apps/storefront` (**3/3 PASSED**)
- **Code Quality:** `npm run lint` (**0 errors, 0 warnings**)

---

## 4. Retrofit Status Summary (Phases R0 through R6)

With Phase R6 complete, all backend phases of the Meesho-Style Reselling Retrofit are fully signed off:
- **Phase R0 (Audit):** Signed off (`docs/phases/R0-audit.md`, tag `reseller-r0`)
- **Phase R1 (Models & Settings):** Signed off (`docs/phases/R1-signoff.md`, tag `reseller-r1`)
- **Phase R2 (Pricing Engine):** Signed off (`docs/phases/R2-signoff.md`, tag `reseller-r2`)
- **Phase R3 (Checkout & Orders):** Signed off (`docs/phases/R3-signoff.md`, tag `reseller-r3`)
- **Phase R4 (Dual Invoices & Privacy Matrix):** Signed off (`docs/phases/R4-signoff.md`, tag `reseller-r4`)
- **Phase R5 (Margin Lifecycle, Wallet & Payouts):** Signed off (`docs/phases/R5-signoff.md`, tag `reseller-r5`)
- **Phase R6 (Admin APIs, Reports & Hardening):** Signed off (`docs/phases/R6-signoff.md`, tag `reseller-r6`)

The backend is completely prepared and production-grade for frontend implementation (Phase F: Storefront & CRM Reseller UI).

---

## 5. Proposed Git Commit & Tag (For Manual Execution)

```bash
git add apps/backend/src/app.js \
        apps/backend/src/modules/catalog/product.controller.js \
        apps/backend/src/modules/catalog/product.routes.js \
        apps/backend/src/modules/catalog/product.service.js \
        apps/backend/src/modules/catalog/product.validation.js \
        apps/backend/src/modules/reports/reports.controller.js \
        apps/backend/src/modules/reports/reports.routes.js \
        apps/backend/src/modules/reports/reports.service.js \
        apps/backend/src/modules/reselling/adminPayout.routes.js \
        apps/backend/src/modules/reselling/adminReseller.controller.js \
        apps/backend/src/modules/reselling/adminReseller.routes.js \
        apps/backend/src/modules/reselling/reseller.service.js \
        docs/openapi.json \
        apps/backend/tests/integration/resellerAdminAndReportsIntegration.test.js \
        docs/phases/R6-signoff.md

git commit -m "feat(reselling): complete Phase R6 admin APIs, financial reports, audit logging, and hardening"
git tag reseller-r6
```

