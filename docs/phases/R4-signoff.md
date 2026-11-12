# Younora — Phase R4 Sign-Off: Invoices, Packing Slip, Shipping Payload & Privacy Matrix

**Date:** 12 Nov 2026  
**Status:** Signed Off  
**Tag:** `reseller-r4`  
**Spec Reference:** `docs/RESELLER_RETROFIT.md` §4 (Phase R4) & `docs/PLAN.md` v3.2 §8.4, §9.7  

---

## 1. Scope & Implementation Summary

Phase R4 completes the dual invoice system, courier shipping payload, warehouse dispatch packing slip, and the server-side Privacy Matrix serializer gate with automated leak tests.

### A. Dual Invoices (`invoice.service.js` & `invoicePdf.js`)
- **`RESELLING` Invoice (`RINV/YYMM/XXXXX`):**
  - Customer-facing invoice generated for every reselling order.
  - In `FINAL_PRICE` mode (default), totals and line items reflect the customer's `finalPrice` (e.g. ₹500.00). Taxable amount and GST are back-calculated from `resalePrice` preserving integer paise.
  - In `BASE_PRICE` mode, totals reflect the wholesale base price; reseller margin is excluded from Younora's customer-facing invoice.
  - **Zero Privacy Leaks:** Excludes warehouse batch numbers, internal wholesale costs, and reseller margins.
  - Supports optional reseller `senderName` branding on the invoice header if `settings.reselling.senderNameEnabled` is true.
- **`INTERNAL` Invoice (`INV/YYMM/XXXXX`):**
  - Younora internal operational record (CRM only).
  - Contains wholesale base taxable value, full intra/inter-state GST split, wholesale realized grand total, reseller identity, and warehouse batch numbers.
  - Protected by strict RBAC: public/customer access returns `403 Forbidden`. Only staff with `resellers.view-sensitive` or `reselling-invoices.read` (or `SUPER_ADMIN`) can access.

### B. Dispatch Packing Slip (`invoicePdf.js`)
- For COD reseller orders, displays `COD TO COLLECT: INR [codCollectAmount]` (e.g. "COD TO COLLECT: INR 500.00").
- For Prepaid reseller orders, displays `PREPAID ORDER` with zero collection amount.
- Displays warehouse picking items (SKU, title, color/size, batch number, quantity) with zero supplier cost or reseller margin leak.

### C. Courier Payload (`createShipment.job.js` & `bigship.provider.js`)
- `collectable_amount`: Set to `order.pricing.codCollectAmount` for COD orders (e.g. ₹500), and `0` for prepaid.
- `order_items[].selling_price`: Set to `item.resalePrice || item.sellingPrice`.
- Wholesaler base costs, reseller margins, and private pricing are strictly isolated and never transmitted to Bigship.

### D. Server-Side Privacy Matrix (`resellingView.js`)
- Added `serializeOrderForCustomer`: Strips wholesale order total, payableNow, margins, reseller identity, cost prices, and warehouse batch numbers.
- Added `serializeOrderForReseller`: Shows wholesale order total, final price, derived margin, and margin status; strips internal batch numbers and supplier cost prices.
- Added `serializeOrderForStaff`: Dynamically redacts sensitive margin and wholesale base when staff lacks `resellers.view-sensitive`. Preserves warehouse batch numbers for order fulfillment.

---

## 2. Test Verification

- **New Integration Suite (`resellerLeakAndPrivacy.test.js`):** **18/18 passing**
  1. Generates both `INTERNAL` (`INV/`) and `RESELLING` (`RINV/`) invoices for reseller orders.
  2. Generates single standard `INTERNAL` invoice for normal non-reseller orders.
  3. Computes `RESELLING` invoice totals at `finalPrice` under `FINAL_PRICE` mode.
  4. Computes `RESELLING` invoice totals at base selling price under `BASE_PRICE` mode.
  5. Guaranteed zero leak in `RESELLING` PDF text (zero batch numbers, zero margin, zero wholesale base price).
  6. Verified batch numbers and wholesale total in `INTERNAL` PDF text.
  7. Verified packing slip displays `COD TO COLLECT: INR 500.00` and zero reseller margin.
  8. Verified packing slip for prepaid reseller order displays `PREPAID ORDER`.
  9. Customer / reseller blocked from downloading `INTERNAL` invoice for reseller orders (`403 Forbidden`).
  10. Reseller can download `RESELLING` invoice for their reseller order (`200 OK` PDF).
  11. Staff without `resellers.view-sensitive` blocked from downloading `INTERNAL` invoice (`403 Forbidden`).
  12. Staff with `resellers.view-sensitive` can download `INTERNAL` invoice (`200 OK` PDF).
  13. Super admin can download all invoice types.
  14. Normal customer can download standard internal invoice as their tax invoice.
  15. `serializeOrderForCustomer` strips wholesale base, margins, batches, and reseller identity.
  16. `serializeOrderForReseller` provides margin and final price but strips batch lineage.
  17. `serializeOrderForStaff` redacts margin and wholesale base when staff lacks `resellers.view-sensitive`.
  18. `serializeOrderForStaff` preserves margin and base total when staff has `resellers.view-sensitive`.
- **Regression Checkout Suites:**
  - `resellerCheckoutIntegration.test.js`: **13/13 passing**
  - `checkoutAndOrders.test.js`: **5/5 passing**
- **Unit Test Suites:** **91/91 passing** across 7 test suites
- **CRM Vitest Suite:** **19/19 passing** (`npm run test:crm`)
- **Storefront Vitest Suite:** **3/3 passing** (`npm run test:storefront`)
- **ESLint Code Quality:** **0 errors, 0 warnings** (`npm run lint`)

