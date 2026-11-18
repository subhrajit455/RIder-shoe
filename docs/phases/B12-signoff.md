# Phase B12 Sign-Off: CMS, Enquiry, Dashboard & Reports

**Target Version:** `v0.12.0`  
**Status:** Completed & Fully Verified  
**Date:** 2026-11-10  

---

## 1. Scope & Deliverables Completed

### A. Storefront CMS & Content Architecture (Slice 1)
- **HomeSection Model (`apps/backend/src/modules/cms/models/homeSection.model.js`)**:
  - Configurable dynamic home section blocks with `type`, `title`, `subtitle`, `position`, `isActive`, `data`, and timestamps.
- **Admin CMS CRUD Endpoints (`cms.manage` permission or `SUPER_ADMIN`)**:
  - **Banners (`/api/v1/admin/banners`)**: Create, list with pagination/search, update, delete with schedule validation (`startsAt < endsAt`).
  - **Static Pages (`/api/v1/admin/pages`)**: Create, list, fetch by ID, update, delete with unique slug constraint and publishing toggle.
  - **Home Sections (`/api/v1/admin/cms/home-sections`)**: Full CRUD plus atomic drag-and-drop reordering endpoint `PATCH /reorder`.
- **Public Storefront Composites**:
  - `GET /api/v1/store/home`: Aggregated composite homepage response combining active banners, dynamic home sections, and navigation menus.
  - `GET /api/v1/store/pages/:slug`: Published static page retrieval by URL slug.

### B. Customer Enquiries & Concierge Inbox (Slice 2)
- **Customer Enquiry Model & Storefront Route (`POST /api/v1/store/enquiry`)**:
  - Concierge submission with validation for `name`, `email`, `phone`, `subject`, and `message`.
- **Staff Moderation & Reply System**:
  - `GET /api/v1/admin/enquiries`: Paginated CRM inbox with filters by status (`NEW`, `REPLIED`, `CLOSED`) and search.
  - `POST /api/v1/admin/enquiries/:id/reply`: Staff response logging with responder attribution and timestamp.
  - `PATCH /api/v1/admin/enquiries/:id/status`: Lifecycle state transitions.

### C. Executive Dashboard Analytics Engine (Slice 3)
- **Timezone Integrity (IST +05:30)**:
  - Indian Standard Time date boundary utility (`getIstDateRange`) enforcing operational midnight transitions at `00:00:00 IST`.
- **Executive Sales KPIs (§17 B12 Gate Reconciliation)**:
  - **Gross Sales**: Sum of all non-cancelled orders (`status != CANCELLED`).
  - **Net Sales**: Gross sales minus processed manual return refunds.
  - **Refunds**: Total refunds processed through manual returns.
  - **Orders Count**: Count of non-cancelled qualifying orders.
  - **Average Order Value (AOV)**: Integer paise computation `Math.round(grossSales / qualifyingOrdersCount)`.
- **Pipeline Breakdown & Payment Split**:
  - Order status distribution across all 8 lifecycle states.
  - Volume count/percent and revenue amount/percent breakdown comparing Prepaid (Online / Razorpay) vs COD.
- **Operational Health & Inventory Alerts**:
  - Low-stock counter (`stock <= 5`) and Out-of-stock counter (`stock === 0`).
  - Moderation queue: unapproved reviews (`PENDING`) and unread enquiries (`NEW`).
- **Reselling Liabilities & Sales Trend**:
  - Reseller orders count, gross reselling sales, total margin liability, and pending payout requests liability.
  - Daily sales trend time-series grouped by IST date (`YYYY-MM-DD`).

### D. Reports Generator & Multi-Format Exporter Engine (Slice 4)
- **RFC 4180 CSV Generator (`reportExporter.js`)**:
  - Safe escaping, quote handling, and newline formatting.
- **Reports Suite (`/api/v1/admin/reports/*`)**:
  - **Sales Register**: Order date, number, customer, status, payment method, tax breakdown (taxable, CGST, SGST, IGST, total GST), grand total.
  - **GST Tax Invoices Register**: Invoice number, type, IST date, order number, buyer name, place of supply (state and state code), taxable value, tax splits, invoice total.
  - **Batch-wise Inventory Audit**: Batch number, status, received date, supplier, cost per unit, total received, available, reserved, sold, returned, damaged counts.
    - **Cost & Supplier Redaction**: `costPerUnit`, `supplier`, and `availableStockCostValuationPaise` are strictly redacted unless user has `inventory.view-cost` permission or `SUPER_ADMIN` role.
  - **Manual Returns Register**: Return number, order number, return date, customer name, returned items, condition, restock status, refund amount, refund mode, refund status.
  - **Reselling Performance**: Reseller ID, name, email, phone, referral count, gross reselling sales, margin earned, margin reversed, pending payout liability.
  - **Customer Lifetime Value (LTV)**: Customer ID, name, email, phone, registered date, total orders count, lifetime spend (₹), return count.
- **Export Formats**:
  - Standard JSON response with metadata.
  - RFC 4180 streaming CSV export with `Content-Type: text/csv; charset=utf-8` and `Content-Disposition: attachment; filename=...`.

### E. Background Jobs Registry & Unpaid Order Expiry (Slice 5)
- **Central Jobs Registry (`apps/backend/src/jobs/index.js`)**:
  - Registers scheduled background tasks on app bootstrap:
    - `CREATE_FORWARD_SHIPMENT`
    - `RELEASE_RESELLING_HOLDS`
    - `EXPIRE_UNPAID_ORDERS`
- **Expire Unpaid Orders Job (`expireUnpaidOrders.job.js`)**:
  - Finds orders stuck in `PENDING_PAYMENT` past the expiry window (default 30 minutes).
  - Automatically cancels the orders, logs cancellation reason, and restores inventory allocations back to active batch stock.

---

## 2. Test Verification & Code Quality Metrics

| Check | Target | Achieved | Status |
|---|---|---|---|
| **Phase B12 Test Suite** | 2 test suites | 2 / 2 passed (13 / 13 tests) | ✅ PASS |
| **Monorepo Backend Test Suite** | 52 test suites | 52 / 52 passed (454 / 454 tests) | ✅ PASS |
| **ESLint Quality Check** | 0 errors, 0 warnings | 0 errors, 0 warnings | ✅ PASS |
| **Money Handling Standard** | Rule 7: Integer paise | 100% compliant | ✅ PASS |
| **Permission Control** | Strict RBAC | `cms.manage`, `reports.read`, `inventory.view-cost` verified | ✅ PASS |
| **Timezone Precision** | IST (+05:30) | Strict operational midnight alignment | ✅ PASS |

---

## 3. Test Suites Overview
- `tests/integration/cmsAndEnquiry.test.js` (Banners, Pages, Home Sections reordering, Customer Enquiries, Staff Replies)
- `tests/integration/dashboardAndReports.test.js` (Executive KPIs, Reconciliation Gate, All 6 Reports in JSON and CSV, Cost Gating, Expiry Job)
- Total monorepo backend test suite: **52 suites passing, 454 tests passing**.

