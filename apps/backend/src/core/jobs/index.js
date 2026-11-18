const jobRunner = require('./job.runner');
const { createForwardShipmentHandler } = require('../../modules/shipping/jobs/createShipment.job');
const { releaseResellingHoldsHandler } = require('../../modules/reselling/jobs/releaseHolds.job');

// Register all system job handlers
jobRunner.registerHandler('CREATE_FORWARD_SHIPMENT', createForwardShipmentHandler);
jobRunner.registerHandler('RELEASE_RESELLING_HOLDS', releaseResellingHoldsHandler);

module.exports = jobRunner;

