# Operational Runbook: Stuck Shipments & Manual AWB Assignment

## 1. Overview
Shipments can get stuck in intermediate states such as:
- `PENDING` or `MANIFESTED` without carrier pickup.
- Stuck in `IN_TRANSIT` with delayed courier checkpoint scans.
- Bigship sandbox or courier API timeout during automated forward shipment dispatch.

---

## 2. Detection & Identification

Filter shipments in CRM:
```bash
GET /api/v1/admin/shipments?status=MANIFESTED&createdBefore=<48h_ago>
```

Common causes:
1. Courier service unavailable in sender or destination pincode.
2. Weight or dimension discrepancy reported by logistics hub.
3. Courier partner did not show up for scheduled pickup.

---

## 3. Recovery Workflows

### Workflow 1: Automatic Tracking Polling
Use the shipment tracking sync endpoint to poll current status directly from Bigship:
```bash
POST /api/v1/admin/shipments/:shipmentId/sync-tracking
```
If carrier status has progressed, the shipment record and underlying order status will automatically update.

### Workflow 2: Re-manifesting / Retrying Carrier Dispatch
If the original pickup request failed or was cancelled by the carrier:
1. Call retry shipment dispatch:
   ```bash
   POST /api/v1/admin/shipments/:shipmentId/retry
   ```
2. The system cancels previous provider booking if possible, creates a new Bigship order, assigns a new AWB, and generates a fresh shipping label.

### Workflow 3: Manual AWB Assignment (Offline / Alternative Carrier)
If logistics staff ships via an alternative courier (e.g. Bluedart, Delhivery, Speed Post direct account):
1. Execute manual AWB assignment:
   ```json
   PATCH /api/v1/admin/shipments/:shipmentId/manual-awb
   {
     "courierName": "Bluedart",
     "awbNumber": "BD7788990011",
     "trackingUrl": "https://www.bluedart.com/tracking?awb=BD7788990011"
   }
   ```
2. The shipment transitions to `SHIPPED`, order transitions to `SHIPPED`, and tracking notification is dispatched to the buyer.

