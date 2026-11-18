const jobRunner = require('../core/jobs/job.runner');
const { createForwardShipmentHandler } = require('../modules/shipping/jobs/createShipment.job');
const { releaseResellingHoldsHandler } = require('../modules/reselling/jobs/releaseHolds.job');
const { expireUnpaidOrdersHandler } = require('./expireUnpaidOrders.job');
const logger = require('../core/logger');

const JOB_TYPES = Object.freeze({
  CREATE_FORWARD_SHIPMENT: 'CREATE_FORWARD_SHIPMENT',
  RELEASE_RESELLING_HOLDS: 'RELEASE_RESELLING_HOLDS',
  EXPIRE_UNPAID_ORDERS: 'EXPIRE_UNPAID_ORDERS',
});

/**
 * Registers all background job handlers into the JobRunner
 */
function registerJobHandlers() {
  jobRunner.registerHandler(JOB_TYPES.CREATE_FORWARD_SHIPMENT, createForwardShipmentHandler);
  jobRunner.registerHandler(JOB_TYPES.RELEASE_RESELLING_HOLDS, releaseResellingHoldsHandler);
  jobRunner.registerHandler(JOB_TYPES.EXPIRE_UNPAID_ORDERS, expireUnpaidOrdersHandler);

  logger.info(
    { registeredTypes: Object.values(JOB_TYPES) },
    'All background job handlers registered successfully'
  );
}

module.exports = {
  JOB_TYPES,
  registerJobHandlers,
};

