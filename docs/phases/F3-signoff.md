# Phase F3 Sign-Off: CRM Inventory & FIFO Batches

**Target Version:** `fe-v0.3.0`  
**Status:** Completed & Fully Verified  
**Date:** 2026-11-12  

---

## 1. Scope & Deliverables Completed

### A. Inventory & Batch Service Client (`inventory.service.js`)
- Full typed API integration with backend `@younora/backend` inventory endpoints:
  - `listBatches(params)`: `GET /api/v1/admin/batches` (pagination, filters, search)
  - `getBatch(id)`: `GET /api/v1/admin/batches/:id` (lineage, FIFO allocations)
  - `createBatch(data)`: `POST /api/v1/admin/batches` (auto batch number, variant items)
  - `receiveIntoBatch(id, data)`: `POST /api/v1/admin/batches/:id/receive`
  - `updateBatchStatus(id, data)`: `PATCH /api/v1/admin/batches/:id/status` (`ACTIVE`, `EXHAUSTED`, `QUARANTINED`)
  - `searchBatches(q)`: `GET /api/v1/admin/batches/search?q=...`
  - `downloadReceiveTemplate()`: `GET /api/v1/admin/batches/import/template` (Excel blob)
  - `importStockReceipts(file)`: `POST /api/v1/admin/batches/import` (multipart/form-data)
  - `adjustStock(data)`: `POST /api/v1/admin/inventory/adjust` (atomic transaction)
  - `listMovements(params)`: `GET /api/v1/admin/inventory/movements` (audit trail)
  - `listLowStock(params)`: `GET /api/v1/admin/inventory/low-stock`
  - `getBatchWiseReport(params)`: `GET /api/v1/admin/reports/batch-wise`

---

### B. FIFO Batch Lineage & Stock Desk (`BatchListPage.jsx`)
- Accessible at `/inventory/batches` (guarded by `PERMISSIONS.INVENTORY_READ`).
- **Comprehensive Lineage Table:**
  - **Batch Lineage #:** Bold monospace with batch icon.
  - **Couture Garment:** Garment name, thumbnail, and SKU root.
  - **Supplier & Ref:** Supplier name and delivery challan/invoice ref.
  - **Received Date:** Localized to Indian Standard Time (IST).
  - **Available / Received:** Unit counts with dynamic availability percentage and color-coded progress bar.
  - **Cost / Unit (₹):** Strictly redacted unless staff has `inventory.view-cost` permission or `SUPER_ADMIN` role (Rule 7: integer paise formatted as ₹).
  - **Status Badge:** `ACTIVE` (emerald), `EXHAUSTED` (slate), `QUARANTINED` (amber).
  - **Row Actions:** View full lineage detail (`Eye`).
- **Toolbar & Actions:**
  - Real-time search by batch number or supplier ref.
  - Garment filter and lifecycle status filter.
  - Quick action buttons: `+ Receive Stock`, `Stock Adjustments`, and `Template` download.

---

### C. Batch Lineage Detail Desk (`BatchDetailPage.jsx`)
- Accessible at `/inventory/batches/:id` (guarded by `PERMISSIONS.INVENTORY_READ`).
- **Overview Cards:**
  - **Linked Couture Garment Card:** Thumbnail, category, audience badge, and quick jump to Garment Matrix editor.
  - **Procurement & Provenance Card:** Supplier name, challan ref, receipt date in IST, unit cost, and quality inspection notes.
  - **FIFO Stock Accounting Grid:** Received, Available, Allocated (Sold to orders), and Damaged/Adjusted counts.
- **Variant Breakdown Table:**
  - Per-variant FIFO accounting: Variant SKU, Size, Color, Units Received, Units Allocated (Sold), Damaged/Adjusted, and Available.
  - Unit cost price (guarded by `canViewCost`).
- **Lifecycle Management:**
  - `Change Status` modal to switch between `ACTIVE`, `QUARANTINED`, and `EXHAUSTED` with mandatory audit notes.
  - Direct shortcuts to `Adjust Stock` in this batch and `Movement Ledger` filtered to this batch.

---

### D. Receive Stock Workflow (`ReceiveStockPage.jsx`)
- Accessible at `/inventory/receive` (guarded by `PERMISSIONS.INVENTORY_WRITE`).
- **Step-by-Step Intake Form:**
  - **Step 1 (Garment Selection):** Searchable dropdown fetching garment specification and live variant matrix.
  - **Step 2 (Batch Metadata):** Auto-generated batch number (`YN-YYYY-BXXX`) with override capability, receipt date in IST, default unit cost in ₹, supplier name, invoice ref, and quality inspection notes.
  - **Step 3 (Variant Allocation Grid):** Table of variants with size, color, current stock, quantity input, and custom cost override per variant.
  - **Procurement Summary Banner:** Real-time counter of total units being ingested and total investment in ₹ (Rule 7 integer paise compliance).
  - On submission, calls `inventoryService.createBatch` and redirects to the lineage ledger with success toast.

---

### E. Stock Adjustments Desk (`StockAdjustmentsPage.jsx`)
- Accessible at `/inventory/adjustments` (guarded by `PERMISSIONS.INVENTORY_WRITE`).
- **Features:**
  - Immutable audit warning notice detailing transaction safety.
  - Garment and variant selector showing current available stock.
  - Optional target batch selector (or auto-allocated oldest FIFO batch).
  - Adjustment Type toggle: `Deduct Stock` (rose) vs `Add Stock` (emerald).
  - Quantity input (validates non-zero positive integer).
  - Standard reason codes: `STOCK_RECONCILIATION`, `DAMAGE_WRITE_OFF`, `QUARANTINE`, `THEFT_LOSS`, `OTHER`.
  - Mandatory audit note (min 3 characters).

---

### F. Stock Movement Audit Ledger (`MovementLedgerPage.jsx`)
- Accessible at `/inventory/movements` (guarded by `PERMISSIONS.INVENTORY_READ`).
- **Immutable Transaction Ledger Table:**
  - Timestamp in IST.
  - Movement type badges: `RECEIPT` (blue), `SALE` (purple), `RETURN RESTOCK` (emerald), `DAMAGE` (rose), `ADJUSTMENT` (amber), `RESERVE` (amber).
  - Variant SKU & Garment name.
  - Batch Lineage number.
  - Quantity delta: `+10` (green), `-1` (rose).
  - Stock before &rarr; after balance.
  - Reference ID (Order ID, manual return, or adjustment note).

---

### G. Low Stock & Out-of-Stock Alerts Desk (`LowStockPage.jsx`)
- Accessible at `/inventory/low-stock` (guarded by `PERMISSIONS.INVENTORY_READ`).
- Summary KPI cards: Total at-risk variants, Out-of-stock count, and replenishment mode.
- Filter pill: All low-stock alerts vs Out-of-stock only (0 units).
- Direct 1-click `Receive Stock` action button per at-risk variant.

---

### H. Global Topbar Batch Search Modal (`GlobalBatchSearchModal.jsx`)
- Embedded directly in `Topbar.jsx`.
- Pressing `Enter` on the Topbar search box (`Search batch #...`) opens the global batch inspection modal.
- Calls `inventoryService.searchBatches(q)` and displays the batch card, linked garment, FIFO units (received, available, sold, damaged), supplier info, and a 1-click link to open full lineage detail.

---

## 2. Testing & Verification

- **Linter Check:** `npm run lint` &rarr; **0 errors, 0 warnings**.
- **Vitest CRM Suites:** `npm test --workspace=@younora/crm` &rarr; **33 / 33 passed across all 4 test suites**:
  1. `components.test.jsx`: 13 / 13 passed
  2. `auth_and_shell.test.jsx`: 6 / 6 passed
  3. `catalog.test.jsx`: 7 / 7 passed
  4. `inventory.test.jsx`: 7 / 7 passed
- **Backend SKU & Integration Tests:** `npm test --prefix apps/backend tests/unit/sku.test.js` &rarr; **4 / 4 passed**.

