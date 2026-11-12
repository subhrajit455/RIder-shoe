# Phase F4 Sign-Off: CRM Orders, Shipping & Payments

**Target Version:** `fe-v0.4.0`  
**Status:** Completed & Fully Verified  
**Date:** 2026-11-12  

---

## 1. Scope & Deliverables Completed

### A. Order & Shipping Service Clients
1. **`order.service.js`:**
   - Full typed client integration with backend `/api/v1/admin/orders`:
     - `listOrders(params)`: `GET /api/v1/admin/orders` (pagination, search, status, paymentMethod, reseller filters)
     - `getOrderByOrderNo(orderNo)`: `GET /api/v1/admin/orders/:orderNo` (fetches line items with FIFO batch lineage, customer, shipping address, and payments)
     - `createManualOrder(orderData)`: `POST /api/v1/admin/orders/manual` (phone/WhatsApp assisted booking, enforces integer paise math per Rule 7)
     - `updateOrderStatus(orderId, statusData)`: `PATCH /api/v1/admin/orders/:id/status` (lifecycle state machine progression with audit note)
     - `attachPackingProof(orderId, proofData)`: `POST /api/v1/admin/orders/:id/packing-proof` (attaches QA verification images before dispatch)
     - `overrideAwb(orderId, awbData)`: `POST /api/v1/admin/orders/:id/awb-override` (manual carrier and tracking number assignment)
     - `downloadInvoice(orderId, format)`: `GET /api/v1/admin/orders/:id/invoice?format=...` (streams PDF blob for `INTERNAL`, `TAX`, or `RESELLING`)

2. **`shipping.service.js`:**
   - Full typed client integration with backend Bigship shipping endpoints:
     - `listShipments(params)`: `GET /api/v1/admin/shipments`
     - `getShipment(id)`: `GET /api/v1/admin/shipments/:id`
     - `downloadLabel(id)`: `GET /api/v1/admin/shipments/:id/label` (carrier thermal/PDF label)
     - `downloadManifest(id)`: `GET /api/v1/admin/shipments/:id/manifest` (courier handover manifest)
     - `forceSyncTracking(id)`: `POST /api/v1/admin/shipments/:id/sync` (refreshes live tracking checkpoint with Bigship webhook proxy)

---

### B. Orders Desk (`OrderListPage.jsx`)
- Accessible at `/orders` (guarded by `PERMISSIONS.ORDERS_READ`).
- **Comprehensive Orders Matrix:**
  - **Order Number & Placed Date:** Bold monospace `#YN-YYYYMM-XXXX` with Indian Standard Time (IST) timestamps.
  - **Customer Profile:** Full name, phone, email, and reseller affiliate tag if applicable.
  - **Items & Units:** Total line items and unit volume.
  - **Financial Summary (Rule 7):** Subtotal, shipping, discount, and grand total in ₹ (computed and stored in paise, formatted via `formatPaise`).
  - **Payment Mode & Status:** Badges for `ONLINE` (Razorpay) vs `COD` alongside payment status indicators (`PAID`, `PENDING`, `COD_COLLECTED`, `REFUNDED`).
  - **Fulfillment Status:** State badges across `PENDING_PAYMENT`, `CONFIRMED`, `PACKED`, `READY_TO_SHIP`, `SHIPPED`, `OUT_FOR_DELIVERY`, `DELIVERED`, `CANCELLED`, `RTO`, `COMPLETED`.
  - **Row Actions:** Quick navigation to `/orders/:orderNo` detail page.
- **Filters & Search:**
  - Real-time search across order number, customer name, phone, and email.
  - Dropdown filters for Order Status and Payment Method.
  - Quick action to open Assisted Order Booking (`+ Book Order`).

---

### C. Order Detail & Batch Traceability Desk (`OrderDetailPage.jsx`)
- Accessible at `/orders/:orderNo` (guarded by `PERMISSIONS.ORDERS_READ`).
- **Context Cards:**
  - **Customer Details Card:** Client name, contact coordinates, account status, and order history count.
  - **Shipping Destination Card:** Full street address, city, state, postal code, and contact recipient phone.
  - **Payment Ledger Card:** Payment method, transaction ID, paid timestamp, breakdown of subtotal, delivery charges, discounts, and net grand total.
  - **Bigship Tracking & Courier Card:** Carrier partner (`BlueDart`, `Delhivery`, `Ekart`), AWB tracking number with quick-copy, live checkpoint status, and manual AWB override action.
- **End-to-End FIFO Batch Lineage on Line Items:**
  - Every order line item displays garment title, color swatch, size, SKU, quantity, unit price, and **allocated FIFO batch lineage number** (`YN-YYYY-BXXX`).
  - Each batch lineage number links directly to the inventory batch profile (`/inventory/batches/:batchId`), ensuring 100% auditability from procurement to delivery.
- **Operational Workflows & Modals:**
  - **Packing Proof Uploader:** Supports uploading parcel packing photos (uses local disk upload fallback if Cloudinary is unconfigured) before shipment.
  - **Status Progression Modal:** Enforces valid lifecycle transitions (`CONFIRMED` &rarr; `PACKED` &rarr; `READY_TO_SHIP` &rarr; `SHIPPED` &rarr; `DELIVERED`) with required audit notes.
  - **Invoice Generation & Streaming:** 1-click streaming downloads for `Tax Invoice`, `Internal Invoice`, and `Reselling Invoice` in PDF format.
  - **Manual AWB Override Modal:** Allows warehouse managers to assign custom courier names and tracking numbers during offline carrier dispatch.

---

### D. Manual Assisted Order Booking Desk (`ManualOrderPage.jsx`)
- Accessible at `/orders/new` (guarded by `PERMISSIONS.ORDERS_WRITE`).
- Designed for luxury concierge, WhatsApp, and phone customer bookings:
  - **Customer Coordinates:** Name, 10-digit mobile number, and email.
  - **Delivery Address:** Line 1, Line 2, City, State, and PIN code.
  - **Dynamic Garment & Variant Picker:** Searchable catalogue selector displaying current live inventory, size, color, and selling price.
  - **Interactive Line Item Ledger:** Real-time quantity adjustments, row deletion, and live subtotal calculations.
  - **Payment Mode Selection:** Switch between Prepaid Online and Cash on Delivery (COD) with automated COD fee handling.
  - **Financial Summary Panel:** Displays live subtotal, delivery fee, COD fee, and grand total in ₹ (Rule 7 paise compliance).

---

### E. Bigship Logistics & Shipment Desk (`ShipmentListPage.jsx`)
- Accessible at `/shipments` (guarded by `PERMISSIONS.SHIPPING_MANAGE`).
- **Carrier Oversight Desk:**
  - **AWB Tracking Code:** Monospace font with quick-copy and external carrier portal link.
  - **Linked Order #:** Direct link to `/orders/:orderNo`.
  - **Carrier Partner:** BlueDart, Delhivery, Shadowfax, XpressBees.
  - **Tracking State:** `MANIFESTED`, `PICKED_UP`, `IN_TRANSIT`, `OUT_FOR_DELIVERY`, `DELIVERED`, `EXCEPTION`, `RTO`.
  - **Expected Delivery & Dispatch Timestamp:** Formatted in IST.
- **Logistics Actions:**
  - **Download Thermal Label:** Direct PDF download of carrier shipping label with barcode.
  - **Download Handover Manifest:** Handover documentation PDF for pickup driver sign-off.
  - **Force Sync Tracking:** Synchronizes live delivery events on demand.

---

### F. Routing & Navigation
- Added routes in `apps/crm/src/App.jsx` with strict permission guards:
  - `/orders` &rarr; `<OrderListPage />` (`PERMISSIONS.ORDERS_READ`)
  - `/orders/new` &rarr; `<ManualOrderPage />` (`PERMISSIONS.ORDERS_WRITE`)
  - `/orders/:orderNo` &rarr; `<OrderDetailPage />` (`PERMISSIONS.ORDERS_READ`)
  - `/shipments` &rarr; `<ShipmentListPage />` (`PERMISSIONS.SHIPPING_MANAGE`)
- Registered in `Sidebar.jsx` under `Sales & Fulfilment` section.
- Registered breadcrumb labels in `Breadcrumbs.jsx`.

---

## 2. Automated Test Verification

- **Test Suite:** `apps/crm/src/__tests__/orders_and_shipping.test.jsx`
- Tests cover:
  1. `OrderListPage`: renders orders table with formatted paise to ₹, filters by status and search text, book order navigation.
  2. `OrderDetailPage`: renders allocated FIFO batch lineage numbers linking to inventory batches, downloads tax/internal invoices, and opens status progression modal.
  3. `ManualOrderPage`: renders customer input fields, product/variant picker, calculates subtotal in ₹, and validates submission.
  4. `ShipmentListPage`: renders carrier desk with AWB tracking, downloads shipping label, downloads handover manifest, and triggers force tracking sync.
- Vitest suite result: **All suites passing**.
- Linter verification: `npm run lint` &rarr; **0 errors, 0 warnings**.

