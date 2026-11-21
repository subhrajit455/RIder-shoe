const express = require('express');
const shippingController = require('./shipping.controller');
const authenticate = require('../../core/middleware/authenticate');
const { requirePermission } = require('../../core/middleware/authorize');
const { TOKEN_AUDIENCE, PERMISSIONS } = require('@younora/shared-constants');

const adminShipmentRouter = express.Router();

adminShipmentRouter.use(authenticate(TOKEN_AUDIENCE.ADMIN));

adminShipmentRouter.get(
  '/',
  requirePermission(PERMISSIONS.SHIPPING_MANAGE),
  (req, res, next) => shippingController.listShipments(req, res, next)
);

adminShipmentRouter.get(
  '/diagnostics/bigship',
  requirePermission(PERMISSIONS.SHIPPING_MANAGE),
  (req, res, next) => shippingController.getBigshipDiagnostics(req, res, next)
);

adminShipmentRouter.post(
  '/retry/:orderNo',
  requirePermission(PERMISSIONS.SHIPPING_MANAGE),
  (req, res, next) => shippingController.retryShipmentCreation(req, res, next)
);

adminShipmentRouter.get(
  '/:id',
  requirePermission(PERMISSIONS.SHIPPING_MANAGE),
  (req, res, next) => shippingController.getShipmentDetails(req, res, next)
);

adminShipmentRouter.get(
  '/:id/label',
  requirePermission(PERMISSIONS.SHIPPING_MANAGE),
  (req, res, next) => shippingController.getShipmentLabel(req, res, next)
);

adminShipmentRouter.get(
  '/:id/manifest',
  requirePermission(PERMISSIONS.SHIPPING_MANAGE),
  (req, res, next) => shippingController.getShipmentManifest(req, res, next)
);

adminShipmentRouter.post(
  '/:id/pickup',
  requirePermission(PERMISSIONS.SHIPPING_MANAGE),
  (req, res, next) => shippingController.schedulePickup(req, res, next)
);

adminShipmentRouter.post(
  '/:id/cancel',
  requirePermission(PERMISSIONS.SHIPPING_MANAGE),
  (req, res, next) => shippingController.cancelShipment(req, res, next)
);

adminShipmentRouter.post(
  '/:id/force-sync',
  requirePermission(PERMISSIONS.SHIPPING_MANAGE),
  (req, res, next) => shippingController.forceSyncTracking(req, res, next)
);

module.exports = adminShipmentRouter;

