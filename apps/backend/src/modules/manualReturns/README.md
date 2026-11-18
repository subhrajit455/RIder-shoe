# Manual Returns Register Module (`modules/manualReturns`)

## Overview & Architecture
In Younora's luxury concierge model (docs/PLAN.md §10, §6.5), there is **no customer self-service return creation on the storefront**. Customers contact staff by phone or WhatsApp, and returns/exchanges are agreed upon offline. Authorized staff members then record the return outcome in the CRM Manual Returns Register (`/api/v1/admin/manual-returns`).

### Key Capabilities
1. **Atomic Return Sequence Numbering:**
   - Every return generates an atomic, sequential identifier `RET-YYMM-0001` via the atomic Mongo counter (`key: return-YYMM`).
2. **Restock vs. Damage Accounting:**
   - **`RESELLABLE`**: Restocked back to the **original FIFO batch** allocated to that order item. Increments batch `qtyAvailable`, batch `qtyReturned`, decrements `qtySold`, increments Variant `stock` and Product `totalStock`. Records an immutable `RETURN_RESTOCK` stock movement.
   - **`DAMAGED`**: Not returned to active stock. Increments batch `qtyDamaged`, batch `qtyReturned`, decrements `qtySold`. Variant active stock and Product `totalStock` remain unchanged. Records an immutable `DAMAGE` write-off stock movement.
3. **Refund Proration & Modes:**
   - **Proration Engine (`returnProration.js`)**: Divides pro-rated coupon discounts across line items and prevents over-refunding. Caps refund at remaining paid amount.
   - **Modes**:
     - `RAZORPAY`: Calls Razorpay refund API idempotently with partial/full refund amount; updates payment and order status (`REFUNDED` or `PARTIAL_REFUND`).
     - `UPI` / `BANK`: Records staff external payment transaction reference.
     - `NONE`: No monetary refund (e.g., offline exchange voucher).
4. **Reseller Commission Reversal:**
   - If the returned item belongs to a reseller order:
     - If the commission earning transaction is `PENDING`, updates transaction to `REVERSED`.
     - If the earning was already released to `AVAILABLE` (or paid), appends an immutable `EARNING_RETURN` debit transaction.
     - Reseller dynamic balance reflects the reversal with zero balance drift.
5. **Auditing & Events:**
   - Updates order item status to `RETURNED`.
   - Records audit log entry (`MANUAL_RETURN_RECORDED`).
   - Emits internal event `manual_return.recorded` (`EVENT_NAMES.MANUAL_RETURN_RECORDED`).

## Endpoints
- `POST /api/v1/admin/manual-returns`: Record a manual return (`manual-returns.manage`).
- `GET /api/v1/admin/manual-returns`: Paginated search and list of manual returns (`manual-returns.manage`).
- `GET /api/v1/admin/manual-returns/:id`: Retrieve single manual return detail by ID or `returnNo` (`manual-returns.manage`).

