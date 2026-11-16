const Order = require('../orders/models/order.model');
const Variant = require('../catalog/models/variant.model');
const Audience = require('../catalog/models/audience.model');
const Category = require('../catalog/models/category.model');
const Product = require('../catalog/models/product.model');
const Review = require('../reviews/models/review.model');
const Enquiry = require('../cms/models/enquiry.model');
const PayoutRequest = require('../reselling/models/payoutRequest.model');
const ManualReturn = require('../manualReturns/models/manualReturn.model');
const {
  ORDER_STATUS,
  PAYMENT_METHOD,
  PAYMENT_STATUS,
  REVIEW_STATUS,
  PAYOUT_STATUS,
} = require('@younora/shared-constants');

const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;

function getIstDateRange(period = '7d', customStart = null, customEnd = null) {
  const nowUtc = new Date();

  if (period === 'custom' && customStart) {
    const start = new Date(customStart);
    const end = customEnd ? new Date(customEnd) : nowUtc;
    return { start, end };
  }

  const nowIst = new Date(nowUtc.getTime() + IST_OFFSET_MS);
  const year = nowIst.getUTCFullYear();
  const month = nowIst.getUTCMonth();
  const date = nowIst.getUTCDate();

  let daysBack = 6;
  if (period === '1d' || period === 'today') {
    daysBack = 0;
  } else if (period === '30d') {
    daysBack = 29;
  }

  const startUtc = new Date(Date.UTC(year, month, date - daysBack, 0, 0, 0) - IST_OFFSET_MS);
  return { start: startUtc, end: nowUtc };
}

class DashboardService {
  /**
   * Returns comprehensive executive dashboard KPIs (§17 B12).
   */
  async getDashboardSummary({ period = '7d', startDate = null, endDate = null }) {
    const { start, end } = getIstDateRange(period, startDate, endDate);

    const baseOrderFilter = {
      createdAt: { $gte: start, $lte: end },
      status: { $ne: ORDER_STATUS.CANCELLED },
      $nor: [
        {
          'payment.method': PAYMENT_METHOD.ONLINE,
          'payment.status': { $in: [PAYMENT_STATUS.PENDING, PAYMENT_STATUS.FAILED] },
        },
        {
          status: ORDER_STATUS.PENDING_PAYMENT,
          'payment.method': PAYMENT_METHOD.ONLINE,
        },
      ],
    };

    const [
      salesKpis,
      pipelineStats,
      paymentSplit,
      topProducts,
      inventoryAlerts,
      moderationStats,
      resellingKpis,
      salesTrend,
      manualReturnsCount,
      catalogStats,
    ] = await Promise.all([
      this.getSalesKpis(baseOrderFilter, start, end),
      this.getOrderPipeline(),
      this.getPaymentSplit(baseOrderFilter),
      this.getTopProducts(baseOrderFilter),
      this.getInventoryAlerts(),
      this.getModerationStats(),
      this.getResellingKpis(baseOrderFilter),
      this.getSalesTrend(start, end),
      ManualReturn.countDocuments({ createdAt: { $gte: start, $lte: end } }),
      this.getCatalogStats(),
    ]);

    return {
      period,
      dateRange: { start, end },
      sales: salesKpis,
      pipeline: pipelineStats,
      paymentSplit,
      topProducts,
      inventory: inventoryAlerts,
      moderation: moderationStats,
      reselling: resellingKpis,
      trend: salesTrend,
      returnsCount: manualReturnsCount,
      catalog: catalogStats,
    };
  }

  /**
   * Evaluates Gross Sales, Net Sales, Orders Count, and AOV
   */
  async getSalesKpis(filter, start, end) {
    const orders = await Order.find(filter).select('pricing payment').lean();

    let grossSales = 0;
    let ordersCount = orders.length;

    for (const o of orders) {
      grossSales += o.pricing?.grandTotal || o.pricing?.total || 0;
    }

    const returns = await ManualReturn.find({
      createdAt: { $gte: start, $lte: end },
    })
      .select('refund')
      .lean();

    const totalRefunds = returns.reduce((sum, r) => sum + (r.refund?.amount || 0), 0);
    const netSales = Math.max(0, grossSales - totalRefunds);
    const aov = ordersCount > 0 ? Math.round(grossSales / ordersCount) : 0;

    return {
      grossSales,
      netSales,
      totalRefunds,
      ordersCount,
      aov,
    };
  }

  /**
   * Returns order pipeline count grouped by status
   */
  async getOrderPipeline() {
    const pipelineCounts = await Order.aggregate([
      {
        $match: {
          $nor: [
            {
              'payment.method': PAYMENT_METHOD.ONLINE,
              'payment.status': { $in: [PAYMENT_STATUS.PENDING, PAYMENT_STATUS.FAILED] },
            },
            {
              status: ORDER_STATUS.PENDING_PAYMENT,
              'payment.method': PAYMENT_METHOD.ONLINE,
            },
          ],
        },
      },
      {
        $group: {
          _id: '$status',
          count: { $sum: 1 },
        },
      },
    ]);

    const result = {
      PENDING_PAYMENT: 0,
      CONFIRMED: 0,
      PACKED: 0,
      READY_TO_SHIP: 0,
      SHIPPED: 0,
      OUT_FOR_DELIVERY: 0,
      DELIVERED: 0,
      CANCELLED: 0,
      RTO: 0,
      COMPLETED: 0,
    };

    for (const item of pipelineCounts) {
      if (result[item._id] !== undefined) {
        result[item._id] = item.count;
      }
    }

    return result;
  }

  /**
   * Computes volume and revenue split between Online (Prepaid) and COD
   */
  async getPaymentSplit(filter) {
    const orders = await Order.find(filter).select('payment pricing').lean();

    let onlineCount = 0;
    let onlineRevenue = 0;
    let codCount = 0;
    let codRevenue = 0;

    for (const o of orders) {
      const amount = o.pricing?.grandTotal || o.pricing?.total || 0;
      if (o.payment?.method === PAYMENT_METHOD.COD) {
        codCount++;
        codRevenue += amount;
      } else {
        onlineCount++;
        onlineRevenue += amount;
      }
    }

    const totalOrders = onlineCount + codCount;
    const totalRevenue = onlineRevenue + codRevenue;

    return {
      online: {
        count: onlineCount,
        revenue: onlineRevenue,
        volumePercent: totalOrders > 0 ? Math.round((onlineCount / totalOrders) * 100) : 0,
        revenuePercent: totalRevenue > 0 ? Math.round((onlineRevenue / totalRevenue) * 100) : 0,
      },
      cod: {
        count: codCount,
        revenue: codRevenue,
        volumePercent: totalOrders > 0 ? Math.round((codCount / totalOrders) * 100) : 0,
        revenuePercent: totalRevenue > 0 ? Math.round((codRevenue / totalRevenue) * 100) : 0,
      },
    };
  }

  /**
   * Top selling products by volume and revenue
   */
  async getTopProducts(filter) {
    const topProducts = await Order.aggregate([
      { $match: filter },
      { $unwind: '$items' },
      {
        $group: {
          _id: '$items.product',
          name: { $first: '$items.name' },
          sku: { $first: '$items.sku' },
          qtySold: { $sum: '$items.qty' },
          revenue: { $sum: '$items.lineTotal' },
        },
      },
      { $sort: { qtySold: -1, revenue: -1 } },
      { $limit: 5 },
    ]);

    return topProducts;
  }

  /**
   * Stock health: low stock and out-of-stock active variants
   */
  async getInventoryAlerts() {
    const [lowStockVariants, outOfStockVariants] = await Promise.all([
      Variant.countDocuments({
        isActive: true,
        stock: { $gt: 0, $lte: 5 },
      }),
      Variant.countDocuments({
        isActive: true,
        stock: 0,
      }),
    ]);

    return {
      lowStockCount: lowStockVariants,
      outOfStockCount: outOfStockVariants,
    };
  }

  /**
   * Moderation inbox queue counts
   */
  async getModerationStats() {
    const [pendingReviews, newEnquiries] = await Promise.all([
      Review.countDocuments({ status: REVIEW_STATUS.PENDING }),
      Enquiry.countDocuments({ status: 'NEW' }),
    ]);

    return {
      pendingReviewsCount: pendingReviews,
      unreadEnquiriesCount: newEnquiries,
    };
  }

  /**
   * Reselling module analytics
   */
  async getResellingKpis(filter) {
    const resellerOrderFilter = {
      ...filter,
      'reselling.isResellerOrder': true,
    };

    const resellerOrders = await Order.find(resellerOrderFilter)
      .select('pricing items')
      .lean();

    let grossResellingSales = 0;
    let totalResellerMargin = 0;

    for (const o of resellerOrders) {
      grossResellingSales += o.pricing?.grandTotal || o.pricing?.total || 0;
      for (const item of o.items || []) {
        if (item.marginPerUnit > 0) {
          totalResellerMargin += item.marginPerUnit * item.qty;
        }
      }
    }

    const pendingPayouts = await PayoutRequest.find({
      status: PAYOUT_STATUS.REQUESTED,
    }).lean();

    const pendingPayoutsAmount = pendingPayouts.reduce((sum, p) => sum + (p.amount || 0), 0);

    return {
      ordersCount: resellerOrders.length,
      grossResellingSales,
      totalResellerMargin,
      pendingPayoutsCount: pendingPayouts.length,
      pendingPayoutsAmount,
    };
  }

  /**
   * Daily sales trend grouping by IST date (YYYY-MM-DD)
   */
  async getSalesTrend(start, end) {
    const trendData = await Order.aggregate([
      {
        $match: {
          createdAt: { $gte: start, $lte: end },
          status: { $ne: ORDER_STATUS.CANCELLED },
        },
      },
      {
        $group: {
          _id: {
            $dateToString: {
              date: { $add: ['$createdAt', IST_OFFSET_MS] },
              format: '%Y-%m-%d',
            },
          },
          ordersCount: { $sum: 1 },
          grossSales: { $sum: '$pricing.grandTotal' },
        },
      },
      { $sort: { _id: 1 } },
    ]);

    return trendData.map((d) => ({
      date: d._id,
      ordersCount: d.ordersCount,
      grossSales: d.grossSales,
    }));
  }

  /**
   * Catalog & Audience health stats
   */
  async getCatalogStats() {
    const [audiences, audiencesCount, categoriesCount, productsCount] = await Promise.all([
      Audience.find({ isDeleted: { $ne: true } }).sort({ sortOrder: 1, createdAt: -1 }).limit(10).lean(),
      Audience.countDocuments({ isDeleted: { $ne: true } }),
      Category.countDocuments({ isDeleted: { $ne: true } }),
      Product.countDocuments({ isDeleted: { $ne: true } }),
    ]);

    return {
      audiencesCount,
      categoriesCount,
      productsCount,
      audiences: audiences.map((a) => ({
        id: a._id,
        name: a.name,
        slug: a.slug,
        isActive: a.isActive !== false,
      })),
    };
  }
}

module.exports = new DashboardService();

