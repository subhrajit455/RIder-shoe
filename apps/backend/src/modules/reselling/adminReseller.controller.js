const resellerService = require('./reseller.service');
const { sendSuccess } = require('../../core/http/response');
const { PERMISSIONS } = require('@younora/shared-constants');

class AdminResellerController {
  async listResellers(req, res, next) {
    try {
      const { resellers, meta } = await resellerService.listResellers(req.query);
      return sendSuccess(res, {
        message: 'Resellers retrieved successfully',
        data: resellers,
        meta,
      });
    } catch (err) {
      return next(err);
    }
  }

  async getReseller(req, res, next) {
    try {
      const canViewSensitive =
        req.user.role === 'SUPER_ADMIN' ||
        (Array.isArray(req.user.permissions) &&
          req.user.permissions.includes(PERMISSIONS.RESELLERS_VIEW_SENSITIVE));

      const data = await resellerService.getResellerDetails(req.params.id, canViewSensitive);
      return sendSuccess(res, {
        message: 'Reseller details retrieved successfully',
        data,
      });
    } catch (err) {
      return next(err);
    }
  }

  async approve(req, res, next) {
    try {
      const data = await resellerService.approveReseller(req.params.id, req.user);
      return sendSuccess(res, {
        message: `Reseller approved with code ${data.resellerCode}`,
        data: {
          resellerId: data._id,
          resellerStatus: data.resellerStatus,
          resellerCode: data.resellerCode,
        },
      });
    } catch (err) {
      return next(err);
    }
  }

  async reject(req, res, next) {
    try {
      const data = await resellerService.rejectReseller(req.params.id, req.body.reason, req.user);
      return sendSuccess(res, {
        message: 'Reseller application rejected',
        data,
      });
    } catch (err) {
      return next(err);
    }
  }

  async suspend(req, res, next) {
    try {
      const data = await resellerService.suspendReseller(req.params.id, req.body.reason, req.user);
      return sendSuccess(res, {
        message: 'Reseller suspended and share links deactivated',
        data,
      });
    } catch (err) {
      return next(err);
    }
  }

  async reactivate(req, res, next) {
    try {
      const data = await resellerService.reactivateReseller(req.params.id, req.user);
      return sendSuccess(res, {
        message: 'Reseller reactivated and share links restored',
        data: {
          resellerId: data._id,
          resellerStatus: data.resellerStatus,
        },
      });
    } catch (err) {
      return next(err);
    }
  }

  async updateKyc(req, res, next) {
    try {
      const data = await resellerService.updateResellerKyc(req.user, req.params.id, req.body);
      return sendSuccess(res, {
        message: `Reseller KYC status updated to ${data.kyc.status}`,
        data,
      });
    } catch (err) {
      return next(err);
    }
  }

  async adjustWallet(req, res, next) {
    try {
      const data = await resellerService.adjustWallet(req.user, req.params.id, req.body);
      return sendSuccess(res, {
        message: 'Wallet adjustment processed successfully',
        data,
      });
    } catch (err) {
      return next(err);
    }
  }

  async listPayouts(req, res, next) {
    try {
      const { payouts, meta } = await resellerService.listPayoutRequests(req.query);
      return sendSuccess(res, {
        message: 'Payout requests retrieved successfully',
        data: payouts,
        meta,
      });
    } catch (err) {
      return next(err);
    }
  }

  async exportPayoutsCsv(req, res, next) {
    try {
      const csv = await resellerService.exportPayoutsCsv(req.query);
      res.setHeader('Content-Type', 'text/csv');
      res.setHeader('Content-Disposition', 'attachment; filename="payouts_export.csv"');
      return res.status(200).send(csv);
    } catch (err) {
      return next(err);
    }
  }

  async getPayoutDetails(req, res, next) {
    try {
      const canViewSensitive =
        req.user.role === 'SUPER_ADMIN' ||
        (Array.isArray(req.user.permissions) &&
          req.user.permissions.includes(PERMISSIONS.RESELLERS_VIEW_SENSITIVE));

      const data = await resellerService.getPayoutDetailsForAdmin(
        req.user,
        req.params.id,
        canViewSensitive
      );
      return sendSuccess(res, {
        message: 'Payout request details retrieved successfully',
        data,
      });
    } catch (err) {
      return next(err);
    }
  }

  async approvePayout(req, res, next) {
    try {
      const data = await resellerService.approvePayout(req.user, req.params.id, req.body);
      return sendSuccess(res, {
        message: `Payout ${data.payoutNo} approved`,
        data,
      });
    } catch (err) {
      return next(err);
    }
  }

  async markPayoutPaid(req, res, next) {
    try {
      const data = await resellerService.markPayoutPaid(req.user, req.params.id, req.body);
      return sendSuccess(res, {
        message: `Payout ${data.payoutNo} marked as paid`,
        data,
      });
    } catch (err) {
      return next(err);
    }
  }

  async rejectPayout(req, res, next) {
    try {
      const data = await resellerService.rejectPayout(req.user, req.params.id, req.body);
      return sendSuccess(res, {
        message: `Payout ${data.payoutNo} rejected`,
        data,
      });
    } catch (err) {
      return next(err);
    }
  }

  async listResellingOrders(req, res, next) {
    try {
      const { orders, meta } = await resellerService.getAdminResellingOrders(req.query);
      return sendSuccess(res, {
        message: 'Admin reselling orders retrieved successfully',
        data: orders,
        meta,
      });
    } catch (err) {
      return next(err);
    }
  }

  async listResellingInvoices(req, res, next) {
    try {
      const { invoices, meta } = await resellerService.listResellingInvoices(req.query);
      return sendSuccess(res, {
        message: 'Admin reselling invoices retrieved successfully',
        data: invoices,
        meta,
      });
    } catch (err) {
      return next(err);
    }
  }
}

module.exports = new AdminResellerController();
