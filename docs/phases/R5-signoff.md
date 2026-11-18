# Younora — Phase R5 Sign-Off: Margin Lifecycle, Wallet & Payouts

**Date:** 12 Nov 2026  
**Status:** Signed Off  
**Tag:** `reseller-r5`  
**Spec Reference:** `docs/RESELLER_RETROFIT.md` §4 (Phase R5) & `docs/PLAN.md` v3.2 §9.2, §9.5, §9.6, §9.8  

---

## 1. Scope & Implementation Summary

Phase R5 implements the complete economic engine for Younora's Meesho-style reselling program, including COD margin ledgering upon delivery, prepaid margin bypass, hold-release worker automation, cancellation/RTO margin protection, proportional return reversals with negative balance policy, and the full payout request and admin settlement lifecycle.

### A. Margin Creation on Delivery (`reseller.service.js` & `shipping.service.js`)
- **COD Reseller Orders:** When a COD reseller order transitions to `DELIVERED` and COD payment is collected:
  - Generates an idempotent `EARNING` transaction with `status: PENDING`.
  - Calculates `availableOn = deliveredAt + holdDays` (default 10 days, configurable in `settings.reselling.holdDays`).
  - Sets `order.reselling.marginStatus = 'PENDING'` and `order.reselling.holdUntil = availableOn`.
  - Guaranteed idempotent via `idempotencyKey = earning-${order._id}`.
  - Publishes `EVENT_NAMES.RESELLER_MARGIN_PENDING`.
- **Prepaid Reseller Orders:**
  - Reseller captures customer margin upfront offline (`marginStatus = 'OFFLINE'`).
  - Upon delivery, **zero wallet ledger entries** are generated. Younora collects and holds zero margin.

### B. Hold-Release Background Worker (`releaseHolds.job.js`)
- `releaseResellingHoldsHandler` evaluates pending earnings where `availableOn <= cutoff`.
- Safely transitions valid transactions from `PENDING` to `AVAILABLE`.
- Transitions `order.reselling.marginStatus` to `AVAILABLE`.
- Emits `EVENT_NAMES.RESELLER_EARNING_AVAILABLE`.
- If an order was cancelled or RTO'd during the hold, transitions transaction to `REVERSED` and `marginStatus` to `CANCELLED`.

### C. Cancellation & RTO Margin Reversal Protection (`order.service.js` & `shipping.service.js`)
- In `_handleOrderCancellation`: Reverses pending `EARNING` transactions and marks `order.reselling.marginStatus = 'CANCELLED'`.
- In `applyShipmentStatusToOrder` (RTO transitions): Reverses pending `EARNING` transactions and marks `order.reselling.marginStatus = 'CANCELLED'`.
- Prevents unearned margins from ever maturing or crediting into the reseller's wallet.

### D. Proportional Margin Reversal & Negative Balance Policy (`reseller.service.js` & `manualReturn.service.js`)
- Extracted and centralized `reverseMargin(order, returnedItems, returnNo, adminUser)`.
- Calculates proportional margin reversal based on returned items line allocated margin.
- Appends `EARNING_RETURN` debit transaction in `AVAILABLE` status (or reverses pending transaction if order was still in hold).
- **Negative Balance Policy:** If a reversal arrives after payout, `availableBalance` turns negative (e.g. -₹60.00). All future payout requests are strictly blocked until future earnings automatically offset the deficit.

### E. Payout Request Pipeline & Guardrails (`reseller.service.js`, `reseller.controller.js`, `reseller.routes.js`)
- Reseller submits withdrawal via `POST /api/v1/reseller/payouts`.
- Enforces strict operational guardrails:
  1. Only `APPROVED` resellers are permitted.
  2. KYC verification is mandatory: `customer.kyc.status === 'VERIFIED'` (strictly PAN + Bank/UPI only, zero Aadhaar).
  3. Dynamic minimum payout enforcement: `amount >= settings.reselling.minPayout` (default ₹500.00 / 50,000 paise).
  4. Guard against duplicate / concurrent open payout requests (blocks if open request exists in `REQUESTED` or `APPROVED` status).
  5. Balance verification: `amount <= withdrawableBalance` (where `withdrawableBalance = Math.max(0, availableBalance - requestedPayouts)`).
- Generates sequential atomic `payoutNo` (`PAY-YYMM-XXXX`).

### F. Admin Payout Operations & CSV Export (`adminReseller.controller.js` & `adminPayout.routes.js`)
- `POST /api/v1/admin/payouts/:id/approve`: Moves status to `APPROVED`, emits `EVENT_NAMES.PAYOUT_APPROVED`.
- `POST /api/v1/admin/payouts/:id/mark-paid`: Records bank UTR reference string, sets `status: PAID`, records `settledAt`, and creates negative `PAYOUT` ledger transaction in `PAID` status.
- `POST /api/v1/admin/payouts/:id/reject`: Moves status to `REJECTED`, restoring withdrawable balance.
- `GET /api/v1/admin/payouts/export`: Exports CSV file formatted for corporate bank batch transfers.
- Protected by `requirePermission(PERMISSIONS.PAYOUTS_MANAGE)`.

### G. Reseller Portal Endpoints (`reseller.service.js`, `reseller.controller.js`)
- `GET /api/v1/reseller/wallet`: Dynamic balance computation without mutable stored balance fields (`pendingBalance`, `availableBalance`, `withdrawableBalance`, `lifetimeEarnings`, `totalPaidOut`).
- `GET /api/v1/reseller/orders`: Uses `serializeOrderForReseller` to expose margin and final price while redacting supplier costs and internal batch allocations.
- `GET /api/v1/reseller/payouts`: Reseller's own payout request history.

---

## 2. Test Verification

- **New Integration Suite (`resellerWalletAndPayoutsIntegration.test.js`):** **20/20 passing**
  1. Creates idempotent `PENDING` wallet earning upon COD delivery with hold period.
  2. Does not release earnings prematurely when cutoff is before hold expiration.
  3. Releases matured pending earnings to `AVAILABLE` and updates order `marginStatus`.
  4. Sets `marginStatus: OFFLINE` for prepaid orders and creates zero wallet ledger rows upon delivery.
  5. Reverses pending margin when an in-transit order is cancelled.
  6. Reverses pending margin when order returns to warehouse via RTO.
  7. Blocks unapproved customer from requesting a payout (`403 Forbidden`).
  8. Blocks approved reseller with unverified KYC from requesting a payout (`400 Bad Request`).
  9. Blocks withdrawal below dynamic `minPayout` threshold (`400 Bad Request`).
  10. Blocks withdrawal exceeding available balance (`400 Bad Request`).
  11. Successfully submits payout request and prevents duplicate open requests.
  12. Blocks staff without `payouts.manage` permission from approving or paying payouts (`403 Forbidden`).
  13. Allows staff with `payouts.manage` to approve payout requests.
  14. Exports approved and requested payouts to CSV for bank batch transfer.
  15. Admin marks payout paid with bank UTR reference and writes debit ledger transaction.
  16. Executes proportional margin reversal creating an `EARNING_RETURN` debit transaction.
  17. Enforces negative balance policy: negative balance blocks future payout requests and is offset by new earnings.
  18. `GET /api/v1/reseller/wallet` returns accurate dynamic balances and paginated transaction ledger.
  19. `GET /api/v1/reseller/orders` serializes orders without supplier cost or internal batch leaks.
  20. `GET /api/v1/reseller/payouts` lists reseller own payout request history.
- **Regression Suites:**
  - `manualReturns.test.js`: **8/8 passing**
  - `resellerLeakAndPrivacy.test.js`: **18/18 passing**
  - `resellerCheckoutIntegration.test.js`: **13/13 passing**
  - `resellerMeeshoPricing.test.js`: **27/27 passing**
  - All unit test suites: **145/145 passing** across 14 test suites
  - `npm run test:crm`: **19/19 passing**
  - `npm run test:storefront`: **3/3 passing**
- **Code Quality:**
  - `npm run lint`: **0 errors, 0 warnings**

