# Executive Analytics & Dashboard Module

## Overview
The Dashboard module powers the executive control center for Younora luxury commerce (§14, §17 B12). It provides real-time sales KPIs, order lifecycle distribution, payment split analytics, inventory health alerts, operational moderation queues, reselling liabilities, and Indian Standard Time (IST) sales trend time-series.

## Key Features & Business Rules
- **Timezone Integrity (IST +05:30):**
  - Operations and financial days reset at `00:00:00 IST` (+05:30).
  - Queries strictly evaluate IST date boundaries to avoid 5.5-hour UTC distortion.
  - Windows: `today` (current day IST), `7d` (last 7 completed IST days + today), `30d` (last 30 completed IST days + today).
- **Executive Sales KPIs (§17 B12 Gate Reconciliation):**
  - **Gross Sales:** Sum of all non-cancelled orders (`status != CANCELLED`).
  - **Net Sales:** Gross sales minus total manual return refunds processed.
  - **Total Refunds:** Aggregate refund amount from processed manual returns.
  - **Orders Count:** Total qualifying non-cancelled orders.
  - **AOV (Average Order Value):** Computed as `Math.round(grossSales / qualifyingOrdersCount)` in integer paise.
- **Order Pipeline Breakdown:**
  - Dynamic grouping of orders across all lifecycle states (`PENDING_PAYMENT`, `PAID`, `CONFIRMED`, `SHIPPED`, `OUT_FOR_DELIVERY`, `DELIVERED`, `CANCELLED`, `RTO`).
- **Payment Method Split:**
  - Prepaid (Online / Razorpay) vs COD volumes and gross revenues, with exact percentage distribution.
- **Inventory Alerts:**
  - `lowStockCount`: Active variants with stock `<= 5`.
  - `outOfStockCount`: Active variants with stock `=== 0`.
- **Operations & Moderation Queues:**
  - Count of unapproved customer product reviews (`PENDING`).
  - Count of unanswered customer enquiries (`NEW`).
- **Reseller Executive Metrics:**
  - Reseller orders count, gross reselling sales, total reseller margin liability.
  - Pending reseller payout requests and total amount due.

## Security & Access Control
- Strictly gated by `reports.read` permission or `SUPER_ADMIN` role.
- Unauthenticated requests receive 401; unauthorized staff receive 403.

## Endpoints
| Method | Route | Description |
|---|---|---|
| `GET` | `/api/v1/admin/dashboard/summary` | Full executive dashboard KPIs and IST sales trend |

