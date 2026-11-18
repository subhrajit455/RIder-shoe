# Phase B11 Sign-Off: Manual Returns & Reviews

**Target Version:** `v0.11.0`  
**Status:** Completed & Fully Verified  
**Date:** 2026-11-10  

---

## 1. Scope & Deliverables Completed

### A. Shared Constants, Counters & Proration Engine (Slice 1)
- **Shared Constants & Enums** (`@younora/shared-constants`):
  - `CONDITION`: `RESELLABLE`, `DAMAGED`.
  - `RETURN_REFUND_MODE`: `RAZORPAY`, `UPI`, `BANK`, `NONE`.
  - `MANUAL_RETURN_STATUS`: `OPEN`, `COMPLETED`.
  - `FIT_FEEDBACK`: `RUNS_SMALL`, `TRUE_TO_SIZE`, `RUNS_LARGE`.
  - `REVIEW_STATUS`: `VISIBLE`, `PENDING`, `HIDDEN`.
  - `MODERATION_MODE`: `AUTO`, `HOLD`.
- **Atomic Return Sequence Numbering**:
  - Sequential format `RET-YYMM-0001` generated atomically via `counters` collection (`key: return-YYMM`) in `apps/backend/src/core/utils/counters.js`.
- **Refund Proration Utility (`returnProration.js`)**:
  - Accurately prorates line-level coupon discounts and taxes.
  - Excludes non-refundable fees (shipping and COD charges) by default.
  - Caps refund amount at remaining paid order value to prevent over-refunding.

### B. Manual Returns Model, Inventory & Stock Movement Ledger (Slice 2)
- **ManualReturn Model (`apps/backend/src/modules/manualReturns/models/manualReturn.model.js`)**:
  - Tracks `returnNo`, `order`, `orderNo`, `customer`, `items`, `status`, `refund`, `resellerReversal`, `createdBy`, and timestamps.
- **FIFO Restock vs Damage Accounting (`fifo.service.js` `processManualReturnStock`)**:
  - **`RESELLABLE`**:
    - Restocks units directly into the **original batch** allocated to that order item.
    - Increments batch `qtyAvailable` and `qtyReturned`, decrements `qtySold`.
    - Automatically reactivates batch status to `ACTIVE` if it was exhausted.
    - Increments Variant `stock` and Product `totalStock`.
    - Logs an immutable `RETURN_RESTOCK` stock movement entry.
  - **`DAMAGED`**:
    - Units are written off and never returned to active stock.
    - Increments batch `qtyDamaged` and `qtyReturned`, decrements `qtySold`.
    - Variant and Product active stocks remain unchanged.
    - Logs an immutable `DAMAGE` stock movement entry with negative quantity.

### C. Refunds, Reseller Wallet Reversal & Manual Return Endpoints (Slice 3)
- **Refund Execution**:
  - `RAZORPAY`: Calls Razorpay refund API idempotently; appends refund details to `Payment.refunds`, updates payment status to `PARTIAL_REFUND` or `REFUNDED`, and order `payment.status`.
  - `UPI` / `BANK`: Records external reference ID and updates payment/order status.
  - `NONE`: No monetary refund (e.g. offline exchange voucher).
- **Reseller Commission Reversal (§9.4, §10)**:
  - If returned item belongs to a reseller order:
    - If commission transaction is `PENDING`, updates transaction to `REVERSED`.
    - If commission was already released to `AVAILABLE` (or paid), appends an immutable `EARNING_RETURN` debit transaction.
    - Reseller dynamic balance reflects reversal with zero drift.
- **Order State Machine & Auditing**:
  - Order item status transitions to `RETURNED`.
  - Appends order status history entry with return reference.
  - Writes audit log entry (`MANUAL_RETURN_RECORDED`).
  - Emits domain event `manual_return.recorded` (`EVENT_NAMES.MANUAL_RETURN_RECORDED`).
- **CRM Endpoints (`/api/v1/admin/manual-returns`)**:
  - `POST /api/v1/admin/manual-returns`: Record a manual return (`manual-returns.manage`).
  - `GET /api/v1/admin/manual-returns`: Paginated search and list of manual returns (`manual-returns.manage`).
  - `GET /api/v1/admin/manual-returns/:id`: Return detail by ID or `returnNo` (`manual-returns.manage`).

### D. Product Reviews Model, Verified Purchase Gate & Storefront (Slice 4)
- **Review Model (`apps/backend/src/modules/reviews/models/review.model.js`)**:
  - Fields: `customer`, `product`, `variant`, `order`, `isVerifiedPurchase`, `rating` (1–5), `title`, `comment`, `photos` (max 5), `fitFeedback`, `status`, `hiddenReason`, `bannedWordsDetected`, `adminReply`, `helpfulCount`, `helpfulUsers`, `reportedCount`, `reportedUsers`.
  - **Compound Unique Index**: `{ customer: 1, product: 1, order: 1 }` strictly enforces one review per product per order.
- **Verified Purchase Gate (§8.6)**:
  - Only customers with a `DELIVERED` or `COMPLETED` order containing the target product may review.
  - Non-purchasers receive 403 Forbidden; un-delivered orders receive 400 Bad Request; duplicate reviews receive 409 Conflict.
- **Automated Moderation & Banned Words Detection**:
  - Banned words list checked on creation/update. If detected, review status automatically held to `PENDING`.
  - Respects `settings.reviews.moderationMode` (`AUTO` vs `HOLD`).
- **Helpfulness & Abuse Flagging**:
  - `POST /api/v1/reviews/:id/helpful`: Idempotent per-customer upvoting.
  - `POST /api/v1/reviews/:id/report`: Abuse reporting with reported counter.
- **Public Storefront Safe Serializer**:
  - `GET /api/v1/store/products/:slug/reviews` & `GET /api/v1/reviews/product/:slug`:
    - Masks customer names for privacy (`Priya S.` or `Verified Buyer`).
    - Exposes rating breakdown (`{ 1, 2, 3, 4, 5 }`) and fit feedback percentages (`runsSmallPercent`, `trueToSizePercent`, `runsLargePercent`).

### E. Dynamic Rating Recalculation & Admin Review Moderation CRM (Slice 5)
- **Dynamic Rating Recalculation**:
  - Product `rating: { avg, count, breakdown }` only counts `VISIBLE` reviews.
  - Recalculated on review creation, status change (hide/show), deletion, and bulk moderation.
- **Admin Moderation Endpoints (`/api/v1/admin/reviews`)**:
  - `GET /api/v1/admin/reviews`: List reviews with filters (`status`, `rating`, `reported`, `search`, `productId`).
  - `PATCH /api/v1/admin/reviews/:id/status`: Hide, approve, or hold a review with reason (recalculates aggregates).
  - `POST /api/v1/admin/reviews/:id/reply`: Staff official concierge reply (`adminReply: { text, by, at }`).
  - `DELETE /api/v1/admin/reviews/:id`: Staff deletes inappropriate review (recalculates aggregates).
  - `POST /api/v1/admin/reviews/bulk-status`: Bulk status updates across multiple reviews (recalculates aggregates).

---

## 2. Gate Verification & Walkthrough Results

### 4 Manual Return Walkthrough Scenarios
1. **Scenario 1 (Resellable Restock)**:
   - Order delivered -> Manual return condition `RESELLABLE`.
   - Result: Batch `qtyAvailable` incremented (+1), `qtySold` decremented (-1), `qtyReturned` incremented (+1). Variant stock incremented (+1), Product `totalStock` incremented (+1). `RETURN_RESTOCK` movement ledger recorded. Order item status set to `RETURNED`.
2. **Scenario 2 (Damaged Write-Off)**:
   - Order delivered -> Manual return condition `DAMAGED`.
   - Result: Batch `qtyDamaged` incremented (+1), `qtySold` decremented (-1). Variant active stock and Product `totalStock` unchanged. `DAMAGE` stock movement ledger recorded with negative qty (-1).
3. **Scenario 3 (Partial Refund Proration & Razorpay Refund)**:
   - Multi-item order with coupon discount -> Return 1 item with `RAZORPAY` refund.
   - Result: Coupon discount prorated accurately to line total. Razorpay refund executed. Payment updated to `PARTIAL_REFUND`. Attempt to over-refund blocked with 400 Bad Request.
4. **Scenario 4 (Reseller Order Commission Reversal)**:
   - Reseller order delivered with commission -> Item returned.
   - Result: If pending, `WalletTransaction` marked `REVERSED`. If already available, debit `EARNING_RETURN` transaction created. Dynamic wallet balances updated with zero drift.

### Product Reviews & Ratings Verification
- Unverified review blocked with 403 Forbidden.
- Un-delivered order review blocked with 400 Bad Request.
- Duplicate review on same order + product blocked with 409 Conflict.
- Banned word auto-hold to `PENDING` with detected keywords recorded.
- Hidden review excluded from storefront and rating aggregates.
- Product ratings (`avg`, `count`, `breakdown`) dynamically accurate and updated on all moderation actions.
- Staff permission guards verified (`manual-returns.manage` and `reviews.manage`).

---

## 3. Verification Metrics & Test Suite Results

- **ESLint Linting**: 0 errors, 0 warnings across monorepo (`npm run lint`).
- **Phase B11 Integration Tests**:
  - `apps/backend/tests/integration/manualReturns.test.js`: 8/8 tests passed.
  - `apps/backend/tests/integration/reviewsAndModeration.test.js`: 15/15 tests passed.
- **Full Backend Monorepo Test Suite**:
  - **Total Test Suites**: 50 passed, 50 total (100%).
  - **Total Tests**: 441 passed, 441 total (100%).
  - **Snapshots**: 0.

---

## 4. Proposed Git Commit & Tag (For Manual Execution)

Per project guidelines, agents do not execute git commit or tag commands. The following commands are proposed for the user:

```bash
git add .
git commit -m "feat(returns-reviews): implement manual returns register, refunds, wallet reversal, product reviews and CRM moderation (Phase B11)"
git tag -a v0.11.0 -m "Phase B11: Manual Returns & Reviews"
```

