# Reselling Module (Phase B10)

## Overview
The Reselling module powers Younora's luxury fashion reseller network, enabling approved resellers to curate products, add custom retail margins, generate custom shareable storefront links, earn automated commissions held during the return window, manage an immutable wallet ledger, and request offline payouts with complete confidentiality.

---

## Key Capabilities & Architecture

### 1. Reseller Onboarding & Encrypted Payout Details
- **Lifecycle Statuses:** `NONE` -> `PENDING` -> `APPROVED` | `REJECTED` | `SUSPENDED`.
- **Sequential Reseller Code:** Generated atomically upon admin approval (e.g., `RSL-2611-0001`) via month-scoped counters.
- **Envelope Encryption at Rest:** Reseller banking/UPI/PAN details are encrypted using AES-256-GCM (`encryptJson` / `decryptJson`) with 12-byte IV and 16-byte authentication tags. Only staff with `resellers.view-sensitive` or super admins can decrypt sensitive details; all other endpoints return masked payloads (`maskPayoutDetails`).
- **Events Emitted:** `reseller.applied`, `reseller.approved`.

### 2. Share Links & Unified Storefront Serializer
- **Share Links (`reseller_shares`):** Resellers select active products and specify a custom `marginPerUnit` in integer paise.
- **Margin Validations:**
  - Product-level cap > Category-level cap (`maxResellerMarginPercent`, e.g. 30%) > Global default cap (40%).
  - Maximum Retail Price (MRP) ceiling check: `variant.sellingPrice + marginPerUnit <= variant.mrp`.
- **Public View (`GET /store/share/:token`):**
  - Increments share `clicks` count atomically.
  - Returns unified retail selling price (`baseSellingPrice + marginPerUnit`).
  - **Strict Privacy Leak Gate (§9.7):** Strips `basePrice`, `marginPerUnit`, `costPrice`, and `batchNo`. Resellers and buyers never see supplier costs or batch numbers.

### 3. Self-Purchase Prevention Matrix
- Resellers cannot purchase through their own share links to manipulate commissions or discounts.
- Enforced at both preview (`/checkout/preview` zeroing reseller margin with warning) and place order (`/checkout/place` rejecting with `400 Bad Request`).
- Evaluates:
  1. `buyerId === resellerId`
  2. `buyerPhone === resellerPhone`
  3. `buyerEmail === resellerEmail` (case-insensitive)

### 4. Immutable Wallet Ledger & Dynamic Balance Engine
- **Collection (`wallet_transactions`):**
  - Types: `EARNING`, `EARNING_CANCEL`, `EARNING_RETURN`, `PAYOUT`, `ADJUSTMENT_CREDIT`, `ADJUSTMENT_DEBIT`.
  - Statuses: `PENDING`, `AVAILABLE`, `PAID`, `REVERSED`.
- **Zero Mutable Balance Fields:**
  - `availableBalance = SUM(AVAILABLE credits) - SUM(PAID/settled debits)`.
  - `pendingBalance = SUM(PENDING earnings)`.
  - `withdrawableBalance = availableBalance - requestedPendingPayouts`.
  - `lifetimeEarnings = SUM(ALL earnings)`.
  - `totalPaidOut = SUM(PAID payouts)`.
- **Automated Earnings Creation on Delivery:**
  - Triggered when order or shipment enters `ORDER_STATUS.DELIVERED` (and COD collected).
  - Creates idempotent `PENDING` transaction per active order item with `availableOn = Date.now() + holdDays * 86400000`.
- **Hold Release Job (`RELEASE_RESELLING_HOLDS`):**
  - Inspects `PENDING` transactions where `availableOn <= cutoff`.
  - Checks order cancellation/RTO status:
    - If cancelled/RTO: marks `REVERSED`.
    - If delivered/active: marks `AVAILABLE` and emits `reseller.earning.available`.

### 5. Payout Requests & Offline Admin Settlement
- **Payout Request (`POST /api/v1/reseller/payouts`):**
  - Verifies approved status, verified payout details, minimum threshold (`₹1,000` / 100,000 paise), and `withdrawableBalance >= amount`.
  - Reserves requested amount immediately to prevent double-spending.
  - Generates atomic `payoutNo: PAY-YYMM-0001` and snapshots masked account details.
  - Emits `payout.requested`.
- **Admin Settlement (`POST /api/v1/admin/payouts/:id/mark-paid`):**
  - Settles payout with UTR number, paymentMode (`IMPS|NEFT|RTGS|UPI`), and notes.
  - Writes negative `PAYOUT` ledger transaction to `WalletTransaction` with status `PAID`.
  - Permanently deducts from `availableBalance` and clears reservation.
  - Emits `payout.paid`.
- **Admin Rejection (`POST /api/v1/admin/payouts/:id/reject`):**
  - Marks payout `REJECTED`, releases reserved balance back to reseller.
- **Admin Manual Adjustments (`POST /api/v1/admin/resellers/:id/wallet/adjust`):**
  - Allows staff to credit or debit reseller wallet with full audit logging.

### 6. Reseller CRM & Privacy Masking (§9.7)
- **Reseller Orders (`GET /api/v1/reseller/orders`):**
  - Buyer phone masked (`******9999`), line1 hidden, batches/cost prices stripped.
- **Admin Reselling Orders (`GET /api/v1/admin/reselling/orders`):**
  - Full CRM view with reseller and buyer details.
- **Admin Reselling Invoices (`GET /api/v1/admin/reselling/invoices`):**
  - Invoices of type `RESELLING` (`RINV/...`).

---

## API Summary

| Method | Endpoint | Access | Purpose |
|---|---|---|---|
| POST | `/api/v1/reseller/apply` | Verified Customer | Apply for reseller onboarding |
| GET | `/api/v1/reseller/me` | Reseller | Get reseller profile & stats |
| PATCH | `/api/v1/reseller/me` | Reseller | Update business name or payout details |
| POST | `/api/v1/reseller/shares` | Approved Reseller | Create product share link with custom margin |
| GET | `/api/v1/reseller/shares` | Approved Reseller | List reseller's share links |
| PATCH | `/api/v1/reseller/shares/:id` | Approved Reseller | Update margin or active status |
| GET | `/api/v1/store/share/:token` | Public | View shared product with unified retail price |
| GET | `/api/v1/reseller/wallet` | Approved Reseller | Get wallet balances and ledger transactions |
| POST | `/api/v1/reseller/payouts` | Approved Reseller | Request payout withdrawal |
| GET | `/api/v1/reseller/payouts` | Approved Reseller | List reseller's payout withdrawal requests |
| GET | `/api/v1/reseller/orders` | Approved Reseller | List orders from share links (masked buyer info) |
| GET | `/api/v1/admin/resellers` | Staff (`resellers.manage`) | List all resellers |
| GET | `/api/v1/admin/resellers/:id` | Staff (`resellers.manage`) | Get reseller details |
| PATCH | `/api/v1/admin/resellers/:id/approve` | Staff (`resellers.manage`) | Approve reseller & generate code |
| PATCH | `/api/v1/admin/resellers/:id/reject` | Staff (`resellers.manage`) | Reject reseller application |
| PATCH | `/api/v1/admin/resellers/:id/suspend` | Staff (`resellers.manage`) | Suspend reseller & deactivate shares |
| PATCH | `/api/v1/admin/resellers/:id/reactivate` | Staff (`resellers.manage`) | Reactivate suspended reseller |
| POST | `/api/v1/admin/resellers/:id/wallet/adjust` | Staff (`resellers.manage`) | Credit or debit reseller wallet |
| GET | `/api/v1/admin/payouts` | Staff (`payouts.manage`) | List all payout requests |
| POST | `/api/v1/admin/payouts/:id/mark-paid` | Staff (`payouts.manage`) | Mark payout settled with UTR |
| POST | `/api/v1/admin/payouts/:id/reject` | Staff (`payouts.manage`) | Reject payout request |
| GET | `/api/v1/admin/reselling/orders` | Staff (`resellers.manage`) | List all reselling orders |
| GET | `/api/v1/admin/reselling/invoices` | Staff (`reselling-invoices.read`) | List all reselling invoices |

