const Order = require('../orders/models/order.model');
const Invoice = require('../orders/models/invoice.model');
const inventoryService = require('../inventory/inventory.service');
const ManualReturn = require('../manualReturns/models/manualReturn.model');
const Customer = require('../users/models/customer.model');
const resellerService = require('../reselling/reseller.service');
const { toCsv } = require('./reportExporter');
const { ORDER_STATUS } = require('@younora/shared-constants');

const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;

function formatIstDate(date) {
  if (!date) return '';
  const istDate = new Date(new Date(date).getTime() + IST_OFFSET_MS);
  return istDate.toISOString().replace('T', ' ').substring(0, 19);
}

function paiseToRupees(paise) {
  if (paise === null || paise === undefined) return '0.00';
  return (Number(paise) / 100).toFixed(2);
}

class ReportsService {
  /**
   * Sales Register Report
   */
  async getSalesReport({ startDate, endDate, format = 'json' }) {
    const filter = { status: { $ne: ORDER_STATUS.CANCELLED } };
    if (startDate || endDate) {
      filter.createdAt = {};
      if (startDate) filter.createdAt.$gte = new Date(startDate);
      if (endDate) filter.createdAt.$lte = new Date(endDate);
    }

    const orders = await Order.find(filter)
      .populate('customer', 'name email phone')
      .sort({ createdAt: -1 })
      .lean();

    const rows = orders.map((o) => {
      const itemsCount = (o.items || []).reduce((acc, i) => acc + (i.qty || 0), 0);
      return {
        orderNo: o.orderNo,
        date: formatIstDate(o.createdAt),
        customerName: o.shippingAddress?.name || o.customer?.name || 'Guest',
        status: o.status,
        paymentMethod: o.payment?.method || 'ONLINE',
        paymentStatus: o.payment?.status || 'PENDING',
        itemsCount,
        itemsTotal: paiseToRupees(o.pricing?.itemsTotal),
        discount: paiseToRupees(o.pricing?.discount || o.pricing?.couponDiscount),
        taxableAmount: paiseToRupees(o.pricing?.taxableAmount),
        cgst: paiseToRupees(o.pricing?.gstTotal?.cgst),
        sgst: paiseToRupees(o.pricing?.gstTotal?.sgst),
        igst: paiseToRupees(o.pricing?.gstTotal?.igst),
        shippingFee: paiseToRupees(o.pricing?.shippingFee),
        grandTotal: paiseToRupees(o.pricing?.grandTotal || o.pricing?.total),
      };
    });

    const columns = [
      { key: 'orderNo', label: 'Order Number' },
      { key: 'date', label: 'Order Date (IST)' },
      { key: 'customerName', label: 'Customer' },
      { key: 'status', label: 'Order Status' },
      { key: 'paymentMethod', label: 'Payment Method' },
      { key: 'paymentStatus', label: 'Payment Status' },
      { key: 'itemsCount', label: 'Items Qty' },
      { key: 'itemsTotal', label: 'Items Total (₹)' },
      { key: 'discount', label: 'Discount (₹)' },
      { key: 'taxableAmount', label: 'Taxable Value (₹)' },
      { key: 'cgst', label: 'CGST (₹)' },
      { key: 'sgst', label: 'SGST (₹)' },
      { key: 'igst', label: 'IGST (₹)' },
      { key: 'shippingFee', label: 'Shipping Fee (₹)' },
      { key: 'grandTotal', label: 'Grand Total (₹)' },
    ];

    if (format === 'csv') {
      return {
        isCsv: true,
        csv: toCsv(rows, columns),
        filename: `sales-report-${Date.now()}.csv`,
      };
    }

    return { rows, columns, total: rows.length };
  }

  /**
   * GST Tax Invoices Register Report
   */
  async getGstInvoicesReport({ startDate, endDate, format = 'json' }) {
    const filter = {};
    if (startDate || endDate) {
      filter.createdAt = {};
      if (startDate) filter.createdAt.$gte = new Date(startDate);
      if (endDate) filter.createdAt.$lte = new Date(endDate);
    }

    const invoices = await Invoice.find(filter)
      .populate('order', 'orderNo payment')
      .sort({ createdAt: -1 })
      .lean();

    const rows = invoices.map((inv) => ({
      invoiceNo: inv.number || inv.invoiceNo,
      type: inv.type,
      date: formatIstDate(inv.createdAt),
      orderNo: inv.order?.orderNo || inv.orderNo,
      customerName: inv.issuedTo?.name || inv.customerSnapshot?.name || 'Customer',
      state: inv.issuedTo?.state || inv.customerSnapshot?.state || '',
      stateCode: inv.issuedTo?.stateCode || inv.customerSnapshot?.stateCode || '',
      taxableAmount: paiseToRupees(inv.totals?.taxableAmount ?? inv.pricingSnapshot?.taxableAmount),
      cgst: paiseToRupees(inv.totals?.cgst ?? inv.pricingSnapshot?.gstTotal?.cgst),
      sgst: paiseToRupees(inv.totals?.sgst ?? inv.pricingSnapshot?.gstTotal?.sgst),
      igst: paiseToRupees(inv.totals?.igst ?? inv.pricingSnapshot?.gstTotal?.igst),
      grandTotal: paiseToRupees(inv.totals?.grandTotal ?? inv.pricingSnapshot?.grandTotal),
    }));

    const columns = [
      { key: 'invoiceNo', label: 'Invoice Number' },
      { key: 'type', label: 'Invoice Type' },
      { key: 'date', label: 'Invoice Date (IST)' },
      { key: 'orderNo', label: 'Order Number' },
      { key: 'customerName', label: 'Buyer Name' },
      { key: 'state', label: 'Place of Supply (State)' },
      { key: 'stateCode', label: 'State Code' },
      { key: 'taxableAmount', label: 'Taxable Value (₹)' },
      { key: 'cgst', label: 'CGST (₹)' },
      { key: 'sgst', label: 'SGST (₹)' },
      { key: 'igst', label: 'IGST (₹)' },
      { key: 'grandTotal', label: 'Invoice Total (₹)' },
    ];

    if (format === 'csv') {
      return {
        isCsv: true,
        csv: toCsv(rows, columns),
        filename: `gst-invoices-report-${Date.now()}.csv`,
      };
    }

    return { rows, columns, total: rows.length };
  }

  /**
   * Batch-wise Inventory Audit Report
   */
  async getBatchWiseReport({ format = 'json', canViewCost = false, ...query }) {
    const rows = await inventoryService.getBatchWiseReport(query, { canViewCost });

    if (format === 'csv') {
      const columns = [
        { key: 'batchNo', label: 'Batch No' },
        { key: 'status', label: 'Batch Status' },
        { key: 'receivedOn', label: 'Received On' },
        ...(canViewCost
          ? [
              { key: 'supplier', label: 'Supplier' },
              { key: 'costPerUnit', label: 'Cost Per Unit (Paise)' },
              { key: 'availableStockCostValuationPaise', label: 'Valuation (Paise)' },
            ]
          : []),
        { key: 'totalReceived', label: 'Qty Received' },
        { key: 'totalAvailable', label: 'Qty Available' },
        { key: 'totalReserved', label: 'Qty Reserved' },
        { key: 'totalSold', label: 'Qty Sold' },
        { key: 'totalReturned', label: 'Qty Returned' },
        { key: 'totalDamaged', label: 'Qty Damaged' },
      ];

      return {
        isCsv: true,
        csv: toCsv(rows, columns),
        filename: `batch-wise-report-${Date.now()}.csv`,
      };
    }

    return rows;
  }

  /**
   * Manual Returns Register Report
   */
  async getManualReturnsReport({ startDate, endDate, format = 'json' }) {
    const filter = {};
    if (startDate || endDate) {
      filter.createdAt = {};
      if (startDate) filter.createdAt.$gte = new Date(startDate);
      if (endDate) filter.createdAt.$lte = new Date(endDate);
    }

    const returns = await ManualReturn.find(filter)
      .populate('customer', 'name phone email')
      .sort({ createdAt: -1 })
      .lean();

    const rows = [];
    for (const ret of returns) {
      for (const item of ret.items || []) {
        rows.push({
          returnNo: ret.returnNo,
          date: formatIstDate(ret.createdAt),
          orderNo: ret.orderNo,
          customerName: ret.customer?.name || 'Customer',
          sku: item.sku,
          name: item.name,
          qty: item.qty,
          condition: item.condition,
          reason: item.reason,
          restocked: item.restocked ? 'YES' : 'NO',
          refundMode: ret.refund?.mode || 'NONE',
          refundAmount: paiseToRupees(item.itemRefundAmount),
          resellerMarginReversed: paiseToRupees(ret.resellerReversal?.amountReversed),
        });
      }
    }

    const columns = [
      { key: 'returnNo', label: 'Return No' },
      { key: 'date', label: 'Return Date (IST)' },
      { key: 'orderNo', label: 'Order No' },
      { key: 'customerName', label: 'Customer' },
      { key: 'sku', label: 'SKU' },
      { key: 'name', label: 'Product' },
      { key: 'qty', label: 'Return Qty' },
      { key: 'condition', label: 'Condition' },
      { key: 'reason', label: 'Reason' },
      { key: 'restocked', label: 'Restocked' },
      { key: 'refundMode', label: 'Refund Mode' },
      { key: 'refundAmount', label: 'Refund (₹)' },
      { key: 'resellerMarginReversed', label: 'Reseller Reversal (₹)' },
    ];

    if (format === 'csv') {
      return {
        isCsv: true,
        csv: toCsv(rows, columns),
        filename: `manual-returns-report-${Date.now()}.csv`,
      };
    }

    return { rows, columns, total: rows.length };
  }

  /**
   * Reseller Performance & Wallet Report
   */
  async getResellingReport({ format = 'json' }) {
    const resellers = await Customer.find({
      resellerStatus: { $ne: 'NONE' },
    })
      .select('name email phone resellerStatus resellerCode createdAt')
      .sort({ createdAt: -1 })
      .lean();

    const rows = await Promise.all(
      resellers.map(async (r) => {
        const balances = await resellerService.getWalletBalances(r._id);
        const ordersCount = await Order.countDocuments({
          'reselling.reseller': r._id,
          status: { $ne: ORDER_STATUS.CANCELLED },
        });

        return {
          resellerCode: r.resellerCode || 'N/A',
          name: r.name,
          email: r.email,
          phone: r.phone,
          status: r.resellerStatus,
          ordersCount,
          lifetimeEarnings: paiseToRupees(balances.lifetimeEarnings),
          availableBalance: paiseToRupees(balances.availableBalance),
          withdrawableBalance: paiseToRupees(balances.withdrawableBalance),
          pendingBalance: paiseToRupees(balances.pendingBalance),
          totalPaidOut: paiseToRupees(balances.totalPaidOut),
        };
      })
    );

    const columns = [
      { key: 'resellerCode', label: 'Reseller Code' },
      { key: 'name', label: 'Name' },
      { key: 'email', label: 'Email' },
      { key: 'phone', label: 'Phone' },
      { key: 'status', label: 'Reseller Status' },
      { key: 'ordersCount', label: 'Total Orders' },
      { key: 'lifetimeEarnings', label: 'Lifetime Commission (₹)' },
      { key: 'availableBalance', label: 'Available Balance (₹)' },
      { key: 'withdrawableBalance', label: 'Withdrawable Balance (₹)' },
      { key: 'pendingBalance', label: 'Pending Hold (₹)' },
      { key: 'totalPaidOut', label: 'Total Paid Out (₹)' },
    ];

    if (format === 'csv') {
      return {
        isCsv: true,
        csv: toCsv(rows, columns),
        filename: `reselling-report-${Date.now()}.csv`,
      };
    }

    return { rows, columns, total: rows.length };
  }

  /**
   * Customers Report
   */
  async getCustomersReport({ format = 'json' }) {
    const customers = await Customer.find({})
      .select('name email phone isVerified isBlocked resellerStatus createdAt')
      .sort({ createdAt: -1 })
      .lean();

    const rows = await Promise.all(
      customers.map(async (c) => {
        const orders = await Order.find({
          customer: c._id,
          status: { $ne: ORDER_STATUS.CANCELLED },
        })
          .select('pricing')
          .lean();

        const totalSpend = orders.reduce(
          (sum, o) => sum + (o.pricing?.grandTotal || o.pricing?.total || 0),
          0
        );

        return {
          name: c.name,
          email: c.email,
          phone: c.phone,
          isVerified: c.isVerified ? 'YES' : 'NO',
          isBlocked: c.isBlocked ? 'YES' : 'NO',
          resellerStatus: c.resellerStatus,
          ordersCount: orders.length,
          totalSpend: paiseToRupees(totalSpend),
          registeredAt: formatIstDate(c.createdAt),
        };
      })
    );

    const columns = [
      { key: 'name', label: 'Customer Name' },
      { key: 'email', label: 'Email' },
      { key: 'phone', label: 'Phone' },
      { key: 'isVerified', label: 'Verified' },
      { key: 'isBlocked', label: 'Blocked' },
      { key: 'resellerStatus', label: 'Reseller Status' },
      { key: 'ordersCount', label: 'Orders Count' },
      { key: 'totalSpend', label: 'Total Spend (₹)' },
      { key: 'registeredAt', label: 'Registered (IST)' },
    ];

    if (format === 'csv') {
      return {
        isCsv: true,
        csv: toCsv(rows, columns),
        filename: `customers-report-${Date.now()}.csv`,
      };
    }

    return { rows, columns, total: rows.length };
  }
}

module.exports = new ReportsService();

