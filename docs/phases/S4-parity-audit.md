# Younora — Green Tree Parity Audit (Phase S4 & S5 Baseline)
**Date:** 16 Nov 2026 · **Status:** Complete (READ-ONLY AUDIT — ZERO CODE MODIFICATIONS) · **Spec:** `docs/GREENTREE_PARITY_SPEC.md`, `docs/YOUNORA_SIMPLIFY_AND_MOBILE_UX_PLAN.md`, `docs/PLAN.md` v3.2

---

## 1. Executive Summary & Specific Audit Inquiries

This audit benchmarks the current Younora codebase against Green Tree reference implementation (`reference/green-tree/New-Green-tree-Backend-main` and `reference/green-tree/green-tree-nursery-FE`) across Payments, Orders, Shipping, and Customer Management.

### Answers to Mandatory Specific Checks

| Check Question | Current Younora Status | Specific Files & Details | Parity Gap & Smallest Additive Solution |
|---|---|---|---|
| **1. How checkout handles COD today (advance %?)** | **100% Post-Pay (No Advance %)** | `apps/backend/src/modules/pricing/pricing.engine.js` (Lines 112–150)<br>`apps/backend/src/modules/checkout/checkout.service.js` | Today, COD orders set `payableNow = 0` and `codCollectAmount = orderTotal`, applying a flat ₹150 surcharge (`codFee`). There is no advance % calculation.<br>**Solution:** Add `settings.payments.codAdvanceOptions` (`[20, 50, 80]`). If COD is chosen, customer pays advance online via Razorpay (`payableNow = grandTotal * % / 100`), remainder is `dueAmount` collected on delivery. |
| **2. Whether Order has `payments[]`, `paidAmount`, `dueAmount`** | **MISSING** | `apps/backend/src/modules/orders/models/order.model.js` (Lines 60–75) | `order.payment` has only `{ method, status, paidAt, razorpayOrderId, razorpayPaymentId }`. There is no ledger array or partial payment accounting.<br>**Solution:** Add `paidAmount` (paise), `dueAmount` (paise), and `payments[]` (`amount, mode, reference, at, by, note`) to `order.model.js`. Add endpoint `POST /admin/orders/:orderNo/payments`. |
| **3. Whether Shipped requires courier + AWB in the API** | **NO (Not Enforced in API)** | `apps/backend/src/modules/orders/order.service.js` (Lines 205–255) | `order.service.js` transitions `order.status = 'SHIPPED'` without checking whether shipment details or AWB exist.<br>**Solution:** In `order.service.js` `updateOrderStatus()`, reject with 400 Bad Request if transitioning to `SHIPPED` without existing or incoming `courier` and `awb`. |
| **4. Whether customer login accepts mobile number** | **NO (Email Only)** | `apps/backend/src/modules/auth/auth.validation.js`<br>`apps/backend/src/modules/auth/auth.service.js` (Line 135) | `customerLoginSchema` strictly requires `email: z.string().email()`. `auth.service.js` queries only `Customer.findOne({ email })`.<br>**Solution:** Accept `identifier` in validation and resolve `identifier` as phone number (`/^[6-9]\d{9}$/`) or email in `auth.service.js`. |
| **5. Where the pincode shipping table lives** | **DOES NOT EXIST** | `apps/backend/src/modules/pricing/pricing.engine.js`<br>`apps/backend/src/modules/shipping/` | Today, shipping is either a flat fee fallback (`settings.shipping.flatFee` = ₹250) or dynamic Bigship API rates. There is no pincode-to-price table in the database.<br>**Solution:** Add `ShippingPrice` model (`pinCode`, `price` in paise), CRUD endpoints, and check `ShippingPrice` in `pricing.engine.js`. |

---

## 2. Row-by-Row Parity Analysis (Spec §2.1 to §2.5)

### 2.1 Payment Parity Analysis

| Row | Spec Requirement | Status | Existing Younora Files & Functions | Smallest Additive Change Needed |
|---|---|---|---|---|
| **2.1.1** | Keep Younora internals: server-side price calculation, webhook as truth, idempotency, single transaction. | **HAS** | `apps/backend/src/modules/pricing/pricing.engine.js`<br>`apps/backend/src/modules/payments/payment.service.js` (`handleWebhook`, `verifyPayment`)<br>`apps/backend/src/modules/checkout/checkout.service.js` (`placeOrder`) | Maintain 100% intact. |
| **2.1.2** | COD with advance (20 / 50 / 80%): advance paid online via Razorpay, `paidAmount = advance`, `dueAmount = total - advance`, `status = PARTIALLY_PAID`. | **DIFFERS** | `apps/backend/src/modules/settings/models/settings.model.js`<br>`apps/backend/src/modules/pricing/pricing.engine.js`<br>`apps/backend/src/modules/checkout/checkout.service.js`<br>`apps/backend/src/modules/checkout/checkout.validation.js` | 1. Add `codAdvanceOptions` to `settings.model.js`.<br>2. Accept optional `codAdvancePercent` in `checkout.validation.js`.<br>3. Compute `payableNow` and `codCollectAmount` in `pricing.engine.js`.<br>4. Add `PARTIALLY_PAID` to `PAYMENT_STATUS` in `shared-constants`. |
| **2.1.3** | Prepaid order: full amount paid online, `PAID`, `dueAmount = 0`. | **HAS** | `apps/backend/src/modules/pricing/pricing.engine.js`<br>`apps/backend/src/modules/payments/payment.service.js` | Set `order.paidAmount = grandTotal`, `order.dueAmount = 0`, and append to `order.payments[]` on payment capture. |
| **2.1.4** | Order payment history `payments[]`, `paidAmount`, `dueAmount = max(0, total - paidAmount)`. | **MISSING** | `apps/backend/src/modules/orders/models/order.model.js`<br>`apps/backend/src/modules/orders/pdf/invoicePdf.js` | Add `paidAmount`, `dueAmount`, and `payments[]` subdocument array to `order.model.js`. Compute `dueAmount` on pre-save. |
| **2.1.5** | Admin "Add payment" endpoint: `POST /admin/orders/:orderNo/payments`. | **MISSING** | `apps/backend/src/modules/orders/adminOrder.routes.js`<br>`apps/backend/src/modules/orders/adminOrder.controller.js`<br>`apps/backend/src/modules/orders/order.service.js` | Add endpoint receiving `{ amount, mode, reference, note }`, validating amount does not exceed `dueAmount`, appending to `payments[]`, and recalculating status. |
| **2.1.6** | Delivered with due > 0 prompts collection and records payment. | **MISSING** | `apps/crm/src/pages/orders/OrderDetailPage.jsx`<br>`apps/backend/src/modules/orders/order.service.js` | In CRM Order Detail, prompt *"Collected remaining ₹X?"* on status update to Delivered. If yes, record payment. |
| **2.1.7** | Cancel + refund: blocked after Shipped/Delivered; Razorpay refund of paid amount; stock restored. | **DIFFERS** | `apps/backend/src/modules/orders/order.service.js` (`_handleOrderCancellation`)<br>`apps/backend/src/modules/payments/razorpay.service.js` | In `_handleOrderCancellation`, if `order.payment.razorpayPaymentId` exists and `paidAmount > 0`, call `razorpay.payments.refund()` and record refund details. |
| **2.1.8** | Reselling interplay with advance COD: advance on `orderTotal`, courier collects `finalPrice - paidAmount`. | **DIFFERS** | `apps/backend/src/modules/pricing/pricing.engine.js`<br>`apps/backend/src/modules/checkout/checkout.service.js` | Update pricing engine for reseller COD with advance: `payableNow = Math.round((orderTotal * advancePercent) / 100)`, `codCollectAmount = resellerFinalPrice - payableNow`. |

---

### 2.2 Orders (CRM) Parity Analysis

| Row | Spec Requirement | Status | Existing Younora Files & Functions | Smallest Additive Change Needed |
|---|---|---|---|---|
| **2.2.1** | Order list columns: Order ID, Date, Customer, Items qty, Price, Paid / Due, Status, Source chip (Website / Admin). | **DIFFERS** | `apps/crm/src/pages/orders/OrderListPage.jsx`<br>`apps/backend/src/modules/orders/order.service.js` (`listOrders`) | Add `Paid / Due` column, `Source` chip, and Source filter tabs (All / Website / Admin) in `OrderListPage.jsx`. |
| **2.2.2** | Group-by-customer view with total due per customer ("Due ₹X" / "Fully Paid") as a tab. | **MISSING** | `apps/crm/src/pages/orders/OrderListPage.jsx` | Add "By Customer" tab aggregating orders per customer with total orders, total spend, and total due, matching Green Tree `AdminCustomerOrder.jsx`. |
| **2.2.3** | Order detail: items with batchNo -> Payment box (total, paid, due, history, Add payment) -> Shipping box -> timeline -> invoice -> Cancel. | **DIFFERS** | `apps/crm/src/pages/orders/OrderDetailPage.jsx` | Insert dedicated `Payment Box` with paid/due breakdown and `+ Add Payment` modal. Display `batchNo` in item rows. |
| **2.2.4** | Status labels shown to staff use Green Tree words: Pending, Processing, Shipped, Delivered, Cancelled. | **DIFFERS** | `packages/shared-ui/src/components/StatusChip.jsx`<br>`apps/crm/src/pages/orders/OrderListPage.jsx` | Add presentation status mapping function in frontend without altering database enum values. |

---

### 2.3 Shipping (Phase S5) Parity Analysis

| Row | Spec Requirement | Status | Existing Younora Files & Functions | Smallest Additive Change Needed |
|---|---|---|---|---|
| **2.3.1** | Shipping box in Order Detail: courier dropdown, AWB number, tracking URL, shipped date. | **DIFFERS** | `apps/crm/src/pages/orders/OrderDetailPage.jsx`<br>`apps/backend/src/modules/shipping/shipping.service.js` (`manualAwbOverride`) | Elevate manual shipping box to primary in `OrderDetailPage.jsx` with standard couriers dropdown. |
| **2.3.2** | Server-side rule: moving to Shipped requires courier + AWB. | **MISSING** | `apps/backend/src/modules/orders/order.service.js` (`updateOrderStatus`) | Reject status update to `SHIPPED` if `order.shipment.courier` or `order.shipment.awb` is missing. |
| **2.3.3** | Delivered is final (no further changes except Super Admin with reason). | **DIFFERS** | `apps/backend/src/modules/orders/order.service.js` (`ALLOWED_TRANSITIONS`) | Disallow status modifications once `DELIVERED`, unless executed by `SUPER_ADMIN` with audit note. |
| **2.3.4** | Customer sees courier + AWB (+ tracking link) on order page and invoice PDF; in-app notification on Shipped/Delivered. | **PARTIAL** | `apps/storefront/src/pages/OrderDetailPage.jsx`<br>`apps/backend/src/modules/orders/pdf/invoicePdf.js` | Prominently display courier name, AWB, and tracking link in Storefront Order Detail. |
| **2.3.5** | Shipping charge: admin table by pincode -> price (copy AdminShipping); Bigship behind `autoShipping=false`. | **MISSING** | `apps/backend/src/modules/pricing/pricing.engine.js`<br>`apps/backend/src/modules/shipping/` | Create `shippingPrice.model.js` (`pinCode`, `price` in paise), admin CRUD routes, and lookup in `pricing.engine.js`. |

---

### 2.4 Create Order (Invoice) Page (Phase S4) Parity Analysis

| Row | Spec Requirement | Status | Existing Younora Files & Functions | Smallest Additive Change Needed |
|---|---|---|---|---|
| **2.4.1** | Customer selection: search customer by mobile/name -> select, or Add new customer inline (temporary password generated and shown once). | **DIFFERS** | `apps/crm/src/pages/orders/ManualOrderPage.jsx`<br>`apps/backend/src/modules/users/adminCustomer.controller.js` | 1. Implement `POST /api/v1/admin/customers` with temp password generation.<br>2. Add mobile autocomplete combobox and `+ Add Customer` modal in `ManualOrderPage.jsx`. |
| **2.4.2** | Items by name / batchNo / SKU with color + size, price pre-filled, editable charges (discount, shipping, tax). | **DIFFERS** | `apps/crm/src/pages/orders/ManualOrderPage.jsx`<br>`apps/backend/src/modules/orders/adminOrder.controller.js` (`createManualOrder`) | Support search by `batchNo` in item picker; allow manual discount and custom shipping adjustment. |
| **2.4.3** | Payment mode + Paid now -> Due computed, Create & download invoice PDF with batchNo, paid, due, amount in words, source = ADMIN. | **DIFFERS** | `apps/crm/src/pages/orders/ManualOrderPage.jsx`<br>`apps/backend/src/modules/orders/pdf/invoicePdf.js` | Add payment modes (`CASH, UPI, BANK, COD`), `paidAmount` input (auto-calculates `dueAmount`), render paid/due in `invoicePdf.js`. |

---

### 2.5 Customers / Carts / Wishlists Parity Analysis

| Row | Spec Requirement | Status | Existing Younora Files & Functions | Smallest Additive Change Needed |
|---|---|---|---|---|
| **2.5.1** | Customers: list (name, mobile, orders, total spent, total due) + Add Customer (mobile, temp password) + detail. | **DIFFERS** | `apps/crm/src/pages/customers/CustomerListPage.jsx`<br>`apps/backend/src/modules/users/adminCustomer.controller.js` | Add `Total Due` column, add `+ Add Customer` modal in `CustomerListPage.jsx`. |
| **2.5.2** | Carts / Wishlists: read-only lists with search, product thumbnails, and `tel:` call button. | **DIFFERS** | `apps/crm/src/pages/marketing/CartListPage.jsx`<br>`apps/crm/src/pages/marketing/WishlistListPage.jsx` | Add clickable `tel:` links and product thumbnails in cart/wishlist tables. |
| **2.5.3** | Customer login works with mobile number (and email if present). | **MISSING** | `apps/backend/src/modules/auth/auth.validation.js` (`customerLoginSchema`)<br>`apps/backend/src/modules/auth/auth.service.js` (`loginCustomer`)<br>`apps/storefront/src/pages/CustomerLoginPage.jsx` | Update `customerLoginSchema` to accept 10-digit phone or email. In `loginCustomer`, query `{ phone }` or `{ email }`. Update storefront login input. |

---

## 3. Proposed Existing Files to Modify for Phase S4

### Backend (`apps/backend`)
1. `packages/shared-constants/src/index.js` — Add `PARTIALLY_PAID` to `PAYMENT_STATUS`.
2. `src/modules/settings/models/settings.model.js` — Add `payments.codAdvanceOptions` (`[20, 50, 80]`) and `payments.codAdvanceRequired`.
3. `src/modules/orders/models/order.model.js` — Add `paidAmount`, `dueAmount`, and `payments[]` subdocument array.
4. `src/modules/pricing/pricing.engine.js` — Support COD with advance % (`payableNow`, `codCollectAmount`).
5. `src/modules/checkout/checkout.validation.js` & `checkout.service.js` — Accept `codAdvancePercent`, create Razorpay order for advance.
6. `src/modules/payments/payment.service.js` — Handle advance payment capture, setting `PARTIALLY_PAID` and `paidAmount`.
7. `src/modules/orders/order.validation.js` & `adminOrder.routes.js` & `adminOrder.controller.js` & `order.service.js`:
   - Endpoint `POST /admin/orders/:orderNo/payments` (Add Payment).
   - In `_handleOrderCancellation`: automate Razorpay refund of `paidAmount`.
8. `src/modules/users/adminCustomer.controller.js` & `users.routes.js` — Endpoint `POST /admin/customers` (Add customer + temp password).
9. `src/modules/auth/auth.validation.js` & `auth.service.js` — Allow customer login with mobile number or email.
10. `src/modules/orders/pdf/invoicePdf.js` — Display Paid, Due, and amount in words.

### CRM (`apps/crm`)
1. `src/pages/orders/OrderListPage.jsx` — Add Paid/Due column, Source chip, and "By Customer" tab.
2. `src/pages/orders/OrderDetailPage.jsx` — Add Payment Box with payment history, `+ Add Payment` modal, and Green Tree status labels.
3. `src/pages/orders/ManualOrderPage.jsx` — Add customer mobile search, inline Add Customer modal, payment mode, paid/due inputs.
4. `src/pages/customers/CustomerListPage.jsx` — Add `+ Add Customer` modal and Total Due column.
5. `src/pages/marketing/CartListPage.jsx` & `WishlistListPage.jsx` — Add `tel:` call button.

### Storefront (`apps/storefront`)
1. `src/pages/CheckoutPage.jsx` — Add COD advance % selection (20 / 50 / 80%) with live "Payable Now" summary.
2. `src/pages/CustomerLoginPage.jsx` — Update input to accept Mobile Number or Email.
3. `src/pages/OrderDetailPage.jsx` — Display Green Tree status, courier + AWB, paid/due amounts.

---

## 4. Breaking Changes Needing User Approval

> [!NOTE]
> All proposed changes are **100% additive**; existing database documents and API contracts remain functional.

1. **COD Advance Requirement:**
   - *Detail:* If `settings.payments.codAdvanceRequired` is enabled, customer checkout for COD will require selecting an advance percentage (20 / 50 / 80%) and paying that portion online via Razorpay before the order is placed.
   - *Fallback:* If set to `false`, COD behaves as traditional 100% post-pay.
2. **Customer Login Identifier:**
   - *Detail:* Modifying `customerLoginSchema` from `email: z.string().email()` to `identifier: z.string()`.
   - *Impact:* Fully backward-compatible; existing email logins work unchanged, while 10-digit mobile numbers are now accepted.
3. **Cancellation Auto-Refund:**
   - *Detail:* Automatically issuing a Razorpay refund for `paidAmount` when admin cancels a confirmed order prior to shipping.
   - *Impact:* Matches Green Tree behavior. Prevents manual refund oversights.
