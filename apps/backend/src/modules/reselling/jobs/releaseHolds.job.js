const WalletTransaction = require('../models/walletTransaction.model');
const Order = require('../../orders/models/order.model');
const ManualReturn = require('../../manualReturns/models/manualReturn.model');
const safeEventBus = require('../../../core/events/eventBus');
const {
  WALLET_TRANSACTION_TYPE,
  WALLET_TRANSACTION_STATUS,
  ORDER_STATUS,
  EVENT_NAMES,
} = require('@younora/shared-constants');
const logger = require('../../../core/logger');

/**
 * Job handler: RELEASE_RESELLING_HOLDS
 * Releases pending earnings whose hold period has expired into AVAILABLE balance.
 * If order was cancelled or returned, reverses the pending transaction.
 */
async function releaseResellingHoldsHandler(payload = {}, _job = null) {
  const cutoff = payload.cutoff ? new Date(payload.cutoff) : new Date();

  // Find all pending earnings ready for release
  const pendingTransactions = await WalletTransaction.find({
    type: WALLET_TRANSACTION_TYPE.EARNING,
    status: WALLET_TRANSACTION_STATUS.PENDING,
    availableOn: { $lte: cutoff },
  }).populate('order');

  logger.info(
    { count: pendingTransactions.length, cutoff },
    'Processing release of reselling hold earnings'
  );

  let releasedCount = 0;
  let reversedCount = 0;
  let totalReleasedAmount = 0;

  for (const tx of pendingTransactions) {
    const order = tx.order;
    const isCancelledOrReturned =
      order &&
      (order.status === ORDER_STATUS.CANCELLED ||
        order.status === ORDER_STATUS.RTO ||
        order.status === ORDER_STATUS.RETURNED);

    if (isCancelledOrReturned) {
      tx.status = WALLET_TRANSACTION_STATUS.REVERSED;
      tx.note = `${tx.note ? tx.note + ' | ' : ''}Reversed due to order cancellation/RTO`;
      await tx.save();
      if (order) {
        await Order.findByIdAndUpdate(order._id || order, {
          'reselling.marginStatus': 'CANCELLED',
        });
      }
      reversedCount++;
    } else if (
      order &&
      order.status !== ORDER_STATUS.DELIVERED &&
      order.status !== ORDER_STATUS.COMPLETED
    ) {
      // Order has not completed delivery yet; keep earning pending
      continue;
    } else {
      // Guard: if a return request / manual return is still pending on this order, hold release
      if (order) {
        const hasPendingReturn = await ManualReturn.exists({
          order: order._id || order,
          status: { $in: ['PENDING', 'REQUESTED', 'OPEN'] },
        });
        if (hasPendingReturn) {
          continue;
        }
      }

      tx.status = WALLET_TRANSACTION_STATUS.AVAILABLE;
      await tx.save();
      if (order) {
        await Order.findByIdAndUpdate(order._id || order, {
          'reselling.marginStatus': 'AVAILABLE',
        });
      }
      releasedCount++;
      totalReleasedAmount += tx.amount;

      safeEventBus.publish(EVENT_NAMES.RESELLER_EARNING_AVAILABLE, {
        resellerId: tx.reseller,
        amount: tx.amount,
        orderId: order ? order._id : null,
        orderNo: order ? order.orderNo : null,
        transactionId: tx._id,
      });
    }
  }

  return {
    processed: pendingTransactions.length,
    releasedCount,
    reversedCount,
    totalReleasedAmount,
  };
}

module.exports = {
  releaseResellingHoldsHandler,
};
