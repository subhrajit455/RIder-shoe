# Operational Runbook: Webhook Failures & Event Resync

## 1. Overview
Younora depends on two external payment and logistics webhook systems:
- **Razorpay Payments:** `POST /api/v1/payments/razorpay/webhook` (Payment captured, failed, refund processed).
- **Bigship Shipping:** `POST /api/v1/webhooks/shipping/bigship` (Shipment pickup, in-transit, out for delivery, delivered, RTO).

If external networks flap, HMAC signatures mismatch, or processing errors occur, webhooks may fail to be delivered or processed.

---

## 2. Diagnostics & Incident Response

### Step 1: Check Audit Logs and HTTP Status Codes
Filter the audit trail for failed webhook occurrences:
```bash
# Query audit trail via Admin API
GET /api/v1/admin/audit?action=WEBHOOK_FAILED&limit=50
```
Or inspect application logs:
```bash
grep "Invalid Razorpay webhook signature" /var/log/younora/backend.log
grep "Bigship webhook delivery failed" /var/log/younora/backend.log
```

### Step 2: Signature Mismatch Verification
- **Razorpay:** Verify `RAZORPAY_WEBHOOK_SECRET` matches the secret registered in the Razorpay Dashboard -> Settings -> Webhooks.
- Ensure the Express JSON body parser preserves `req.rawBody` for HMAC validation (`crypto.createHmac('sha256', secret).update(req.rawBody)`).

---

## 3. Resync & Recovery Procedures

### Scenario A: Unconfirmed Razorpay Order (Customer Paid, Order in PENDING_PAYMENT)
1. In the Razorpay Dashboard, locate the Payment ID (`pay_...`) and note the associated `razorpay_order_id`.
2. Locate the Younora Order by `payment.razorpayOrderId`.
3. If payment status on Razorpay is `captured`:
   - Execute the staff manual payment capture or call verify endpoint with valid credentials:
   ```json
   POST /api/v1/payments/razorpay/verify
   {
     "razorpay_order_id": "order_xxx",
     "razorpay_payment_id": "pay_xxx",
     "razorpay_signature": "<valid_signature_or_admin_override>"
   }
   ```
4. Confirm order transitioned from `PENDING_PAYMENT` to `PAID` / `CONFIRMED`.

### Scenario B: Bigship Tracking Desync (Shipment Delivered but Order Still IN_TRANSIT)
1. Run tracking polling synchronization manually for the stuck shipment:
   ```bash
   POST /api/v1/admin/shipments/:id/sync-tracking
   ```
2. If Bigship API confirms delivery:
   - System updates `Shipment.status = DELIVERED`.
   - Transitions `Order.status = DELIVERED`.
   - Starts reseller hold clock (`availableOn = deliveredAt + holdDays`).

