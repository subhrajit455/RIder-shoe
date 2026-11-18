const ShippingPrice = require('./models/shippingPrice.model');
const AppError = require('../../core/errors/appError');
const { sendSuccess } = require('../../core/http/response');

class ShippingPriceController {
  async listShippingPrices(req, res, next) {
    try {
      const { page = 1, limit = 20, search } = req.query;
      const pageNum = Math.max(1, parseInt(page, 10) || 1);
      const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 20));
      const skip = (pageNum - 1) * limitNum;

      const filter = {};
      if (search && search.trim()) {
        filter.pincode = { $regex: search.trim(), $options: 'i' };
      }

      const [items, total] = await Promise.all([
        ShippingPrice.find(filter)
          .sort({ pincode: 1 })
          .skip(skip)
          .limit(limitNum)
          .lean(),
        ShippingPrice.countDocuments(filter),
      ]);

      return sendSuccess(res, {
        message: 'Shipping prices retrieved successfully',
        data: items,
        meta: {
          page: pageNum,
          limit: limitNum,
          total,
          totalPages: Math.ceil(total / limitNum),
        },
      });
    } catch (err) {
      return next(err);
    }
  }

  async getShippingPriceByPincode(req, res, next) {
    try {
      const { pincode } = req.params;
      const rate = await ShippingPrice.findOne({
        pincode: pincode.trim(),
        isActive: true,
      }).lean();

      return sendSuccess(res, {
        message: rate ? 'Pincode shipping price found' : 'No custom pincode shipping rate',
        data: rate || null,
      });
    } catch (err) {
      return next(err);
    }
  }

  async createShippingPrice(req, res, next) {
    try {
      const { pincode, price, notes, isActive = true } = req.body;
      const pin = String(pincode || '').trim();

      if (!/^[1-9][0-9]{5}$/.test(pin)) {
        throw AppError.badRequest('Must be a valid 6-digit Indian PIN code');
      }

      if (price === undefined || price === null || price < 0) {
        throw AppError.badRequest('Valid non-negative shipping price in integer paise is required');
      }

      const existing = await ShippingPrice.findOne({ pincode: pin });
      if (existing) {
        throw AppError.conflict(`Shipping price for pincode ${pin} already exists. Please update it instead.`);
      }

      const record = await ShippingPrice.create({
        pincode: pin,
        price: Math.round(Number(price)),
        notes: notes ? String(notes).trim() : '',
        isActive: Boolean(isActive),
      });

      return sendSuccess(res, {
        statusCode: 201,
        message: `Shipping rate for pincode ${pin} created successfully`,
        data: record,
      });
    } catch (err) {
      return next(err);
    }
  }

  async updateShippingPrice(req, res, next) {
    try {
      const { id } = req.params;
      const { price, notes, isActive, pincode } = req.body;

      const record = await ShippingPrice.findById(id);
      if (!record) {
        throw AppError.notFound(`Shipping price entry ${id} not found`);
      }

      if (pincode && pincode.trim() !== record.pincode) {
        const pin = pincode.trim();
        if (!/^[1-9][0-9]{5}$/.test(pin)) {
          throw AppError.badRequest('Must be a valid 6-digit Indian PIN code');
        }
        const dup = await ShippingPrice.findOne({ pincode: pin, _id: { $ne: record._id } });
        if (dup) {
          throw AppError.conflict(`Pincode ${pin} is already configured`);
        }
        record.pincode = pin;
      }

      if (price !== undefined && price !== null) {
        if (price < 0) throw AppError.badRequest('Price cannot be negative');
        record.price = Math.round(Number(price));
      }

      if (notes !== undefined) {
        record.notes = String(notes).trim();
      }

      if (isActive !== undefined) {
        record.isActive = Boolean(isActive);
      }

      await record.save();

      return sendSuccess(res, {
        message: `Shipping rate for pincode ${record.pincode} updated successfully`,
        data: record,
      });
    } catch (err) {
      return next(err);
    }
  }

  async deleteShippingPrice(req, res, next) {
    try {
      const { id } = req.params;
      const record = await ShippingPrice.findByIdAndDelete(id);
      if (!record) {
        throw AppError.notFound(`Shipping price entry ${id} not found`);
      }

      return sendSuccess(res, {
        message: `Shipping rate for pincode ${record.pincode} deleted successfully`,
        data: { id: record._id, pincode: record.pincode },
      });
    } catch (err) {
      return next(err);
    }
  }
}

module.exports = new ShippingPriceController();
