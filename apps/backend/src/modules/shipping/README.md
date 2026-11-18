# Shipping & Bigship Integration Module

## Overview
This module handles all logistics, multi-courier serviceability, rate calculations, asynchronous shipment creation, shipping labels, pickup scheduling, tracking webhooks, and cash-on-delivery (COD) reconciliation for Younora Luxury Fashion.

## Architecture

```
apps/backend/src/
├── core/
│   └── jobs/
│       ├── job.model.js            # Database-backed job queue schema
│       ├── job.runner.js           # Atomic worker with exponential backoff & locking
│       └── index.js                # System job handlers registry
└── modules/
    └── shipping/
        ├── models/
        │   └── shipment.model.js   # Shipment schema (AWB, courier, status, tracking history)
        ├── providers/
        │   ├── provider.interface.js # ShippingProviderInterface abstraction
        │   └── bigship/
        │       ├── bigship.client.js # Token caching, timeout & error normalizer
        │       ├── bigship.provider.js # Bigship implementation of adapter interface
        │       └── mapper.js         # Status mapping & order transition table
        ├── jobs/
        │   └── createShipment.job.js # Asynchronous forward shipment worker
        ├── adminShipment.routes.js # /api/v1/admin/shipments
        ├── shipping.controller.js  # Logistics operations handler
        ├── shipping.routes.js      # /api/v1/webhooks/bigship
        └── shipping.service.js     # Serviceability, rate calculation, tracking & COD reconciliation
```

## Key Invariants & Features

1. **Provider Abstraction (`ShippingProviderInterface`)**:
   - High-level logistics actions (`checkServiceability`, `getRates`, `createShipment`, `generateLabel`, `schedulePickup`, `track`, `cancel`, `parseWebhook`) are strictly decoupled through the adapter interface.
   - Allows switching or augmenting logistics aggregators without breaking core business logic.

2. **Decoupled Asynchronous Shipment Booking**:
   - Order placement and online payment verification NEVER make synchronous external shipping API calls.
   - Forward shipments are enqueued as `CREATE_FORWARD_SHIPMENT` background jobs with database-level idempotency keys (`shipment-${orderNo}`) and 5-attempt exponential backoff.
   - On permanent failure after 5 attempts, a `shipment.failed` event is broadcast to staff with `shipping.manage` permissions.

3. **Status Normalization & Crash Resilience**:
   - `mapper.js` normalizes raw courier statuses into canonical `SHIPMENT_STATUS` enums (`CREATED`, `PICKUP_SCHEDULED`, `PICKED_UP`, `IN_TRANSIT`, `OUT_FOR_DELIVERY`, `DELIVERED`, `NDR`, `RTO_INITIATED`, `RTO_DELIVERED`, `CANCELLED`, `FAILED`).
   - Unknown courier statuses safely preserve `rawStatus` without throwing exceptions or breaking tracking feeds.

4. **Automated COD Reconciliation**:
   - When a COD parcel tracking event reaches `DELIVERED`, the order payment status is atomically reconciled from `COD_PENDING` to `COD_COLLECTED`, recording `paidAt` and updating the payment record to `CAPTURED`.

5. **Customer & Admin Operations**:
   - Public: `GET /api/v1/store/pincode/:pin` for live delivery serviceability and COD availability.
   - Customer: `GET /api/v1/orders/:orderNo/track` for customer-safe tracking timelines.
   - Admin: Label/manifest downloads, pickup scheduling, pre-dispatch cancellation, live force-sync, retry, and manual courier/AWB assignment.

