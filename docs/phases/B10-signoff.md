# Phase B10 Sign-Off: Reselling (Earnings, Wallet, Payouts)

**Target Version:** `v0.10.0`  
**Status:** Completed & Fully Verified  
**Date:** 2026-11-10  

---

## 1. Scope & Deliverables Completed

### A. Reseller Models, Encryption & Onboarding Workflow (Slice 1)
- **Shared Constants & Permissions**:
  - Reseller status states: `NONE`, `PENDING`, `APPROVED`, `REJECTED`, `SUSPENDED`.
  - Canonical staff permissions: `resellers.manage`, `resellers.view-sensitive`, `reselling-invoices.read`, `payouts.manage`.
  - Domain events: `reseller.applied`, `reseller.approved`, `reseller.earning.available`, `payout.requested`, `payout.paid`.
- **Envelope Encryption at Rest (AES-256-GCM)**:
  - Symmetric authenticated encryption (`encryptJson`, `decryptJson`, `maskPayoutDetails`) in `apps/backend/src/core/utils/crypto.js`.
  - Payout details (bank account number, IFSC, PAN, UPI) stored as encrypted envelopes (`iv`, `tag`, `content`).
  - Strict privacy guard: Only super admins or staff with `resellers.view-sensitive` can decrypt payout details; all other endpoints return masked payloads (`maskPayoutDetails`).
- **Sequential Reseller Code**:
  - Atomic, month-scoped counter generation (`RSL-YYMM-0001`) via `generateResellerCode()`.
- **Onboarding Endpoints**:
  - `POST /api/v1/reseller/apply`: Verified customer submits business name and encrypted payout details.
  - `GET /api/v1/reseller/me`: Reseller retrieves profile, status, code, and masked payout details.
  - `PATCH /api/v1/reseller/me`: Updates business name and re-encrypts updated payout details.
  - `GET /api/v1/admin/resellers`: Paginated admin list with search and status filters.
  - `GET /api/v1/admin/resellers/:id`: Staff detail view with sensitive data masking enforcement.
  - `PATCH /api/v1/admin/resellers/:id/approve`: Approves application, generates code, emits `reseller.approved`.
  - `PATCH /api/v1/admin/resellers/:id/reject`: Rejects application with reason.
  - `PATCH /api/v1/admin/resellers/:id/suspend`: Suspends reseller and atomically deactivates all active share links.
  - `PATCH /api/v1/admin/resellers/:id/reactivate`: Reactivates reseller and restores share links.

### B. Share Links, Public Storefront & Strict Privacy Leak Gate (Slice 2)
- **Share Links (`reseller_shares`)**:
  - Margin validations:
    - Product-level cap > Category-level cap (`maxResellerMarginPercent`, e.g. 30%) > Global default cap (40%).
    - Maximum Retail Price (MRP) ceiling check: `variant.sellingPrice + marginPerUnit <= variant.mrp`.
- **Public Storefront View (`GET /api/v1/store/share/:token`)**:
  - Increments share `clicks` count atomically.
  - Returns unified retail selling price (`baseSellingPrice + marginPerUnit`).
  - **Strict Privacy Leak Gate (§9.7 Matrix)**: Verified by integration tests to never contain `basePrice`, `marginPerUnit`, `costPrice`, `batchNo`, or `supplier` in the response payload.
- **Self-Purchase Prevention Matrix**:
  - Blocks resellers from purchasing through their own share links to exploit commissions or bypass pricing.
  - Evaluates `customerId === resellerId`, `phone === resellerPhone`, and `email === resellerEmail`.
  - Enforced at `/checkout/preview` (warns and zeros margin) and `/checkout/place` (rejects with `400 Bad Request`).

### C. Wallet Ledger, Dynamic Balance Engine & Hold-Release Job (Slice 3)
- **Immutable Wallet Ledger (`wallet_transactions`)**:
  - Transaction types: `EARNING`, `EARNING_CANCEL`, `EARNING_RETURN`, `PAYOUT`, `ADJUSTMENT_CREDIT`, `ADJUSTMENT_DEBIT`.
  - Transaction statuses: `PENDING`, `AVAILABLE`, `PAID`, `REVERSED`.
- **Zero Mutable Balance Drift**:
  - Balances computed dynamically from ledger records on demand:
    - `availableBalance = SUM(AVAILABLE credits) - SUM(PAID/settled debits)`.
    - `pendingBalance = SUM(PENDING earnings)`.
    - `withdrawableBalance = availableBalance - requestedPendingPayouts`.
    - `lifetimeEarnings = SUM(ALL earnings)`.
    - `totalPaidOut = SUM(PAID payouts)`.
- **Automated Earnings Creation on Order Delivery**:
  - Triggered when order or shipment enters `ORDER_STATUS.DELIVERED` (and COD collected).
  - Creates idempotent `PENDING` earning per active order item with `availableOn = Date.now() + holdDays * 86400000`.
- **Hold Release Job (`RELEASE_RESELLING_HOLDS`)**:
  - Inspects `PENDING` earnings where `availableOn <= cutoff`.
  - Transitions to `AVAILABLE` and emits `reseller.earning.available`.
  - If order was cancelled or returned during the hold period, transitions transaction status to `REVERSED`.
- **Ledger Endpoint**:
  - `GET /api/v1/reseller/wallet`: Paginated transactions ledger with dynamic balance summary.

### D. Payout Requests, Offline Settlement & Adjustments (Slice 4)
- **Payout Requests (`payout_requests`)**:
  - `POST /api/v1/reseller/payouts`: Reseller initiates withdrawal.
  - Enforces minimum payout threshold (`₹1,000` / 100,000 paise) and `withdrawableBalance >= amount`.
  - Generates atomic `payoutNo: PAY-YYMM-0001` and snapshots masked destination account.
  - Reserves balance immediately to prevent double-spending.
  - Emits `payout.requested`.
  - `GET /api/v1/reseller/payouts`: Reseller lists withdrawal requests.
- **Admin Offline Settlement**:
  - `GET /api/v1/admin/payouts`: Admin lists all requests filtered by status and reseller.
  - `POST /api/v1/admin/payouts/:id/mark-paid`: Settles payout with UTR number, records settlement date and admin ID, writes negative `PAYOUT` ledger transaction to `WalletTransaction` with status `PAID`, and emits `payout.paid`.
  - `POST /api/v1/admin/payouts/:id/reject`: Rejects request with reason and restores reserved balance back to reseller.
- **Admin Manual Wallet Adjustments**:
  - `POST /api/v1/admin/resellers/:id/wallet/adjust`: Credits (`ADJUSTMENT_CREDIT`) or debits (`ADJUSTMENT_DEBIT`) reseller wallet with balance check and audit logging.

### E. Reselling Orders, Invoices CRM & Privacy Leak Gate (Slice 5)
- **Reseller Orders (`GET /api/v1/reseller/orders`)**:
  - Masked buyer data: Buyer name and city visible, phone masked (`******9999`), line1 hidden.
  - Strips supplier costs, internal batch numbers, and base prices.
- **Admin Reselling Orders (`GET /api/v1/admin/reselling/orders`)**:
  - Full CRM view with reseller and buyer details.
- **Admin Reselling Invoices (`GET /api/v1/admin/reselling/invoices`)**:
  - Displays all invoices generated of type `RESELLING` (`RINV/...`).

---

## 2. Verification & Test Results

- **Monorepo Linting (`npm run lint`)**:
  - **0 errors, 0 warnings** across all workspaces.
- **Full Backend Test Suite (`npm test --prefix apps/backend`)**:
  - **48 / 48 test suites passing (100%)**.
  - **418 / 418 tests passing (100%)**.
  - All Phase B10 integration test suites verified:
    1. `resellerOnboardingAndEncryption.test.js` (14/14 passed)
    2. `resellerSharesAndStorefront.test.js` (12/12 passed)
    3. `resellerWalletAndHolds.test.js` (3/3 passed)
    4. `resellerPayouts.test.js` (11/11 passed)
    5. `resellingOrdersAndLeakGate.test.js` (3/3 passed)

---

## 3. Strict Rules & Architectural Compliance

| Rule / Requirement | Status | Notes |
|---|---|---|
| Rule 7 (Integer Paise) | ✅ Fully Compliant | All reseller margins, wallet amounts, payout thresholds, and settlements are strictly integer paise. |
| Rule 8 (State Machines) | ✅ Fully Compliant | Reseller onboarding and payout request state machines strictly enforced with transition guards. |
| Rule 9 (Idempotency) | ✅ Fully Compliant | Order earning creation (`earning-${orderId}-${idx}`), wallet transactions, and job queues are strictly idempotent. |
| §9.2 Immutable Wallet Ledger | ✅ Fully Compliant | No mutable stored balance field. All balances dynamically aggregated from `WalletTransaction`. |
| §9.7 Strict Privacy Leak Gate | ✅ Fully Compliant | Public storefront share views, reseller order views, and retail PDFs never leak base prices, margins, batches, or costs. |
| AES-256-GCM Envelope Encryption | ✅ Fully Compliant | Payout details encrypted at rest with tamper-proof authentication tags. Decryption restricted to `resellers.view-sensitive`. |

