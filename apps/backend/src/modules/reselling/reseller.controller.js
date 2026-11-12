const resellerService = require('./reseller.service');
const { sendSuccess } = require('../../core/http/response');

class ResellerController {
  async getSettings(req, res, next) {
    try {
      const data = await resellerService.getPublicResellingSettings();
      return sendSuccess(res, {
        message: 'Reselling settings retrieved successfully',
        data,
      });
    } catch (err) {
      return next(err);
    }
  }

  async activate(req, res, next) {
    try {
      const data = await resellerService.activateReseller(req.user._id, req.body);
      return sendSuccess(res, {
        statusCode: 200,
        message: data.message,
        data,
      });
    } catch (err) {
      return next(err);
    }
  }

  async apply(req, res, next) {
    try {
      const data = await resellerService.applyForReseller(req.user._id, req.body);
      return sendSuccess(res, {
        statusCode: 201,
        message: data.message,
        data,
      });
    } catch (err) {
      return next(err);
    }
  }

  async getMe(req, res, next) {
    try {
      const data = await resellerService.getResellerProfile(req.user._id);
      return sendSuccess(res, {
        message: 'Reseller profile retrieved successfully',
        data,
      });
    } catch (err) {
      return next(err);
    }
  }

  async updateMe(req, res, next) {
    try {
      const data = await resellerService.updateResellerProfile(req.user._id, req.body);
      return sendSuccess(res, {
        message: 'Reseller profile updated successfully',
        data,
      });
    } catch (err) {
      return next(err);
    }
  }

  async createShare(req, res, next) {
    try {
      const data = await resellerService.createShareLink(req.user._id, req.body);
      return sendSuccess(res, {
        statusCode: 201,
        message: 'Share link created successfully',
        data,
      });
    } catch (err) {
      return next(err);
    }
  }

  async listShares(req, res, next) {
    try {
      const { shares, meta } = await resellerService.listShares(req.user._id, req.query);
      return sendSuccess(res, {
        message: 'Share links retrieved successfully',
        data: shares,
        meta,
      });
    } catch (err) {
      return next(err);
    }
  }

  async updateShare(req, res, next) {
    try {
      const data = await resellerService.updateShare(req.user._id, req.params.id, req.body);
      return sendSuccess(res, {
        message: 'Share link updated successfully',
        data,
      });
    } catch (err) {
      return next(err);
    }
  }

  async getPublicShare(req, res, next) {
    try {
      const data = await resellerService.getPublicShare(req.params.token);
      return sendSuccess(res, {
        message: 'Shared product retrieved successfully',
        data,
      });
    } catch (err) {
      return next(err);
    }
  }

  async getWallet(req, res, next) {
    try {
      const data = await resellerService.getWalletLedger(req.user._id, req.query);
      return sendSuccess(res, {
        message: 'Wallet ledger retrieved successfully',
        data: {
          transactions: data.transactions,
          balances: data.balances,
        },
        meta: data.meta,
      });
    } catch (err) {
      return next(err);
    }
  }

  async requestPayout(req, res, next) {
    try {
      const payout = await resellerService.requestPayout(req.user._id, req.body);
      return sendSuccess(res, {
        statusCode: 201,
        message: 'Payout withdrawal requested successfully',
        data: payout,
      });
    } catch (err) {
      return next(err);
    }
  }

  async listPayouts(req, res, next) {
    try {
      const { payouts, meta } = await resellerService.listPayoutRequests(req.query, req.user._id);
      return sendSuccess(res, {
        message: 'Payout requests retrieved successfully',
        data: payouts,
        meta,
      });
    } catch (err) {
      return next(err);
    }
  }

  async getOrders(req, res, next) {
    try {
      const { orders, meta } = await resellerService.getResellerOrders(req.user._id, req.query);
      return sendSuccess(res, {
        message: 'Reseller orders retrieved successfully',
        data: orders,
        meta,
      });
    } catch (err) {
      return next(err);
    }
  }
}

module.exports = new ResellerController();
