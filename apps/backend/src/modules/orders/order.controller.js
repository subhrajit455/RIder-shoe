const orderService = require('./order.service');
const Invoice = require('./models/invoice.model');
const Settings = require('../settings/models/settings.model');
const AppError = require('../../core/errors/appError');
const {
  generateInternalInvoicePdf,
  generateResellingInvoicePdf,
  generatePackingSlipPdf,
} = require('./pdf/invoicePdf');
const {
  serializeOrderForCustomer,
  serializeOrderForReseller,
  serializeOrderForStaff,
} = require('../reselling/resellingView');
const { sendSuccess } = require('../../core/http/response');
const { INVOICE_TYPE } = require('@younora/shared-constants');

class OrderController {
  // ---------------------------------------------------------------------------
  // Customer Handlers
  // ---------------------------------------------------------------------------
  async getCustomerOrders(req, res, next) {
    try {
      const data = await orderService.getCustomerOrders(req.user._id, req.query);
      const safeItems = (data.items || []).map((item) => {
        if (item.reselling?.isResellerOrder) {
          return serializeOrderForReseller(item);
        }
        return serializeOrderForCustomer(item);
      });
      return sendSuccess(res, {
        message: 'Customer orders retrieved successfully',
        data: safeItems,
        meta: data.pagination,
      });
    } catch (err) {
      return next(err);
    }
  }

  async getCustomerOrderDetails(req, res, next) {
    try {
      const customerId = req.user?._id || null;
      const guestToken = req.headers['x-guest-token'] || req.query.guestToken || null;

      const order = await orderService.getCustomerOrderDetails(
        req.params.orderNo,
        customerId,
        guestToken
      );

      let serialized = order;
      if (order.reselling?.isResellerOrder) {
        const isOwningReseller =
          customerId &&
          order.reselling.reseller &&
          String(order.reselling.reseller._id || order.reselling.reseller) === String(customerId);
        if (isOwningReseller) {
          serialized = serializeOrderForReseller(order);
        } else {
          serialized = serializeOrderForCustomer(order);
        }
      } else {
        serialized = serializeOrderForCustomer(order);
      }

      return sendSuccess(res, {
        message: 'Order details retrieved successfully',
        data: serialized,
      });
    } catch (err) {
      return next(err);
    }
  }

  async cancelCustomerOrder(req, res, next) {
    try {
      const { reason } = req.body;
      const order = await orderService.cancelCustomerOrder(
        req.params.orderNo,
        req.user._id,
        reason
      );

      return sendSuccess(res, {
        message: 'Order cancelled successfully',
        data: order,
      });
    } catch (err) {
      return next(err);
    }
  }

  // ---------------------------------------------------------------------------
  // Admin Handlers
  // ---------------------------------------------------------------------------
  async getAdminOrders(req, res, next) {
    try {
      const data = await orderService.getAdminOrders(req.query);
      const safeItems = (data.items || []).map((item) => serializeOrderForStaff(item, req.user));
      return sendSuccess(res, {
        message: 'Admin orders retrieved successfully',
        data: safeItems,
        meta: data.pagination,
      });
    } catch (err) {
      return next(err);
    }
  }

  async getAdminOrderDetails(req, res, next) {
    try {
      const order = await orderService.getAdminOrderDetails(req.params.orderNo);
      const safeOrder = serializeOrderForStaff(order, req.user);
      return sendSuccess(res, {
        message: 'Admin order details retrieved successfully',
        data: safeOrder,
      });
    } catch (err) {
      return next(err);
    }
  }

  async updateOrderStatus(req, res, next) {
    try {
      const { status, note, reason, shipping, courier, awb, trackingUrl } = req.body;
      const effectiveNote = (reason || note || '').trim();
      const shippingPayload = shipping || (courier || awb ? { courier, awb, trackingUrl } : null);
      const order = await orderService.transitionOrderStatus({
        orderNo: req.params.orderNo,
        targetStatus: status,
        actor: req.user,
        note: effectiveNote,
        reason: effectiveNote,
        shippingData: shippingPayload,
      });

      return sendSuccess(res, {
        message: `Order status updated to '${status}'`,
        data: order,
      });
    } catch (err) {
      return next(err);
    }
  }

  async updateOrderShipping(req, res, next) {
    try {
      const order = await orderService.updateOrderShipping(
        req.params.orderNo,
        req.body,
        req.user
      );

      return sendSuccess(res, {
        message: 'Order shipping details updated successfully',
        data: order,
      });
    } catch (err) {
      return next(err);
    }
  }

  async attachPackingProof(req, res, next) {
    try {
      const order = await orderService.attachPackingProof(
        req.params.orderNo,
        req.body,
        req.user
      );

      return sendSuccess(res, {
        message: 'Packing proof attached successfully',
        data: order,
      });
    } catch (err) {
      return next(err);
    }
  }

  async createManualOrder(req, res, next) {
    try {
      const order = await orderService.createManualOrder(req.body, req.user);
      return sendSuccess(res, {
        statusCode: 201,
        message: 'Manual order created successfully',
        data: order,
      });
    } catch (err) {
      return next(err);
    }
  }

  async addOrderPayment(req, res, next) {
    try {
      const { orderNo } = req.params;
      const order = await orderService.addOrderPayment(orderNo, req.body, req.user);
      return sendSuccess(res, {
        message: 'Payment recorded successfully',
        data: order,
      });
    } catch (err) {
      return next(err);
    }
  }

  // ---------------------------------------------------------------------------
  // PDF Streaming Handlers
  // ---------------------------------------------------------------------------
  async downloadInvoice(req, res, next) {
    try {
      const { orderNo, type } = req.params;
      const customerId = req.user?._id || null;
      const order = await orderService.getCustomerOrderDetails(orderNo, customerId);

      // Online payment gate: Tax invoice is strictly generated only after successful payment
      const isOnline = (order.payment?.method || order.paymentMethod || 'ONLINE') === 'ONLINE';
      const isPaid = order.payment?.status === 'PAID' || (order.paidAmount && order.paidAmount > 0) || order.status === 'DELIVERED';
      if (isOnline && !isPaid) {
        throw AppError.badRequest('Tax invoice is only generated after successful online payment.');
      }

      const reqType = (type || '').toUpperCase();
      if (order.reselling?.isResellerOrder && reqType === 'INTERNAL') {
        throw AppError.forbidden('Access to internal operational invoices is restricted');
      }
      if (!order.reselling?.isResellerOrder && reqType === 'RESELLING') {
        throw AppError.notFound('Reselling invoice not available for this order');
      }

      const settings = await Settings.getSettings();

      let pdfBuffer = null;
      if (reqType === 'RESELLING') {
        const inv = await Invoice.findOne({ order: order._id, type: INVOICE_TYPE.RESELLING }) || {
          number: `RINV/${order.orderNo}`,
          generatedAt: order.createdAt,
        };
        pdfBuffer = await generateResellingInvoicePdf(order, inv, settings);
      } else {
        const inv = await Invoice.findOne({ order: order._id, type: INVOICE_TYPE.INTERNAL }) || {
          number: `INV/${order.orderNo}`,
          generatedAt: order.createdAt,
        };
        pdfBuffer = await generateInternalInvoicePdf(order, inv, settings);
      }

      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `inline; filename="${order.orderNo}-${type}.pdf"`);
      return res.send(pdfBuffer);
    } catch (err) {
      return next(err);
    }
  }

  async getAdminInvoicePdf(req, res, next) {
    try {
      const { orderNo, type } = req.params;
      const order = await orderService.getAdminOrderDetails(orderNo);
      const settings = await Settings.getSettings();
      const reqType = (type || '').toUpperCase();

      if (order.reselling?.isResellerOrder && reqType === 'INTERNAL') {
        const user = req.user;
        const isSuperAdmin = user?.role === 'SUPER_ADMIN';
        const hasPermission =
          user?.permissions &&
          (user.permissions.includes('resellers.view-sensitive') ||
            user.permissions.includes('reselling-invoices.read'));
        if (!isSuperAdmin && !hasPermission) {
          throw AppError.forbidden(
            'Access to internal reselling invoices requires resellers.view-sensitive or reselling-invoices.read permission'
          );
        }
      }

      let pdfBuffer = null;
      if (reqType === 'PACKING-SLIP' || reqType === 'PACKING_SLIP') {
        pdfBuffer = await generatePackingSlipPdf(order, settings);
      } else if (reqType === 'RESELLING') {
        const inv = await Invoice.findOne({ order: order._id, type: INVOICE_TYPE.RESELLING }) || {
          number: `RINV/${order.orderNo}`,
          generatedAt: order.createdAt,
        };
        pdfBuffer = await generateResellingInvoicePdf(order, inv, settings);
      } else {
        const inv = await Invoice.findOne({ order: order._id, type: INVOICE_TYPE.INTERNAL }) || {
          number: `INV/${order.orderNo}`,
          generatedAt: order.createdAt,
        };
        pdfBuffer = await generateInternalInvoicePdf(order, inv, settings);
      }

      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `inline; filename="${order.orderNo}-${type}.pdf"`);
      return res.send(pdfBuffer);
    } catch (err) {
      return next(err);
    }
  }
}

module.exports = new OrderController();

