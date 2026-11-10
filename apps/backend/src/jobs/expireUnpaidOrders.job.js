const Order = require('../modules/orders/models/order.model');
const orderService = require('../modules/orders/order.service');
const { ORDER_STATUS } = require('@younora/shared-constants');
const logger = require('../core/logger');

/**
 * Job Handler: EXPIRE_UNPAID_ORDERS
 * Cancels orders stuck in PENDING_PAYMENT status past the expiry window (default 30 min)
 * and restores reserved inventory.
 */
async function expireUnpaidOrdersHandler(payload = {}, _job = null) {
  const expiryWindowMinutes = payload.expiryWindowMinutes || 30;
  const cutoff = new Date(Date.now() - expiryWindowMinutes * 60 * 1000);

  const expiredOrders = await Order.find({
    status: ORDER_STATUS.PENDING_PAYMENT,
    createdAt: { $lte: cutoff },
  })
    .select('orderNo _id createdAt')
    .lean();

  logger.info(
    { count: expiredOrders.length, expiryWindowMinutes, cutoff },
    'Processing expiration of unpaid orders'
  );

  let cancelledCount = 0;
  const cancelledOrderNos = [];

  for (const o of expiredOrders) {
    try {
      await orderService.transitionOrderStatus({
        orderNo: o.orderNo,
        targetStatus: ORDER_STATUS.CANCELLED,
        actor: { role: 'SYSTEM', name: 'Job: EXPIRE_UNPAID_ORDERS' },
        note: `Order auto-cancelled: payment not received within ${expiryWindowMinutes} minutes`,
      });
      cancelledCount++;
      cancelledOrderNos.push(o.orderNo);
    } catch (err) {
      logger.error({ err, orderNo: o.orderNo }, 'Failed to auto-cancel expired order');
    }
  }

  return {
    expiredCount: cancelledCount,
    cancelledOrderNos,
  };
}

module.exports = {
  expireUnpaidOrdersHandler,
};

