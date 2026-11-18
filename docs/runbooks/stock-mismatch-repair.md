# Operational Runbook: Stock Mismatch Audit & Repair

## 1. Overview
In high-concurrency environments or following manual database operations, the cached `stock` count on a `Variant` or `Product` could theoretically drift from the physical ground-truth sum of `qtyAvailable` in the underlying `batches` collection.

Younora maintains strict FIFO batch accounting (§6):
$$\text{Variant.stock} \equiv \sum_{\text{batches}} \text{batchItem.qtyAvailable}$$

---

## 2. Audit & Detection (Dry Run Mode)

Run the stock reconciliation script in audit mode (read-only):
```bash
# Run inside apps/backend
node src/scripts/reconcileStock.js
```
The output logs:
```json
{
  "totalVariantsScanned": 150,
  "mismatchesFound": 0,
  "repairedCount": 0,
  "mode": "AUDIT_ONLY",
  "discrepancies": []
}
```
If `mismatchesFound > 0`, the discrepancies array lists the variant ID, SKU, recorded variant stock, and the actual batch physical stock sum.

---

## 3. Repair Execution (Fix Mode)

To atomically synchronize the Variant stock and Product total stock to match the batch ground truth:
```bash
node src/scripts/reconcileStock.js --fix
```
The script:
1. Updates `Variant.stock = physicalBatchStockSum`.
2. Re-aggregates total stock across all variants for each parent product and updates `Product.totalStock`.
3. Records reconciliation details in application logs.

