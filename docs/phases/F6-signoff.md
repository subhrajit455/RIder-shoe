# Phase F6 Sign-Off: CRM Reselling Programme & Payout Settlements

**Target Version:** `fe-v0.6.0`  
**Status:** Completed & Fully Verified  
**Date:** 2026-11-13  

---

## 1. Scope & Deliverables Completed

### A. Reselling Service Client (`apps/crm/src/services/reselling.service.js`)
- Full typed integration with backend reselling and payout endpoints:
  - `listResellers(params)`: `GET /api/v1/admin/resellers` (pagination, search, status filter)
  - `getReseller(id)`: `GET /api/v1/admin/resellers/:id` (partner profile, wallet, ledger, orders, and payouts)
  - `approveReseller(id)`: `PATCH /api/v1/admin/resellers/:id/approve` (generates code `RSL-YYMM-0001` and activates account)
  - `rejectReseller(id, data)`: `PATCH /api/v1/admin/resellers/:id/reject`
  - `suspendReseller(id, data)`: `PATCH /api/v1/admin/resellers/:id/suspend` (deactivates partner share links)
  - `reactivateReseller(id)`: `PATCH /api/v1/admin/resellers/:id/reactivate`
  - `updateKyc(id, data)`: `PATCH /api/v1/admin/resellers/:id/kyc` (`VERIFIED`, `REJECTED`, `PENDING`)
  - `adjustWallet(id, data)`: `POST /api/v1/admin/resellers/:id/wallet/adjust` (`ADJUSTMENT_CREDIT`, `ADJUSTMENT_DEBIT`)
  - `listPayouts(params)`: `GET /api/v1/admin/payouts`
  - `exportPayoutsCsv(params)`: `GET /api/v1/admin/payouts/export` (streams CSV blob)
  - `approvePayout(id)`: `POST /api/v1/admin/payouts/:id/approve`
  - `markPayoutPaid(id, data)`: `POST /api/v1/admin/payouts/:id/mark-paid` (attaches mandatory UTR reference and audit note)
  - `rejectPayout(id, data)`: `POST /api/v1/admin/payouts/:id/reject` (restores partner withdrawable balance)
  - `listResellingOrders(params)`: `GET /api/v1/admin/reselling/orders`
  - `listResellingInvoices(params)`: `GET /api/v1/admin/reselling/invoices`
  - `getSettings()` & `updateResellingSettings(data)`: `GET /admin/settings` & `PATCH /admin/settings/reselling`

---

### B. Reseller Directory & Detail Desk (`ResellerListPage.jsx` & `ResellerDetailPage.jsx`)
- **Partner Registry (`/resellers`):**
  - Protected by `PERMISSIONS.RESELLERS_MANAGE`.
  - **KPIs:** Total Partners, Pending Onboarding, Active Trade Partners, Cumulative Margin Earned in ₹.
  - **Table:** Reseller Code, Partner Business Name & Contact, KYC status badge, Account status badge (`APPROVED`, `PENDING`, `SUSPENDED`), Lifetime Margin (₹), Withdrawable Balance (₹), and action links.
- **Partner Profile & Wallet Audit Desk (`/resellers/:id`):**
  - **Banner:** Monogram avatar, business name, code, contact coordinates, quick lifecycle buttons (`Approve Partner`, `Reject Application`, `Suspend Partner`, `Reactivate Partner`).
  - **4-Card Financial Overview:** Withdrawable Balance, Pending Hold Balance, Lifetime Earnings, Completed Payouts.
  - **4 Tabbed Workflows:**
    1. **Profile & Payout Coordinates:** Bank account holder, bank name, account number, IFSC code, UPI ID (enforcing privacy masking unless staff holds `resellers.view-sensitive`), and Trade KYC verification modal.
    2. **Wallet Ledger:** Immutable credit/debit transaction log, release dates (`availableOn`), and Manual Wallet Adjustment modal (`+ Credit/Debit Wallet`).
    3. **Reselling Orders:** Orders placed via this partner's share links (Order #, Date, Destination City, Total, Partner Margin, Margin State).
    4. **Payout History:** Withdrawal requests and offline settlement history.

---

### C. Payout Queue & Offline Settlement Desk (`PayoutListPage.jsx`)
- Accessible at `/payouts` (guarded by `PERMISSIONS.PAYOUTS_MANAGE`).
- **KPI Summary:** Pending Requests, Approved (To Settle), Outstanding Liability, Settled in View.
- **Settlement Workflows:**
  - One-click `Approve` for pending requests.
  - `Mark as Paid` modal with mandatory Bank UTR / Transaction Reference number and internal settlement note.
  - `Reject Payout` modal with mandatory reason input, which atomically releases the balance back to the partner's wallet.
  - `Export CSV` button for offline bank batch upload.

---

### D. Reselling Orders & Invoices Desks (`ResellerOrderListPage.jsx` & `ResellerInvoiceListPage.jsx`)
- **Reselling Orders (`/reselling/orders`):**
  - Track orders generated through partner share links, order totals, and partner commission margins.
  - Filter by margin settlement status (`PENDING`, `AVAILABLE`, `REVERSED`).
- **Reselling Invoices (`/reselling/invoices`):**
  - Protected by `PERMISSIONS.RESELLING_INVOICES_READ`.
  - Invoices table with `RINV/...` identifiers, reseller partner, buyer name, and total invoiced amount.
  - Direct PDF download action.

---

### E. Reselling Programme Settings (`ResellerSettingsPage.jsx`)
- Accessible at `/reselling/settings` (guarded by `PERMISSIONS.SETTINGS_MANAGE`).
- Controls:
  - Master Reselling Activation toggle.
  - Default Maximum Margin Percent cap (default: 40%).
  - Invoice Mode selector (`FINAL_PRICE` vs `BASE_PRICE`).
  - Price May Exceed MRP toggle.
  - Store coupons allowed on reselling orders toggle.
  - Sender branding on parcel courier labels toggle.
  - Margin hold days before payout release (e.g. 10 days).
  - Minimum withdrawal threshold (e.g. ₹500 / 50,000 paise).
  - Daily order cap per reseller.

---

### F. Shell & Navigation Integration
- Updated `apps/crm/src/App.jsx` with routes:
  - `/resellers` & `/resellers/:id` &rarr; `PERMISSIONS.RESELLERS_MANAGE`
  - `/payouts` &rarr; `PERMISSIONS.PAYOUTS_MANAGE`
  - `/reselling/orders` &rarr; `PERMISSIONS.RESELLERS_MANAGE`
  - `/reselling/invoices` &rarr; `PERMISSIONS.RESELLING_INVOICES_READ`
  - `/reselling/settings` &rarr; `PERMISSIONS.SETTINGS_MANAGE`
- Updated `apps/crm/src/components/layout/Sidebar.jsx` with complete `Reselling Programme` navigation section.

---

## 2. Verification & Automated Test Results

1. **CRM Automated Test Suite:**
   - File: `apps/crm/src/__tests__/reselling.test.jsx`
   - Overall CRM test results: **8 passed test files, 56 passing tests (100% pass rate)**.
   - Reselling Test Coverage:
     - Reseller directory and KPI rendering.
     - Reseller approval, KYC verification, and manual wallet balance adjustment.
     - Payout approval and settlement with bank UTR.
     - Reselling orders ledger and commission calculation.
     - Reselling trade invoices and PDF generation triggers.
     - Reselling programme settings updates.
2. **Linter Verification:**
   - `npm run lint` &rarr; **0 errors, 0 warnings** across the entire repository.
3. **Monetary & Rule 7 Compliance:**
   - All monetary values stored and calculated in integer paise.
   - Formatted in ₹ using `formatPaise`.

