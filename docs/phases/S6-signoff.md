# Phase S6 Sign-Off: Reviews Moderation Desk & Returns Simplification

**Phase:** S6 — Reviews & Returns Simplification (§6.7)  
**Status:** COMPLETED & VERIFIED  
**Date:** 2026-11-16  
**Auditor / Implementer:** Google Antigravity Agent  
**Reference Documents:** `docs/YOUNORA_SIMPLIFY_AND_MOBILE_UX_PLAN.md` (§6.7, Phase S6), `AGENTS.md` (Karpathy Principles)

---

## 1. Executive Summary

Phase S6 implements complete reviews and returns simplification per `docs/YOUNORA_SIMPLIFY_AND_MOBILE_UX_PLAN.md` §6.7. All modifications adhere strictly to core engineering standards: surgical additive changes, integer paise money calculations (Rule 7), robust backward compatibility, plain English wording, and zero regressions across all workspaces.

### Key Capabilities Delivered:

1. **Review Photos Dropped from API & UI (§6.7):**
   - **Backend:** `createReviewSchema` and `updateReviewSchema` in `review.validation.js` make `photos` optional with an automatic default to `[]`. Review creation and updates save clean empty arrays (`photos: []`), and `getStorefrontReviews` delivers reviews without photo attachments, eliminating photo storage and processing overhead while maintaining additive schema backward compatibility.
   - **Storefront:** Removed legacy review photo galleries and thumbnail previews from `ProductDetailPage.jsx` across both dynamic verified customer reviews and fallback review cards.
   - **CRM:** Verified `ReviewListPage.jsx` displays concise customer review details without photo widgets.

2. **Streamlined Review Moderation Desk in CRM (§6.7):**
   - **Actions:** Clean Show (`status: 'VISIBLE'`), Hide (`status: 'HIDDEN'`), and Delete (`deleteReview`) actions per review row and in bulk operations.
   - **Filter Tabs:** Streamlined status filter with *All Statuses*, *Visible (Live)*, *Pending Moderation*, and *Hidden from Store*.
   - **Rating Aggregate Integrity:** Hiding or deleting a review automatically updates product aggregate ratings (`recalculateProductRatings` queries strictly `{ status: REVIEW_STATUS.VISIBLE }`), ensuring hidden reviews are excluded from storefront display and rating scores.
   - **Resilient Preprocessing:** `review.validation.js` accepts legacy `'APPROVED'` and `'REJECTED'` strings and maps them seamlessly to `'VISIBLE'` and `'HIDDEN'`.
   - **Atelier Response:** Admin reply schema accepts both `text` and legacy `reply` fields, enabling seamless atelier replies.

3. **Storefront "Call Us to Return" Integration (§6.7 / §7.5 / §7.8):**
   - **Settings Integration:** Added `returnPhone: '+91 98765 43210'` under both `store` and `returns` in `settings.model.js` and exposed via `getPublicConfig()` in `settings.service.js` with multi-tier fallback.
   - **Product Page (`ProductDetailPage.jsx`):** Renders a luxury "Easy Returns & Exchanges" concierge banner with direct `tel:${returnPhone}` click-to-call link below the Pincode Delivery Check.
   - **Customer Order Detail (`CustomerOrderDetailPage.jsx`):** Features a dedicated "Concierge Returns & Exchanges" card with direct click-to-call `tel:` link and "Lodge Online" link.
   - **Return Policy Page (`ReturnPolicyPage.jsx`):** Prominently displays a "Call Us to Initiate Return / Exchange" direct telephone concierge box connecting patrons directly with specialists.

4. **CRM Manual Returns Desk Polish (§6.7):**
   - **Item Restock Toggle:** Added explicit "Restock into FIFO batch inventory" checkbox per selected garment in `CreateReturnModal.jsx`, defaulting to `true` and allowing operators to quarantine damaged items without restocking.
   - **Phone Call Notes:** Replaced generic internal note field with a dedicated "Phone Call Notes / Patron Reason" field to record telephone return conversations.
   - **Backend Inventory Integration:** `manualReturn.service.js` and `manualReturn.validation.js` verify `restock !== false` before invoking `fifoService.processManualReturnStock`, ensuring accurate FIFO stock allocation and ledger lineage.

---

## 2. Acceptance Criteria Verification Matrix

| Criterion / Scenario | Plan Reference | Status | Verification Summary |
|---|---|---|---|
| **Review Photos Dropped** | Plan §6.7, Acceptance | **PASSED** | Review submission accepts/ignores `photos` and saves `photos: []`. Storefront and CRM do not render photo galleries or require photo uploads. |
| **Review Moderation Show / Hide / Delete** | Plan §6.7 | **PASSED** | Admin can toggle reviews to `VISIBLE` (Show) or `HIDDEN` (Hide) and delete permanently. Unit tests verify status transitions and API responses. |
| **Rating Integrity on Hide** | Plan §6.7, Acceptance | **PASSED** | `recalculateProductRatings` recalculates average ratings based exclusively on `status: REVIEW_STATUS.VISIBLE`. Hiding a review immediately updates product average stars. |
| **"Call Us to Return" Display** | Plan §6.7, §7.5, §7.8 | **PASSED** | `settings.store.returnPhone` is dynamically retrieved and rendered as a clickable `tel:` concierge block on `ProductDetailPage.jsx`, `CustomerOrderDetailPage.jsx`, and `ReturnPolicyPage.jsx`. |
| **Manual Returns Restock Toggle** | Plan §6.7, Acceptance | **PASSED** | Operators can choose whether to restock each item into its original FIFO batch. Damaged/quarantined items remain un-restocked when unchecked. |
| **Phone Return Call Notes** | Plan §6.7 | **PASSED** | `CreateReturnModal.jsx` captures patron phone call details and stores them in `manualReturn.notes` with audit trail. |

---

## 3. Test & Verification Results

1. **Linter Validation (`npm run lint`):**
   - **Result:** PASSED (0 errors, 0 warnings across all workspaces: `@younora/backend`, `@younora/crm`, `@younora/storefront`, `@younora/shared-constants`, `@younora/shared-ui`).
2. **Backend S6 Parity Unit Tests (`node --test apps/backend/tests/unit/s6Parity.test.js` & Jest):**
   - **Result:** 8 of 8 tests passed (100% verification of photo stripping, status preprocessors, admin reply dual-compatibility, FIFO restock toggle, and string alias preprocessing).
3. **Backend Cumulative Unit Tests (S4, S5, S6):**
   - **Result:** 3 test suites passed, 27 of 27 tests passed.
4. **CRM Frontend Test Suite (`npm test --workspace=@younora/crm`):**
   - **Result:** 9 test files passed, 71 of 71 tests passed (100%).
5. **Storefront Frontend Test Suite (`npm test --workspace=@younora/storefront`):**
   - **Result:** 5 test files passed, 42 of 42 tests passed (100%).
6. **Production Builds:**
   - `apps/crm`: Built successfully (`vite build`) in 8.43s with 0 errors.
   - `apps/storefront`: Built successfully (`vite build`) in 12.53s with 0 errors.

---

## 4. File Modification Registry

### Backend (`@younora/backend`)
- `apps/backend/src/modules/reviews/review.validation.js`:
  - `photos` made optional with default `[]`.
  - Added preprocessor mapping `'APPROVED' -> 'VISIBLE'` and `'REJECTED' -> 'HIDDEN'`.
  - `adminReplySchema` accepts both `text` and `reply`.
- `apps/backend/src/modules/reviews/review.service.js`:
  - `createReview` & `updateReview` save `photos: []`.
  - `getStorefrontReviews` returns reviews with `photos: []`.
- `apps/backend/src/modules/settings/models/settings.model.js`:
  - Added `returnPhone` with default `'+91 98765 43210'` under `store` and `returns`.
- `apps/backend/src/modules/settings/settings.service.js`:
  - Exposed `returnPhone` in `getPublicConfig()`.
- `apps/backend/src/modules/manualReturns/manualReturn.validation.js`:
  - Added `restock` boolean to return items and top level.
  - Added forgiving preprocessors for `condition`, `reason`, and `refund.mode`.
- `apps/backend/src/modules/manualReturns/manualReturn.service.js`:
  - Guarded FIFO restocking with `shouldRestock` check and captured `callNotes`.
- `apps/backend/tests/unit/s6Parity.test.js`:
  - New test suite covering all S6 parity requirements.

### CRM (`@younora/crm`)
- `apps/crm/src/pages/reviews/ReviewListPage.jsx`:
  - Aligned status filter and KPI counters with `VISIBLE`, `PENDING`, `HIDDEN`.
  - Aligned actions to Show, Hide, Delete, and Reply.
- `apps/crm/src/pages/returns/CreateReturnModal.jsx`:
  - Added per-item "Restock into FIFO batch inventory" checkbox.
  - Renamed note field to "Phone Call Notes / Patron Reason".
- `apps/crm/src/__tests__/returns_reviews_customers.test.jsx`:
  - Updated review moderation test assertion to match Show/Hide.

### Storefront (`@younora/storefront`)
- `apps/storefront/src/pages/ProductDetailPage.jsx`:
  - Removed review photo galleries from customer reviews.
  - Added "Easy Returns & Exchanges" concierge banner with `tel:${returnPhone}` link.
- `apps/storefront/src/pages/account/CustomerOrderDetailPage.jsx`:
  - Added "Concierge Returns & Exchanges" support card with `tel:${returnPhone}` link.
- `apps/storefront/src/pages/ReturnPolicyPage.jsx`:
  - Added direct click-to-call telephone concierge banner.
- `apps/storefront/src/__tests__/storefront_core.test.jsx` & `account_and_reseller.test.jsx`:
  - Added `getSettings` mock resolving `returnPhone`.

---

## 5. Proposed Git Commit & Tag

Per project rules, the following command is proposed for manual execution:

```bash
git add -A
git commit -m "feat(s6): reviews moderation, photo dropping, call-to-return concierge and manual returns restock toggle"
git tag simplify-s6
```
