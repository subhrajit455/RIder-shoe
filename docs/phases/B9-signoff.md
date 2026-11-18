# Phase B9 Sign-Off: Shipping with Bigship

**Target Version:** `v0.9.0`  
**Status:** Completed & Fully Verified  
**Date:** 2026-11-10  

---

## 1. Scope & Deliverables Completed

### A. Core Constants, Models & Bigship Adapter (Slice 1)
- **Shared Constants** (`packages/shared-constants/src/index.js`):
  - Added `SHIPMENT_STATUS` (`CREATED`, `PICKUP_SCHEDULED`, `PICKED_UP`, `IN_TRANSIT`, `OUT_FOR_DELIVERY`, `DELIVERED`, `NDR`, `RTO_INITIATED`, `RTO_DELIVERED`, `CANCELLED`, `FAILED`).
  - Added `SHIPMENT_PROVIDER` (`BIGSHIP`, `MANUAL`), `SHIPMENT_TYPE` (`FORWARD`), `JOB_STATUS` (`PENDING`, `RUNNING`, `DONE`, `FAILED`).
- **Mongoose Models**:
  - `Shipment` (`apps/backend/src/modules/shipping/models/shipment.model.js`): Tracks order reference, AWB, courier, status, tracking activity events, package weight, dimensions, and shipping charges in integer paise (Rule 7).
  - `Job` (`apps/backend/src/core/jobs/job.model.js`): Database-backed job queue schema with attempts, maxAttempts, runAt scheduling, atomic locking, and unique idempotency keys.
- **Provider Abstraction & Bigship Adapter**:
  - `ShippingProviderInterface` (`apps/backend/src/modules/shipping/providers/provider.interface.js`): Decoupled interface contract.
  - `BigshipClient` (`apps/backend/src/modules/shipping/providers/bigship/bigship.client.js`): Bearer token caching in memory, 401 refresh retry, timeout safeguards, and error normalization.
  - `Status Mapper` (`apps/backend/src/modules/shipping/providers/bigship/mapper.js`): Normalizes raw logistics statuses into canonical enum values with safe `rawStatus` fallbacks.
  - `BigshipProvider` (`apps/backend/src/modules/shipping/providers/bigship/bigship.provider.js`): Implements serviceability, rates, order creation, label/manifest generation, pickup scheduling, tracking, and webhook parsing.
  - Sample API payload fixtures saved to `docs/api/samples/bigship/`.

### B. Serviceability & Rates Engine (Slice 2)
- **Pincode Lookup**:
  - `GET /api/v1/store/pincode/:pin`: Validates Indian 6-digit postal codes, checks Bigship serviceability, enforces store-level `codBlockedPincodes` and `codEnabled` settings, and calculates delivery estimates.
  - Fault tolerance: Gracefully falls back to postal zone estimation if external logistics APIs are temporarily unavailable.
- **Rate Engine**:
  - Automatically applies free shipping threshold (`freeShippingAbove`) in integer paise.
  - Selects lowest available courier freight rates or falls back to configured flat shipping fees.

### C. Asynchronous Shipment Worker & Idempotency (Slice 3)
- **Job Runner** (`apps/backend/src/core/jobs/job.runner.js`):
  - Atomic database-level job locking (`lockedAt`) with 5-minute timeout recovery.
  - Exponential backoff retry logic (up to 5 attempts) on transient network failures.
- **Forward Shipment Worker** (`CREATE_FORWARD_SHIPMENT`):
  - Derives package weight and dimensions from order variant matrix.
  - Creates forward shipment and updates Order status to `READY_TO_SHIP`.
  - Idempotency guard: Skips duplicate creation if order already has an assigned AWB.
  - On permanent failure after 5 attempts: Emits `shipment.failed` event and sets status to `FAILED`.

### D. Shipping Operations (Slice 4)
- **Endpoints** (`/api/v1/admin/shipments` and `/api/v1/admin/orders`):
  - `GET /api/v1/admin/shipments`: Paginated and filterable shipment list.
  - `GET /api/v1/admin/shipments/:id`: Detailed shipment view with populated order data.
  - `GET /api/v1/admin/shipments/:id/label`: Shipping label PDF retrieval.
  - `GET /api/v1/admin/shipments/:id/manifest`: Courier manifest retrieval.
  - `POST /api/v1/admin/shipments/:id/pickup`: Schedules courier warehouse pickup.
  - `POST /api/v1/admin/shipments/:id/cancel`: Cancels forward shipment before dispatch and returns order status to `PACKED`.
  - `POST /api/v1/admin/orders/:orderNo/shipment/manual-awb`: Manual courier and AWB assignment for off-platform logistics.
  - `POST /api/v1/admin/orders/:orderNo/shipment/retry`: Admin manual retry for failed shipment creation.

### E. Tracking, Webhooks & COD Reconciliation (Slice 5)
- **Webhook Handling**:
  - `POST /api/v1/webhooks/bigship`: Secret-authenticated webhook endpoint.
  - Automatically transitions order lifecycle:
    - `IN_TRANSIT` -> `SHIPPED` (emits `order.shipped`).
    - `OUT_FOR_DELIVERY` -> `OUT_FOR_DELIVERY` (emits `order.out_for_delivery`).
    - `DELIVERED` -> `DELIVERED` (emits `order.delivered`).
    - `RTO_INITIATED` -> `RTO`.
- **Automated COD Reconciliation**:
  - When a COD parcel reaches `DELIVERED`, order payment status is atomically updated from `COD_PENDING` to `COD_COLLECTED`, recording `paidAt` and setting the payment record to `CAPTURED`.
- **Customer Tracking**:
  - `GET /api/v1/orders/:orderNo/track`: Customer tracking endpoint with ownership isolation (blocks unauthorized customers with 403 Forbidden).

---

## 2. Test Suite & Verification Results

- **Linter**: `npm run lint` -> **0 errors, 0 warnings** across the monorepo.
- **Total Test Suites**: **43 passed, 43 total (100%)**.
- **Total Tests**: **375 passed, 375 total (100%)**.
- **Phase B9 Tests Added (46 tests)**:
  - `tests/unit/shippingProviderAndMapper.test.js`: 13 tests passed
  - `tests/integration/shippingServiceability.test.js`: 8 tests passed
  - `tests/integration/shipmentJobWorker.test.js`: 4 tests passed
  - `tests/integration/shippingOperations.test.js`: 12 tests passed
  - `tests/integration/shippingTrackingAndWebhook.test.js`: 9 tests passed

---

## 3. Recommended Manual Git Commands

Execute the following commands to commit Phase B9:

```bash
git add .
git commit -m "feat(shipping): implement Phase B9 Bigship integration, job queue, tracking and COD reconciliation"
git tag v0.9.0
```

