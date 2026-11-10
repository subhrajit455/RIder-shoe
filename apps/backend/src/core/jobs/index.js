const jobRunner = require('./job.runner');
const { createForwardShipmentHandler } = require('../../modules/shipping/jobs/createShipment.job');

// Register all system job handlers
jobRunner.registerHandler('CREATE_FORWARD_SHIPMENT', createForwardShipmentHandler);

module.exports = jobRunner;

