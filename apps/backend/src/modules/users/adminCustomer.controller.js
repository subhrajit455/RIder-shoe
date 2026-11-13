const mongoose = require('mongoose');
const Customer = require('./models/customer.model');
const Address = require('./models/address.model');
const Order = require('../orders/models/order.model');
const AppError = require('../../core/errors/appError');
const { sendSuccess } = require('../../core/http/response');

class AdminCustomerController {
  /**
   * List customers with search, pagination, and spend metrics
   */
  async listCustomers(req, res, next) {
    try {
      const page = Math.max(1, parseInt(req.query.page, 10) || 1);
      const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 20));
      const skip = (page - 1) * limit;

      const filter = {};

      if (req.query.search) {
        const s = String(req.query.search).trim();
        const searchRegex = new RegExp(s.replace(/[-[\]{}()*+?.,\\^$|#\s]/g, '\\$&'), 'i');
        filter.$or = [
          { name: searchRegex },
          { email: searchRegex },
          { phone: searchRegex },
        ];
      }

      if (req.query.isBlocked !== undefined && req.query.isBlocked !== '') {
        filter.isBlocked = req.query.isBlocked === 'true';
      }

      if (req.query.codRestricted !== undefined && req.query.codRestricted !== '') {
        filter.codRestricted = req.query.codRestricted === 'true';
      }

      if (req.query.resellerStatus) {
        filter.resellerStatus = req.query.resellerStatus;
      }

      const [customers, total] = await Promise.all([
        Customer.find(filter)
          .sort({ createdAt: -1 })
          .skip(skip)
          .limit(limit)
          .lean(),
        Customer.countDocuments(filter),
      ]);

      // Calculate lifetime stats per customer
      const customerIds = customers.map((c) => c._id);
      const orderStats = await Order.aggregate([
        { $match: { customer: { $in: customerIds } } },
        {
          $group: {
            _id: '$customer',
            totalOrders: { $sum: 1 },
            totalSpent: { $sum: { $ifNull: ['$pricing.grandTotal', '$pricing.finalPayable', '$totalAmount', 0] } },
            lastOrderDate: { $max: '$createdAt' },
          },
        },
      ]);

      const statsMap = new Map();
      orderStats.forEach((st) => {
        statsMap.set(String(st._id), st);
      });

      const enrichedCustomers = customers.map((c) => {
        const stats = statsMap.get(String(c._id)) || {
          totalOrders: 0,
          totalSpent: 0,
          lastOrderDate: null,
        };
        return {
          ...c,
          totalOrders: stats.totalOrders,
          totalSpent: stats.totalSpent,
          lastOrderDate: stats.lastOrderDate,
        };
      });

      return sendSuccess(res, {
        message: 'Customers retrieved successfully',
        data: enrichedCustomers,
        meta: {
          page,
          limit,
          total,
          totalPages: Math.ceil(total / limit),
        },
      });
    } catch (err) {
      return next(err);
    }
  }

  /**
   * Get single customer with profile, address list, and order history
   */
  async getCustomerById(req, res, next) {
    try {
      const { id } = req.params;
      if (!mongoose.Types.ObjectId.isValid(id)) {
        throw AppError.badRequest('Invalid customer ID');
      }

      const customer = await Customer.findById(id).lean();
      if (!customer) {
        throw AppError.notFound('Customer not found');
      }

      const [addresses, orders] = await Promise.all([
        Address.find({ customer: id }).sort({ isDefault: -1, createdAt: -1 }).lean(),
        Order.find({ customer: id }).sort({ createdAt: -1 }).limit(50).lean(),
      ]);

      const totalSpent = orders.reduce((acc, o) => {
        return acc + (o.pricing?.grandTotal || o.pricing?.finalPayable || o.totalAmount || 0);
      }, 0);

      return sendSuccess(res, {
        message: 'Customer profile retrieved successfully',
        data: {
          ...customer,
          addresses,
          orders,
          stats: {
            totalOrders: orders.length,
            totalSpent,
            lastOrderDate: orders[0]?.createdAt || null,
          },
        },
      });
    } catch (err) {
      return next(err);
    }
  }

  /**
   * Block / Unblock customer
   */
  async updateBlockStatus(req, res, next) {
    try {
      const { id } = req.params;
      const { isBlocked, reason } = req.body;

      if (!mongoose.Types.ObjectId.isValid(id)) {
        throw AppError.badRequest('Invalid customer ID');
      }

      const customer = await Customer.findById(id);
      if (!customer) {
        throw AppError.notFound('Customer not found');
      }

      customer.isBlocked = Boolean(isBlocked);
      customer.blockReason = isBlocked ? (reason?.trim() || 'Blocked by administrator') : null;

      await customer.save();

      return sendSuccess(res, {
        message: `Customer account ${isBlocked ? 'blocked' : 'unblocked'} successfully`,
        data: customer,
      });
    } catch (err) {
      return next(err);
    }
  }

  /**
   * Toggle Cash On Delivery restriction
   */
  async updateCodRestriction(req, res, next) {
    try {
      const { id } = req.params;
      const { codRestricted } = req.body;

      if (!mongoose.Types.ObjectId.isValid(id)) {
        throw AppError.badRequest('Invalid customer ID');
      }

      const customer = await Customer.findById(id);
      if (!customer) {
        throw AppError.notFound('Customer not found');
      }

      customer.codRestricted = Boolean(codRestricted);
      await customer.save();

      return sendSuccess(res, {
        message: `Customer COD access ${codRestricted ? 'restricted' : 'restored'} successfully`,
        data: customer,
      });
    } catch (err) {
      return next(err);
    }
  }

  /**
   * Add administrative CRM note to customer profile
   */
  async addAdminNote(req, res, next) {
    try {
      const { id } = req.params;
      const { note } = req.body;

      if (!mongoose.Types.ObjectId.isValid(id)) {
        throw AppError.badRequest('Invalid customer ID');
      }
      if (!note || !String(note).trim()) {
        throw AppError.badRequest('Note content is required');
      }

      const customer = await Customer.findById(id);
      if (!customer) {
        throw AppError.notFound('Customer not found');
      }

      const authorName = req.user?.name || req.user?.email || 'Staff Member';
      customer.adminNotes = customer.adminNotes || [];
      customer.adminNotes.unshift({
        note: String(note).trim(),
        author: authorName,
        createdAt: new Date(),
      });

      await customer.save();

      return sendSuccess(res, {
        message: 'Admin note recorded successfully',
        data: customer.adminNotes,
      });
    } catch (err) {
      return next(err);
    }
  }
}

module.exports = new AdminCustomerController();

