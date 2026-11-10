# Reports Generator & Exporter Engine

## Overview
The Reports module provides comprehensive reporting, financial audits, and multi-format exports (JSON and RFC 4180 streaming CSV) across commerce domains (§15, §17 B12).

## Reports Implemented
1. **Sales Register Report (`/api/v1/admin/reports/sales`):**
   - Date range, order number, customer name, order status, payment method, tax breakdown (taxable amount, CGST, SGST, IGST, total GST), shipping fee, grand total.
2. **GST Tax Invoices Register Report (`/api/v1/admin/reports/gst-invoices`):**
   - Invoice number, invoice type, IST date, order number, buyer name, place of supply (state and state code), taxable value, GST tax splits (CGST, SGST, IGST), invoice total.
3. **Batch-Wise Inventory Audit Report (`/api/v1/admin/reports/batch-wise`):**
   - Batch number, status, received date, supplier, cost per unit, total received, available, reserved, sold, returned, and damaged counts.
   - **Cost Redaction:** `supplier`, `costPerUnit`, and `availableStockCostValuationPaise` are strictly redacted unless user has `inventory.view-cost` permission or `SUPER_ADMIN` role.
4. **Manual Returns Register Report (`/api/v1/admin/reports/manual-returns`):**
   - Return number, order number, customer name, date, items returned with condition (`RESELLABLE` / `DAMAGED`), restocked status, refund amount, refund mode, refund status.
5. **Reselling Performance Report (`/api/v1/admin/reports/reselling`):**
   - Reseller ID, name, email, phone, referral count, gross reselling sales, total margin earned, total margin reversed, payout requests count, pending payout liability.
6. **Customer Lifetime Value (LTV) Report (`/api/v1/admin/reports/customers`):**
   - Customer ID, name, email, phone, registered date, total orders count, lifetime spend (₹), return count.

## Export Engine
- Standard `format=json` (default): returns structured objects and metadata.
- Export `format=csv`: streams RFC 4180 compliant CSV format with proper headers:
  - `Content-Type: text/csv; charset=utf-8`
  - `Content-Disposition: attachment; filename="<report-name>-<timestamp>.csv"`

## Security & Access Control
- All endpoints gated by `reports.read` permission or `SUPER_ADMIN` role.
- Batch-wise cost attributes gated by `inventory.view-cost` permission.

