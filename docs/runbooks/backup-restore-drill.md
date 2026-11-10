# Operational Runbook: MongoDB Backup & Point-in-Time Restore Drill

## 1. Overview
This runbook defines the standard operating procedures for taking snapshot backups of the production MongoDB cluster and executing point-in-time recovery (PITR) drills.

---

## 2. Backup Procedures

### Automated Daily Snapshots (`mongodump`)
Execute consistent snapshot backup with archive compression and oplog capture:
```bash
mongodump \
  --uri="mongodb+srv://<user>:<password>@cluster0.mongodb.net/younora_prod?replicaSet=rs0" \
  --archive="/var/backups/younora/younora-backup-$(date +%Y%m%d_%H%M%S).gz" \
  --gzip \
  --oplog
```
The `--oplog` flag ensures all write operations occurring during the dump are captured for point-in-time consistency.

---

## 3. Restore Drill & Verification

### Step 1: Prepare Isolated Staging/Drill Database
Never restore directly into a live production database during a drill. Use a dedicated staging target:
```bash
TARGET_URI="mongodb+srv://<user>:<password>@cluster0.mongodb.net/younora_drill_restore"
```

### Step 2: Execute Restore
```bash
mongorestore \
  --uri="$TARGET_URI" \
  --archive="/var/backups/younora/younora-backup-<timestamp>.gz" \
  --gzip \
  --oplogReplay \
  --drop
```

### Step 3: Consistency & Integrity Verification
Run the system integrity checks against the restored database:
1. Verify document counts across collections:
   ```bash
   mongosh "$TARGET_URI" --eval "db.orders.countDocuments(); db.variants.countDocuments(); db.batches.countDocuments();"
   ```
2. Run the stock reconciliation audit:
   ```bash
   MONGODB_URI="$TARGET_URI" node apps/backend/src/scripts/reconcileStock.js
   ```
   Must report `mismatchesFound: 0`.
3. Verify wallet ledger integrity:
   Check that sum of reseller ledger transactions matches calculated balances.

