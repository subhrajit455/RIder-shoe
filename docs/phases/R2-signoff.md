# Younora — Phase R2 Sign-Off: Pricing Engine Extension

**Date:** 12 Nov 2026  
**Status:** Signed Off  
**Tag:** `reseller-r2`  
**Spec Reference:** `docs/RESELLER_RETROFIT.md` §4 (Phase R2) & `docs/PLAN.md` v3.2 §8.1  

---

## 1. Scope & Implementation Summary

Phase R2 extends the pure pricing engine (`apps/backend/src/modules/pricing/pricing.engine.js`) to support the Meesho-style reselling financial pipeline. All modifications are strictly additive and backward-compatible with existing callers (`cart.service.js`, `checkout.service.js`, `order.service.js`).

### A. Extended Signature & Pipeline Additions
```javascript
function calculatePriceBreakup({
  items = [],
  reseller = null,        // New: { enabled, finalPrice, resellerId, resellerStatus }
  resellerShare = null,   // Legacy: preserved for backward-compatibility
  coupon = null,
  deliveryAddress = {},
  paymentMethod = 'ONLINE', // 'ONLINE' | 'COD'
  settings = {},
})
```

### B. Core Calculation Pipeline:
1. **Prepaid Discount Step (Online Only):**
   - When `paymentMethod === 'ONLINE'` and `settings.payments.prepaidDiscount.enabled === true`, applies configured percentage discount up to `maxPaise` cap.
   - For COD orders, prepaid discount is strictly zero.
2. **Base Order Total (Wholesale Revenue):**
   - Evaluates `netGoodsTotal - prepaidDiscount + shippingFee + codFee`.
3. **Reseller Margin Derivation:**
   - Reseller inputs `finalPrice`; engine computes:
     $$\text{margin} = \text{finalPrice} - \text{orderTotal}$$
   - Zero or negative margin throws `400 Bad Request`.
4. **Validation Guardrails:**
   - **MRP Ceiling:** Rejects final price exceeding cumulative MRP when `priceMayExceedMrp = false`.
   - **Category & Default Margin Caps:** Validates margin against category/store `%` and flat ₹ caps.
   - **Minimum Margin:** Validates margin against `minMarginPaise` threshold.
   - **Product Eligibility:** Rejects order if any item has `resellingEnabled = false`.
   - **Reseller Status:** Rejects if reseller is not `APPROVED`.
   - **Feature Flag Guard:** Rejects reselling activation if `settings.reselling.enabled = false`.
   - **Coupon Restriction:** Strictly blocks coupons on reseller orders unless `couponsAllowedOnResellerOrders = true`.
5. **Proportional Line Allocation & Remainder Resolution:**
   - Pro-rates margin across line items proportional to base line total.
   - Allocates any rounding division remainder to the line item with the largest base value.
   - Sets `item.resalePrice = item.baseSellingPrice + item.marginPerUnit` for customer-facing invoices.
6. **Payable Now & COD Collect Derivations:**
   - **Online:** `payableNow = orderTotal` (reseller pays base discounted wholesale via Razorpay), `codCollectAmount = 0`, `marginStatus = 'OFFLINE'`.
   - **COD:** `payableNow = 0`, `codCollectAmount = finalPrice` (courier collects full resale price from buyer), `marginStatus = 'PENDING'`.
7. **Dynamic Payment Method Switch:**
   - Switching between COD and Online dynamically recomputes prepaid discount and expands reseller margin for a fixed final price.

---

## 2. Test Verification

- **New Golden Test Suite (`resellerMeeshoPricing.test.js`):** **27/27 passing**
  - **Worked Example (PLAN §8.1):** Base ₹378 $\to$ Prepaid discount ₹33 $\to$ Base total ₹345 $\to$ Final ₹400 $\to$ Margin ₹55 (Online pays ₹345, courier collects ₹0).
  - **COD Reseller Breakup:** Zero prepaid discount, courier collects ₹450, reseller pays ₹0 now, `marginStatus = 'PENDING'`.
  - **Method Switch Recompute:** Dynamic margin expansion when switching COD $\to$ Online.
  - **Discount Capping:** Strict enforcement of `maxPaise` ceiling.
  - **Zero & Negative Margin Rejection:** Clean 400 Bad Request error handling.
  - **MRP Ceiling Enforcement & Bypass:** Validated against default enforcement and configurable bypass.
  - **Category Caps & Minimum Thresholds:** Enforced across percentage and rupee limits.
  - **Coupon Policy:** Strictly blocked by default; verified when enabled.
  - **Proportional Allocation & Remainder:** Verified single-item, multi-item, and largest-line remainder allocation.
  - **Multi-Quantity:** Accurate per-unit resale price division.
  - **Eligibility & Flag Guards:** Reseller status, product resellable flag, and global feature flag checks.
  - **Baseline Compatibility:** Standard non-reseller orders return identical figures and null reseller object.
  - **Tax Integrity:** Intra-state CGST/SGST and inter-state IGST splits verified.
- **Existing Pricing Suite (`pricingEngine.test.js`):** **31/31 passing** unchanged.
- **Total Backend Unit Tests:** **130/130 passing** across 12 suites.
- **CRM Tests:** **19/19 passing** (`npm run test:crm`).
- **Storefront Tests:** **3/3 passing** (`npm run test:storefront`).
- **Linter:** **0 errors, 0 warnings** (`npm run lint`).

