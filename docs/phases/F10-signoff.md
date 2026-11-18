# Phase F10 Sign-Off: Customer Account, Reseller Portal, Reviews & Returns

**Target Version:** `fe-v0.10.0`  
**Status:** Completed & Fully Verified  
**Date:** 2026-11-14  

---

## 1. Scope & Deliverables Completed

### A. Customer Authentication Pages (`apps/storefront/src/pages/auth/`)
1. **Customer Sign In (`LoginPage.jsx` at `/login`):**
   - Clean luxury aesthetic with Royal Navy (`#001244`) and Antique Gold (`#D4AF37`) palette.
   - Email and password input with show/hide password toggle.
   - Redirect path preservation (`from` state or `?redirect=` param) returning patrons to their intended action or `/account`.
   - Clear high-contrast error alerts and direct link to password recovery.
2. **Customer Registration (`RegisterPage.jsx` at `/register`):**
   - Full Name, Email, 10-digit Indian Mobile Number (`/^[6-9]\d{9}$/`), and Password (min 8 chars) validation.
   - Mandatory acknowledgment of Terms of Service and Privacy Policy.
   - Seamless account creation and immediate login session initialization.
3. **Password Recovery Desk (`ForgotPasswordPage.jsx` at `/forgot-password`):**
   - Secure password recovery requesting registered email.
   - **Rule 9 (Anti-Enumeration):** Displays consistent success confirmation regardless of email existence to prevent user enumeration.
4. **Passkey Reset Screen (`ResetPasswordPage.jsx` at `/reset-password`):**
   - Parses recovery `token` from URL query string.
   - Validates matching passwords (min 8 chars) and submits to `/api/v1/auth/customer/reset-password`.
5. **Email Identity Verification (`VerifyEmailPage.jsx` at `/verify-email`):**
   - Auto-verifies token from URL query string against `/api/v1/auth/customer/verify-email`.
   - Loading spinner, verified celebration state, and intuitive sign-in redirect.

---

### B. Customer Account Portal (`apps/storefront/src/pages/account/`)
1. **Account Shell & Navigation (`AccountLayout.jsx` at `/account`):**
   - Enforces authentication guard; redirects unauthenticated visitors to `/login`.
   - Luxury client header with user initial avatar, verified reseller indicator chip, and quick logout.
   - Sticky navigation menu: Profile & Addresses, My Orders & Tracking, Saved Wishlist, and In-App Notifications.
2. **Profile & Saved Address Book (`AccountProfilePage.jsx` at `/account/profile`):**
   - Client Personal Profile: Name, verified email (read-only), gender, and date of birth updating via `PATCH /api/v1/me`.
   - Password Update Card: Current password, new password, and confirmation with secure password policy.
   - Address Book Desk:
     - Displays saved address cards with Default status badges.
     - Add Address Modal: Recipient Name, 10-digit Phone, Street Address 1 & 2, City, State, 6-digit Pincode, and "Make Default" toggle.
     - 1-click "Make Default" and "Remove Address" actions.
3. **Customer Orders Desk (`CustomerOrdersPage.jsx` at `/account/orders`):**
   - Status filter tabs: All, Processing, Shipped (In Transit), Delivered, and Cancelled.
   - Order items card layout with thumbnail, title, size, color, and batch lineage number (`batchNo`).
   - Order totals strictly formatted in integer paise via `formatPaise` (Rule 7).
   - Direct download link for Official GST Tax Invoice PDF (`/api/v1/orders/:orderNo/invoices/tax`).
   - "Details & Tracking" CTA linking to single order view.
4. **Customer Order Detail & Live Tracking (`CustomerOrderDetailPage.jsx` at `/account/orders/:orderNo`):**
   - Comprehensive consignment timeline: Confirmed & Tailoring &rarr; Dispatched &rarr; In Transit &rarr; Delivered.
   - Live Bigship courier integration card displaying carrier name, AWB tracking number, and direct link to live tracking.
   - Items table with variant specifications, batch numbers, unit prices, and line totals.
   - Verified Review Submission Modal:
     - 5-Star rating picker.
     - Headline and comment (min 3 chars).
     - Garment fit assessment selector: True to Size, Runs Small, or Runs Large.
     - Submits verified review via `POST /api/v1/reviews`.
   - Order Cancellation Action:
     - Permitted for orders in `PENDING` or `CONFIRMED` states with cancellation reason dialog.
   - Direct link to initiate Concierge Return / Exchange pre-filled with order reference.
5. **Saved Haute Couture Wishlist (`WishlistPage.jsx` at `/wishlist` and `/account/wishlist`):**
   - Grid layout of saved garments with imagery, brand, fabric, and price ranges.
   - "Move to Bag" action: atomically adds item to active cart and removes from wishlist.
   - "Remove" action and empty state directing back to catalog.
6. **In-App Atelier Alerts (`CustomerNotificationsPage.jsx` at `/account/notifications`):**
   - Unread alerts pill and real-time notification stream (dispatch alerts, bespoke privileges).
   - "Mark all read", individual read toggle, and dismiss notification actions.

---

### C. Concierge Return Desk (`apps/storefront/src/pages/ReturnPolicyPage.jsx` at `/returns`)
1. **White-Glove 7-Day Return Policy:**
   - Highlights Younora's 3 core pillars: 7-Day Inspection Window, Unbroken Security Tag & Condition, and Complimentary Doorstep Pickup.
2. **Concierge Request Form Desk:**
   - Auto-pre-fills order reference from URL query parameter (`?orderNo=...`).
   - Captures client name, email, phone, nature of request (Size Exchange, Style Change, Defect/Flaw, Other), and specific alteration notes.
   - Submits directly to the unified concierge inbox via `POST /api/v1/store/enquiry`.
   - Confirmation card acknowledging assignment to a senior concierge specialist.

---

### D. Dedicated Reseller Partner Portal (`apps/storefront/src/pages/reseller/`)
1. **Reseller Partner Shell (`ResellerLayout.jsx` at `/reseller`):**
   - Royal Navy & gold luxury header with business name, active status pill, unique Reseller Code, and 1-click clipboard copy.
   - "Rules & Policies" modal detailing the 7-day margin clearance hold window, customer return reversals, and tax guidelines.
   - Navigation bar: Overview & KPIs, Reseller Orders, Wallet & Payouts, and Onboarding & KYC.
2. **Reseller Dashboard (`ResellerDashboardPage.jsx` at `/reseller`):**
   - 4 Primary Financial KPI Cards (all formatted in integer paise per Rule 7):
     - **Available For Payout:** Cleared funds ready for withdrawal.
     - **In 7-Day Hold Window:** Margins pending delivery return clearance.
     - **Total Margins Earned:** Cumulative commission across all orders.
     - **Total Withdrawn:** Settled disbursements to bank/UPI.
   - Recent Reseller Orders table with margin status chips and 1-click retail invoice download.
3. **Reseller Orders Desk (`ResellerOrdersPage.jsx` at `/reseller/orders`):**
   - Filter tabs: All, Available (Cleared), 7-Day Hold, In Transit (Expected), Paid Out, Reversed.
   - Consignment table displaying Wholesale Base Price, Customer Final Price, and Net Earned Margin (in paise).
   - Clearance status chips: `AVAILABLE`, `PENDING`, `EXPECTED`, `PAID`, `REVERSED`.
   - **White-Labeled Customer Retail Invoice Download:**
     - Downloads `/api/v1/orders/:orderNo/invoices/reselling` featuring the reseller's business name as sender and redacting all Younora wholesale costs.
4. **Reseller Wallet & Payout Desk (`ResellerWalletPage.jsx` at `/reseller/wallet`):**
   - Comprehensive ledger transaction history: Date, Type (`CREDIT`/`DEBIT`), Description, Reference Order No, Amount (+/-), and Running Balance.
   - Payout Withdrawal Requests history with status badges (`REQUESTED`, `APPROVED`, `PROCESSED`, `REJECTED`).
   - "Request Payout" modal:
     - Enforces ₹500 minimum withdrawal threshold (50,000 paise).
     - Validates available balance sufficiency.
     - Submits payout request via `POST /api/v1/reseller/payouts`.
5. **Reseller Onboarding & KYC Desk (`ResellerOnboardingPage.jsx` at `/reseller/activate`):**
   - 1-Click Instant Activation trigger for approved patrons.
   - Business branding configuration: Business Name and Sender Name.
   - Tax compliance: PAN input for Section 194-O TDS compliance.
   - Payout destination selector: Bank Account (Bank Name, Account Number, IFSC, Holder Name) or UPI Handle (`name@upi`).
   - Submits encrypted credentials via `POST /api/v1/reseller/apply` and updates patron state.

---

## 2. Verification & Test Suite Pass Rate

### A. Storefront Vitest Suite
```bash
npm test --workspace=@younora/storefront
```
- **Test Files:** 4 passed (4)
- **Tests:** 35 passed (35)
- **Pass Rate:** 100%
- **Suites:**
  - `components.test.jsx`: Design tokens and money utilities.
  - `storefront_core.test.jsx`: Header, Footer, PLP filters, PDP matrix, Batch authenticity, and CMS pages.
  - `checkout_and_payments.test.jsx`: Cart Page empty/item states, quantity stepper, coupon apply, Reselling Sheet NO/YES toggle and live margin, Checkout Page address & COD order placement, Order Success page, and Order Failed retry.
  - `account_and_reseller.test.jsx`:
    - Customer login, registration, forgot password (anti-enumeration), reset password, and email verification.
    - Account layout, address book management, order list with Rule 7 paise, and order detail with live tracking and verified review modal.
    - Wishlist "Move to Bag" and removal.
    - In-app notification stream and "mark all read".
    - Concierge Return Desk 7-day policy and form prefill.
    - Reseller dashboard 4 financial KPIs, orders list with margin status chips, retail invoice download, wallet ledger, payout withdrawal modal, and onboarding KYC.

### B. Full CRM Regression Suite
```bash
npm test --workspace=@younora/crm
```
- **Test Files:** 9 passed (9)
- **Tests:** 65 passed (65)
- **Pass Rate:** 100%

### C. Monorepo Linting
```bash
npm run lint
```
- **Result:** 0 errors, 0 warnings.

---

## 3. Git Release Artifacts Proposed
- **Commit Message:**
  ```text
  feat(storefront): implement customer account, reseller panel, verified reviews and concierge returns (Phase F10)
  ```
- **Release Tag:** `fe-v0.10.0`

