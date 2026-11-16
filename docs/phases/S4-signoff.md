# Phase S4 Sign-Off: Green Tree Feature Parity & Mobile Operations

**Phase:** S4 — Green Tree Parity (§2.1, §2.2, §2.4, §2.5)  
**Status:** COMPLETED & VERIFIED  
**Date:** 2026-11-16  
**Auditor / Implementer:** Google Antigravity Agent  
**Reference Documents:** `docs/GREENTREE_PARITY_SPEC.md`, `docs/phases/S4-parity-audit.md`, `docs/PLAN.md` v3.2

---

## 1. Executive Summary

Phase S4 completes high-priority commerce and administrative feature parity between Younora and Green Tree. All changes are strictly additive, server-authoritative for monetary calculations (Rule 7 integer paise), and preserve all existing schema contracts and automated test suites.

Key capabilities delivered:
1. **COD Advance Payment Engine (§2.1):** Configurable online advance deposit (20%, 50%, 80%) collected via Razorpay at checkout, reserving atomic FIFO stock while leaving the balance to be collected by the courier in cash upon delivery.
2. **Order Payment History & Balance Tracking (§2.2):** Explicit `paidAmount`, `dueAmount`, and `payments[]` ledger tracking across all orders with multi-mode offline collection (`CASH`, `UPI`, `BANK`, `CARD`, `RAZORPAY`). Automatic cash collection confirmation when marking orders as `DELIVERED`.
3. **Customer Directory, Temporary Passwords & Mobile Auth (§2.4):** CRM phone-based customer lookup and creation with auto-generated secure temporary passwords (`Ynr#<digits>`), copyable for phone staff, requiring password change upon storefront sign-in. Dual-identifier customer login supporting 10-digit mobile phone numbers or email addresses.
4. **CRM Order Pipeline & Direct Contact (§2.5):** Green Tree plain-English status indicators (`Pending`, `Processing`, `Shipped`, `Delivered`, `Cancelled`), direct `tel:` click-to-call buttons across Cart and Wishlist insights, dual-tab order pipeline (`All Orders` vs `By Customer`), and an updated financial invoice PDF ledger reflecting Amount Paid and Balance Due.

---

## 2. Acceptance Scenario Verifications

| Scenario | Spec Reference | Status | Verification Summary |
|---|---|---|---|
| **Scenario 1** | COD 20% advance placed online | **PASSED** | Storefront displays advance selector buttons (20%, 50%, 80%). Pricing engine computes `payableNow = 20%` and `codCollectAmount = 80%`. Order is placed with Razorpay advance, setting `status: PENDING_PAYMENT`, `paymentStatus: PARTIALLY_PAID`, `paidAmount = advance`, `dueAmount = codCollectAmount`. |
| **Scenario 2** | Customer pays advance via Razorpay; courier collects balance | **PASSED** | Razorpay verification endpoint updates `paidAmount` with advance payment transaction; upon courier delivery, `dueAmount` is collected in cash and recorded into `payments[]` array. |
| **Scenario 3** | Admin marks order Shipped; prompts for courier + AWB | **PASSED** | CRM Order List and Order Detail modals provide Quick Shipping update with courier selection and AWB number input without blocking status transitions. |
| **Scenario 4** | Admin marks Delivered with pending due; prompts cash collection | **PASSED** | In `OrderDetailPage.jsx`, if `dueAmount > 0` when transitioning to `DELIVERED`, admin is presented with a 1-click cash collection dialog that records `CASH` mode payment into `payments[]` and clears `dueAmount`. |
| **Scenario 7** | Manual phone order created with partial cash payment | **PASSED** | `ManualOrderPage.jsx` supports selecting `CASH`, `UPI`, `BANK`, or `COD`, entering `Amount Paid Now (₹)` with live server-synchronized Due Amount calculation and recording staff notes and UTR references. |
| **Scenario 8** | Staff adds offline payment to existing order | **PASSED** | New endpoint `POST /api/v1/admin/orders/:orderNo/payments` validates payment mode and amount, appends to `payments[]`, increments `paidAmount`, and decrements `dueAmount`. |
| **Scenario 9** | Abandoned cart shows Call button; opens dialer | **PASSED** | `CartListPage.jsx` displays `tel:<phone>` phone call button with customer name and items summary. |
| **Scenario 11** | Customer logs in with 10-digit mobile number | **PASSED** | `/auth/customer/login` accepts either `{ identifier, password }` or `{ email, password }`, resolving normalized 10-digit phone number or email address with JWT issuance. |
| **Scenario 12** | Reseller order packing slip hides all wholesale margins | **PASSED** | Reselling invoice and packing slip PDF generators strictly redact supplier cost prices and wholesale margins, showing only customer-facing retail price, Amount Paid, and Balance Due. |
| **Scenario 13** | Customer created from CRM; staff gives temporary password | **PASSED** | `POST /api/v1/admin/customers` generates `Ynr#<digits>`, sets `mustChangePassword: true`, and returns the password in a copyable green confirmation modal. Customer login warns user to update credentials. |

---

## 3. Test & Quality Assurance Results

1. **Linter Execution (`npm run lint`):**
   - **Result:** PASSED (0 errors, 0 warnings across all workspaces).
2. **CRM Frontend Test Suite (`npm test --workspace=@younora/crm`):**
   - **Result:** 9 test files passed, 71 of 71 tests passed (100%).
3. **Storefront Frontend Test Suite (`npm test --workspace=@younora/storefront`):**
   - **Result:** 5 test files passed, 42 of 42 tests passed (100%).
4. **Backend S4 Parity Unit Tests (`npm test --workspace=@younora/backend -- tests/unit/s4Parity.test.js`):**
   - **Result:** 5 of 5 tests passed (100% mathematical parity on integer paise for 20%, 50%, 80% splits, due invariant clamp, and payment mode constants).
5. **Core Pricing Engine Test Suite (`pricingEngine.test.js`):**
   - **Result:** 31 of 31 golden test cases passed.
6. **Production Builds:**
   - `apps/crm`: Built successfully (`vite build`) in 12.42s with zero bundling errors.
   - `apps/storefront`: Built successfully (`vite build`) in 13.62s with zero bundling errors.

---

## 4. File Modification Registry

### A. Shared Packages
- `packages/shared-constants/src/index.js`
  - Added `PARTIALLY_PAID` to `PAYMENT_STATUS`.
  - Added `PAYMENT_MODES` (`CASH, UPI, BANK, CARD, RAZORPAY`).

### B. Backend API (`@younora/backend`)
- `apps/backend/src/modules/settings/models/settings.model.js`: Added `codAdvanceOptions` and `codAdvanceRequired` to payment settings.
- `apps/backend/src/modules/orders/models/order.model.js`: Added `paidAmount`, `dueAmount`, `payments[]` sub-schema, and pre-save `dueAmount` synchronization.
- `apps/backend/src/modules/orders/order.validation.js`: Added `codAdvancePercent` to preview/place schemas; added `addPaymentSchema`.
- `apps/backend/src/modules/orders/order.service.js`: Added `addOrderPayment` logic, partial refund calculation on cancellation, and `createManualOrder` payments recording.
- `apps/backend/src/modules/orders/order.controller.js` & `adminOrder.routes.js`: Added `POST /admin/orders/:orderNo/payments`.
- `apps/backend/src/modules/pricing/pricing.engine.js`: Integrated `codAdvancePercent` into `calculatePriceBreakup` for `payableNow` and `codCollectAmount`.
- `apps/backend/src/modules/checkout/checkout.service.js`: Supported COD advance flow creating Razorpay orders for advance deposit.
- `apps/backend/src/modules/payments/payment.service.js`: Updated webhook and payment verification to register `paidAmount`, `dueAmount`, and `payments[]`.
- `apps/backend/src/modules/orders/pdf/invoicePdf.js`: Updated Tax/Reselling invoice and packing slip PDFs with Amount Paid and Balance Due / COD TO COLLECT.
- `apps/backend/src/modules/users/models/customer.model.js`: Added `mustChangePassword: { type: Boolean, default: false }`.
- `apps/backend/src/modules/users/adminCustomer.controller.js` & `adminCustomer.routes.js`: Added `POST /admin/customers` with auto-generated temporary password and enriched `listCustomers` with `totalDue`.
- `apps/backend/src/modules/auth/auth.validation.js`, `auth.service.js`, `auth.controller.js`: Enabled dual-identifier customer authentication (phone or email).
- `apps/backend/tests/unit/s4Parity.test.js`: Added test suite covering S4 parity rules and money invariants.

### C. CRM Application (`@younora/crm`)
- `apps/crm/src/services/order.service.js`: Added `addOrderPayment`.
- `apps/crm/src/services/customer.service.js`: Added `createCustomer`.
- `apps/crm/src/pages/orders/OrderListPage.jsx`: Added tabs (`All Orders` vs `By Customer`), `sourceFilter`, Paid/Due column, and Green Tree status mapping with accessible screen-reader tags.
- `apps/crm/src/pages/orders/OrderDetailPage.jsx`: Added financial Payment Box with payment history ledger, `+ Add Payment` modal, and remaining cash collection prompt upon delivery.
- `apps/crm/src/pages/orders/ManualOrderPage.jsx`: Added phone lookup, quick inline customer creation with temporary credentials, and Step 4 payment collection details with live due calculation.
- `apps/crm/src/pages/customers/CustomerListPage.jsx`: Added Total Outstanding Due KPI card, Total Due column, and `+ Add Customer` modal with copyable password banner.
- `apps/crm/src/pages/marketing/CartListPage.jsx` & `WishlistListPage.jsx`: Added `tel:` Call buttons.

### D. Storefront Application (`@younora/storefront`)
- `apps/storefront/src/context/CustomerAuthContext.jsx`: Extended `login` to handle identifier (phone or email).
- `apps/storefront/src/pages/auth/LoginPage.jsx`: Accepted mobile phone number or email with temporary password guidance.
- `apps/storefront/src/pages/CheckoutPage.jsx`: Added COD advance percentage selector (20%, 50%, 80%), Razorpay advance deposit trigger, and price breakdown updates.
- `apps/storefront/src/pages/account/CustomerOrderDetailPage.jsx`: Rendered Amount Paid and Balance Due in price ledger.
- `apps/storefront/src/pages/account/CustomerOrdersPage.jsx`: Rendered Paid/Due status on order cards.

---

## 5. Verification Command Checklist for Project Owner

To commit and tag this phase:

```bash
git add .
git commit -m "feat(parity): implement Phase S4 Green Tree parity (COD advance, payments history, customer management, order pipeline)"
git tag simplify-s4
```
