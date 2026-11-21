const shippingService = require('./shipping.service');
const { sendSuccess } = require('../../core/http/response');

class ShippingController {
  async getShipmentLabel(req, res, next) {
    try {
      const data = await shippingService.getShipmentLabel(req.params.id);
      return sendSuccess(res, {
        message: 'Shipping label retrieved successfully',
        data,
      });
    } catch (err) {
      return next(err);
    }
  }

  async getShipmentManifest(req, res, next) {
    try {
      const data = await shippingService.getShipmentManifest(req.params.id);
      return sendSuccess(res, {
        message: 'Shipping manifest retrieved successfully',
        data,
      });
    } catch (err) {
      return next(err);
    }
  }

  async schedulePickup(req, res, next) {
    try {
      const data = await shippingService.schedulePickup(req.params.id, req.body);
      return sendSuccess(res, {
        message: 'Courier pickup scheduled successfully',
        data,
      });
    } catch (err) {
      return next(err);
    }
  }

  async cancelShipment(req, res, next) {
    try {
      const data = await shippingService.cancelShipment(req.params.id, req.body);
      return sendSuccess(res, {
        message: 'Shipment cancelled successfully',
        data,
      });
    } catch (err) {
      return next(err);
    }
  }

  async listShipments(req, res, next) {
    try {
      const { shipments, meta } = await shippingService.listShipments(req.query);
      return sendSuccess(res, {
        message: 'Shipments retrieved successfully',
        data: shipments,
        meta,
      });
    } catch (err) {
      return next(err);
    }
  }

  async getShipmentDetails(req, res, next) {
    try {
      const data = await shippingService.getShipmentDetails(req.params.id);
      return sendSuccess(res, {
        message: 'Shipment details retrieved successfully',
        data,
      });
    } catch (err) {
      return next(err);
    }
  }

  async manualAwbOverride(req, res, next) {
    try {
      const data = await shippingService.manualAwbOverride({
        orderNo: req.params.orderNo,
        courier: req.body.courier || req.body.courierName || req.body.courierCompany,
        awb: req.body.awb || req.body.awbNumber,
        trackingUrl: req.body.trackingUrl,
      });
      return sendSuccess(res, {
        message: 'Manual courier and AWB assigned successfully',
        data,
      });
    } catch (err) {
      return next(err);
    }
  }

  async getBigshipDiagnostics(req, res, next) {
    try {
      const data = await shippingService.getBigshipDiagnostics();
      return sendSuccess(res, {
        message: 'BigShip diagnostics retrieved successfully',
        data,
      });
    } catch (err) {
      return next(err);
    }
  }

  async retryShipmentCreation(req, res, next) {
    try {
      const data = await shippingService.retryShipmentCreation(req.params.orderNo);
      return sendSuccess(res, {
        message: 'Shipment creation retried successfully',
        data,
      });
    } catch (err) {
      return next(err);
    }
  }

  async forceSyncTracking(req, res, next) {
    try {
      const data = await shippingService.forceSyncTracking(req.params.id);
      return sendSuccess(res, {
        message: 'Tracking status synced successfully',
        data,
      });
    } catch (err) {
      return next(err);
    }
  }

  async customerTrack(req, res, next) {
    try {
      const data = await shippingService.trackOrder(req.params.orderNo, req.user);
      return sendSuccess(res, {
        message: 'Tracking details retrieved successfully',
        data,
      });
    } catch (err) {
      return next(err);
    }
  }

  async handleBigshipWebhook(req, res, next) {
    try {
      const result = await shippingService.handleWebhook(req.body, req.headers);
      return sendSuccess(res, {
        message: 'Webhook processed successfully',
        data: result,
      });
    } catch (err) {
      return next(err);
    }
  }
}

module.exports = new ShippingController();

