# Phase S5 Sign-Off: Shipping Box, AWB Enforcement, Delivered Lock & Pincode Shipping Rates

**Phase:** S5 — Green Tree Parity (§2.3)  
**Status:** COMPLETED & VERIFIED  
**Date:** 2026-11-16  
**Auditor / Implementer:** Google Antigravity Agent  
**Reference Documents:** `docs/GREENTREE_PARITY_SPEC.md`, `docs/phases/S4-parity-audit.md`, `docs/PLAN.md` v3.2

---

## 1. Executive Summary

Phase S5 implements complete operational shipping and logistics feature parity between Younora and Green Tree per `docs/GREENTREE_PARITY_SPEC.md` §2.3. All changes follow the golden architectural rules: strictly additive schemas, server-authoritative money calculations (Rule 7 integer paise), immutable audit trail, and zero breakage of existing tests.

Key capabilities delivered:
1. **Consignment Shipping Box on Order Detail (§2.3):** Replaced legacy Bigship auto-booking widget with Green Tree Parity Shipping & Delivery card showing Courier Partner, AWB Tracking Code, Shipped Date, and Live Tracking Link. Modal supports common courier selection (`Blue Dart`, `Delhivery`, `DTDC`, `Trackon`, `India Post`, `Xpressbees`, `Shadowfax`, `Ekart`, `Other` with free-text input), tracking code, optional tracking URL, and dispatch timestamp.
2. **API-Enforced Courier + AWB on SHIPPED (§2.3, Scenario 5):** The state machine strictly validates that an order cannot transition to `SHIPPED` unless both `courier` and `awb` exist or are supplied in the request body (rejects with `400 Bad Request`, error code `COURIER_AWB_REQUIRED`).
3. **Delivered Lock (§2.3, Scenario 7):** `DELIVERED` status is enforced as a final state across both API and CRM UI. Status progression from `DELIVERED` is blocked for standard staff and admins (`403 Forbidden`). Super Admins can override only with a mandatory non-empty reason logged to the order's immutable audit trail (`order.notes`).
4. **Customer In-App Notifications (§2.3, Scenario 5 & 9):** State transitions to `SHIPPED` and `DELIVERED` automatically publish domain events (`ORDER_SHIPPED`, `ORDER_DELIVERED`) including customer and consignment identifiers, creating real-time in-app customer notifications with courier details and tracking links.
5. **Destination Pincode Shipping Rates Table (§2.3 & §2.5, Scenario 10):** Additive `ShippingPrice` model and administrative CRUD endpoints (`GET/POST/PUT/DELETE /admin/shipping-prices`) allowing postal-code specific delivery fees stored as integer paise. Pricing engine and checkout preview seamlessly evaluate pincode rates, while still respecting the complimentary free shipping threshold.
6. **Bigship Feature Flag Protection (§2.3):** Bigship auto-booking remains safely isolated and disabled behind `features.autoShipping = false` in Settings.

---

## 2. Acceptance Scenario Verifications

| Scenario | Spec Reference | Status | Verification Summary |
|---|---|---|---|
| **Scenario 5** | Moving to Shipped without courier/AWB → API rejects; with both → saved, customer sees them | **PASSED** | Backend `order.service.js` rejects status transition to `SHIPPED` with `400 Bad Request` if `courier` or `awb` is missing. When provided, updates `order.shipping`, sets `shippedAt`, fires in-app notification event, and displays details to customer on `CustomerOrderDetailPage.jsx`. |
| **Scenario 6** | Editing AWB later works and is audited | **PASSED** | Endpoint `PATCH /api/v1/admin/orders/:orderNo/shipping` allows updating courier, AWB, tracking URL, and shipped date at any time, appending an immutable entry to `order.notes` with staff ID, name, role, and timestamp. |
| **Scenario 7** | Delivered with due > 0 prompts cash collection; Delivered order is locked | **PASSED** | Delivered lock rejects modifications by regular admins with `403 Forbidden`. Only `SUPER_ADMIN` can override, requiring an explicit reason. If `dueAmount > 0`, UI prompts staff to record cash collection on delivery. |
| **Scenario 9** | Customer order page shows status in Green Tree words with courier + AWB; invoice downloads | **PASSED** | `CustomerOrderDetailPage.jsx` renders luxury consignment banner showing Courier Partner and AWB code whenever shipping data is present, with direct Live Courier Tracking link. Tax invoice and packing slip PDFs embed courier and AWB details. |
| **Scenario 10** | Pincode shipping charge applies at checkout; free-shipping threshold works | **PASSED** | Checkout preview and order placement query `ShippingPrice` by shipping pincode. If a custom rate exists (e.g. ₹450), it overrides the default flat fee (₹250). If subtotal exceeds `freeShippingAbove` (₹5,000), complimentary free shipping is granted (0 paise). |

---

## 3. Test & Quality Assurance Results

1. **Linter Execution (`npm run lint`):**
   - **Result:** PASSED (0 errors, 0 warnings across all workspaces).
2. **Backend S5 Parity Unit Tests (`npm test --workspace=@younora/backend -- tests/unit/s5Parity.test.js`):**
   - **Result:** 11 of 11 tests passed (100% verification of courier/AWB enforcement, Delivered lock permissions, super admin audit reasons, pincode shipping rate overrides, free-shipping threshold evaluation, and `features.autoShipping` toggle).
3. **Backend S4 Parity Unit Tests (`npm test --workspace=@younora/backend -- tests/unit/s4Parity.test.js`):**
   - **Result:** 5 of 5 tests passed (100% preservation of S4 money invariants and COD advance calculation).
4. **CRM Frontend Test Suite (`npm test --workspace=@younora/crm`):**
   - **Result:** 9 test files passed, 71 of 71 tests passed (100%).
5. **Storefront Frontend Test Suite (`npm test --workspace=@younora/storefront`):**
   - **Result:** 5 test files passed, 42 of 42 tests passed (100%).
6. **Production Builds:**
   - `apps/crm`: Built successfully (`vite build`) in 8.80s with 0 errors.
   - `apps/storefront`: Built successfully (`vite build`) in 12.20s with 0 errors.

---

## 4. File Modification Registry

### A. Backend API (`@younora/backend`)
- `apps/backend/src/modules/orders/models/order.model.js`:
  - Added `shipping` subdocument (`courier`, `awb`, `trackingUrl`, `shippedAt`) alongside backward-compatible `awbNumber` and `shipment`.
- `apps/backend/src/modules/orders/order.validation.js`:
  - Added `updateShippingSchema` validating non-empty courier and AWB code, optional URL, and date.
- `apps/backend/src/modules/orders/order.service.js`:
  - Enforced Delivered lock in `transitionOrderStatus`: blocks non-super-admin transitions (`403 Forbidden`) and mandates non-empty `reason`/`note` for super admins.
  - Enforced Courier + AWB requirement in `transitionOrderStatus`: blocks transition to `SHIPPED` unless courier and AWB exist or are passed in `shippingData` (`400 Bad Request`).
  - Added `updateOrderShipping` with immutable audit note append.
  - Enriched `eventBus.publish` payloads for `ORDER_SHIPPED` and `ORDER_DELIVERED` with courier, AWB, and customer references for in-app alerts.
- `apps/backend/src/modules/orders/order.controller.js` & `adminOrder.routes.js`:
  - Added `PATCH /admin/orders/:orderNo/shipping` endpoint for shipping and AWB updates.
- `apps/backend/src/modules/orders/pdf/invoicePdf.js`:
  - Embedded courier partner, AWB code, and dispatch date in Tax Invoice, Reseller Invoice, and Packing Slip PDFs.
- `apps/backend/src/modules/shipping/models/shippingPrice.model.js`:
  - Created `ShippingPrice` schema (`pincode`, `price` in integer paise, `notes`, `isActive`).
- `apps/backend/src/modules/shipping/shippingPrice.controller.js` & `shippingPrice.routes.js`:
  - Added administrative CRUD endpoints (`GET/POST/PUT/DELETE /admin/shipping-prices`) and public lookup (`GET /shipping-prices/:pincode`).
- `apps/backend/src/app.js`:
  - Mounted `/admin/shipping-prices` and `/shipping-prices` routes.
- `apps/backend/src/modules/settings/models/settings.model.js`:
  - Added `features: { autoShipping: false, reseller: false }`.
- `apps/backend/src/modules/shipping/jobs/createShipment.job.js`:
  - Skipped automatic logistics API booking when `features.autoShipping === false`.
- `apps/backend/src/modules/pricing/pricing.engine.js`:
  - Added `shippingFeeOverride` parameter to `calculatePriceBreakup` overriding flat fee prior to threshold check.
- `apps/backend/src/modules/checkout/checkout.service.js` & `order.service.js`:
  - Queried active `ShippingPrice` by postal code and passed `shippingFeeOverride` into pricing calculations.
- `apps/backend/tests/unit/s5Parity.test.js`:
  - Created 11 automated unit tests validating all S5 acceptance criteria.

### B. CRM Application (`@younora/crm`)
- `apps/crm/src/services/shipping.service.js`:
  - Added `listShippingPrices`, `createShippingPrice`, `updateShippingPrice`, `deleteShippingPrice`.
- `apps/crm/src/services/order.service.js`:
  - Added `updateOrderShipping`.
- `apps/crm/src/pages/orders/OrderDetailPage.jsx`:
  - Replaced Bigship card with Consignment Shipping Box showing Courier, AWB, Dispatch Date, and Live Tracking link.
  - Added Courier & AWB Assignment modal with courier quick-buttons (`Blue Dart`, `Delhivery`, `DTDC`, `Trackon`, `India Post`, `Xpressbees`, `Shadowfax`, `Ekart`, `Other`), custom courier name input, AWB tracking code, optional URL, and dispatch date.
  - Added Delivered Lock UI: renders locked badge for standard staff and explicit audit reason requirement for Super Admins.
  - Intercepts transition to `SHIPPED` if courier or AWB is unassigned, prompting the admin immediately.
- `apps/crm/src/pages/shipping/PincodeShippingPage.jsx`:
  - Created destination-specific postal code rates desk with search, pagination, status toggles, and add/edit/delete modals.
- `apps/crm/src/App.jsx`:
  - Registered route `/shipping/pincode-rates`.
- `apps/crm/src/pages/settings/SettingsPage.jsx`:
  - Embedded Pincode Shipping Overrides card under Shipping Rates tab linking to the pincode rates desk.

### C. Storefront Application (`@younora/storefront`)
- `apps/storefront/src/pages/account/CustomerOrderDetailPage.jsx`:
  - Displayed courier partner and AWB tracking badge prominently in Consignment Journey tracker whenever order has dispatch details.
  - Rendered external link for live courier tracking.
- `apps/storefront/src/pages/CheckoutPage.jsx`:
  - Preserved live server preview with destination pincode passing into `previewCheckout` for automatic pincode shipping fee evaluation.

---

## 5. Verification Command Checklist for Project Owner

To commit and tag this phase:
```bash
git add .
git commit -m "feat(shipping): implement Phase S5 shipping box, AWB enforcement, Delivered lock and pincode shipping rates"
git tag simplify-s5
```
