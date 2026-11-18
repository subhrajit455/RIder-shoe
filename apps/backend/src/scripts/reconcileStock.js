/* eslint-disable no-console */
/**
 * Stock Mismatch Reconciliation and Repair Script
 *
 * Verifies that each Variant's cached `stock` count strictly equals the sum of
 * `qtyAvailable` in all corresponding Batch items. If drift is detected, it can
 * run in audit mode (default) or repair mode (--fix).
 */

const mongoose = require('mongoose');
const Variant = require('../modules/catalog/models/variant.model');
const Product = require('../modules/catalog/models/product.model');
const Batch = require('../modules/inventory/models/batch.model');
const { BATCH_STATUS } = require('@younora/shared-constants');
const logger = require('../core/logger');

async function reconcileStock({ fix = false } = {}) {
  const variants = await Variant.find({ isActive: true }).lean();
  let mismatchesFound = 0;
  let repairedCount = 0;
  const discrepancies = [];

  for (const variant of variants) {
    // Aggregate sum of qtyAvailable across all active or non-depleted batches
    const batches = await Batch.find({
      status: { $in: [BATCH_STATUS.ACTIVE, BATCH_STATUS.EXHAUSTED] },
      'items.variant': variant._id,
    }).lean();

    let batchStockSum = 0;
    for (const b of batches) {
      for (const item of b.items || []) {
        if (item.variant && item.variant.toString() === variant._id.toString()) {
          batchStockSum += item.qtyAvailable || 0;
        }
      }
    }

    if (variant.stock !== batchStockSum) {
      mismatchesFound++;
      discrepancies.push({
        variantId: variant._id,
        sku: variant.sku,
        recordedVariantStock: variant.stock,
        physicalBatchStockSum: batchStockSum,
        difference: batchStockSum - variant.stock,
      });

      if (fix) {
        await Variant.updateOne({ _id: variant._id }, { $set: { stock: batchStockSum } });
        // Recalculate parent product total stock
        const allProductVariants = await Variant.find({ product: variant.product }).lean();
        const totalStock = allProductVariants.reduce((sum, v) => {
          return sum + (v._id.toString() === variant._id.toString() ? batchStockSum : v.stock || 0);
        }, 0);

        await Product.updateOne({ _id: variant.product }, { $set: { totalStock } });
        repairedCount++;
      }
    }
  }

  const report = {
    totalVariantsScanned: variants.length,
    mismatchesFound,
    repairedCount,
    mode: fix ? 'REPAIR' : 'AUDIT_ONLY',
    discrepancies,
  };

  logger.info(report, 'Stock reconciliation audit completed');
  return report;
}

// Direct execution CLI runner
if (require.main === module) {
  const { env } = require('../config/env');
  const shouldFix = process.argv.includes('--fix');

  mongoose
    .connect(env.MONGODB_URI)
    .then(async () => {
      console.log(`Running stock reconciliation (fix: ${shouldFix})...`);
      const res = await reconcileStock({ fix: shouldFix });
      console.log(JSON.stringify(res, null, 2));
      await mongoose.disconnect();
      process.exit(0);
    })
    .catch((err) => {
      console.error('Reconciliation failed:', err);
      process.exit(1);
    });
}

module.exports = { reconcileStock };
