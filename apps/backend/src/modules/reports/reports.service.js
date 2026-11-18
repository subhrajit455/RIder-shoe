const Order = require('../orders/models/order.model');
const Invoice = require('../orders/models/invoice.model');
const inventoryService = require('../inventory/inventory.service');
const ManualReturn = require('../manualReturns/models/manualReturn.model');
const Customer = require('../users/models/customer.model');
const resellerService = require('../reselling/reseller.service');
const WalletTransaction = require('../reselling/models/walletTransaction.model');
const PayoutRequest = require('../reselling/models/payoutRequest.model');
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
      if (endDate) {
        const end = new Date(endDate);
        if (/^\d{4}-\d{2}-\d{2}$/.test(String(endDate).trim())) {
          end.setHours(23, 59, 59, 999);
        }
        filter.createdAt.$lte = end;
      }
    }

    const orders = await Order.find(filter)
      .populate('customer', 'name email phone')
      .sort({ createdAt: -1 })
      .lean();

    const rows = orders.map((o) => {
      const itemsCount = (o.items || []).reduce((acc, i) => acc + (i.qty || 0), 0);
      const itemsTotalPaise = o.pricing?.itemsTotal || 0;
      const discountPaise = o.pricing?.discount || o.pricing?.couponDiscount || 0;
      const grandTotalPaise = o.pricing?.grandTotal || o.pricing?.total || 0;
      const cgstPaise = o.pricing?.gstTotal?.cgst || 0;
      const sgstPaise = o.pricing?.gstTotal?.sgst || 0;
      const igstPaise = o.pricing?.gstTotal?.igst || 0;
      const itemGstSum = (o.items || []).reduce((sum, i) => sum + (i.gstAmount || 0), 0);
      const totalGstPaise =
        o.pricing?.gstTotal?.total ||
        cgstPaise + sgstPaise + igstPaise ||
        itemGstSum ||
        Math.round(grandTotalPaise - grandTotalPaise / 1.12);
      const itemTaxableSum = (o.items || []).reduce((sum, i) => sum + (i.taxableValue || 0), 0);
      const taxableAmountPaise =
        o.pricing?.taxableAmount ||
        itemTaxableSum ||
        Math.max(0, grandTotalPaise - totalGstPaise - (o.pricing?.shippingFee || 0) - (o.pricing?.codFee || 0));

      return {
        _id: o._id,
        orderNo: o.orderNo,
        date: formatIstDate(o.createdAt),
        orderDate: o.createdAt,
        customerName: o.shippingAddress?.name || o.customer?.name || 'Guest',
        status: o.status,
        orderStatus: o.status,
        paymentMethod: o.payment?.method || 'ONLINE',
        paymentStatus: o.payment?.status || 'PENDING',
        itemsCount,
        itemsTotalPaise,
        discountPaise,
        taxableAmountPaise,
        totalGstPaise,
        grandTotalPaise,
        itemsTotal: paiseToRupees(itemsTotalPaise),
        discount: paiseToRupees(discountPaise),
        taxableAmount: paiseToRupees(taxableAmountPaise),
        cgst: paiseToRupees(cgstPaise),
        sgst: paiseToRupees(sgstPaise),
        igst: paiseToRupees(igstPaise),
        totalGst: paiseToRupees(totalGstPaise),
        shippingFee: paiseToRupees(o.pricing?.shippingFee || 0),
        grandTotal: paiseToRupees(grandTotalPaise),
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

    const rows = invoices.map((inv) => {
      const taxableValuePaise = inv.totals?.taxableAmount ?? inv.pricingSnapshot?.taxableAmount ?? 0;
      const cgstPaise = inv.totals?.cgst ?? inv.pricingSnapshot?.gstTotal?.cgst ?? 0;
      const sgstPaise = inv.totals?.sgst ?? inv.pricingSnapshot?.gstTotal?.sgst ?? 0;
      const igstPaise = inv.totals?.igst ?? inv.pricingSnapshot?.gstTotal?.igst ?? 0;
      const totalTaxPaise = inv.totals?.totalGst ?? cgstPaise + sgstPaise + igstPaise;
      const totalAmountPaise = inv.totals?.grandTotal ?? inv.pricingSnapshot?.grandTotal ?? 0;
      const stateName = inv.issuedTo?.state || inv.customerSnapshot?.state || '';
      const stateCode = inv.issuedTo?.stateCode || inv.customerSnapshot?.stateCode || '';
      const buyerName = inv.issuedTo?.name || inv.customerSnapshot?.name || 'Customer';

      return {
        _id: inv._id,
        invoiceNo: inv.number || inv.invoiceNo,
        type: inv.type,
        date: formatIstDate(inv.createdAt),
        invoiceDate: inv.generatedAt || inv.createdAt,
        orderNo: inv.order?.orderNo || inv.orderNo,
        customerName: buyerName,
        buyerName,
        state: stateName,
        stateCode,
        placeOfSupply: stateName ? (stateCode ? `${stateName} (${stateCode})` : stateName) : '—',
        taxableValuePaise,
        totalTaxPaise,
        totalAmountPaise,
        taxableAmount: paiseToRupees(taxableValuePaise),
        taxableValue: paiseToRupees(taxableValuePaise),
        cgst: paiseToRupees(cgstPaise),
        sgst: paiseToRupees(sgstPaise),
        igst: paiseToRupees(igstPaise),
        totalTax: paiseToRupees(totalTaxPaise),
        grandTotal: paiseToRupees(totalAmountPaise),
        totalAmount: paiseToRupees(totalAmountPaise),
      };
    });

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
        const refundAmountPaise = item.itemRefundAmount ?? ret.refund?.amount ?? 0;
        rows.push({
          _id: ret._id,
          returnNo: ret.returnNo,
          date: formatIstDate(ret.createdAt),
          returnDate: ret.createdAt,
          orderNo: ret.orderNo,
          customerName: ret.customer?.name || 'Customer',
          sku: item.sku,
          name: item.name,
          qty: item.qty,
          condition: item.condition,
          reason: item.reason,
          restocked: item.restocked ? 'YES' : 'NO',
          refundMode: ret.refund?.mode || 'NONE',
          refundAmountPaise,
          refundAmount: paiseToRupees(refundAmountPaise),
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
        const resellerOrders = await Order.find({
          'reselling.reseller': r._id,
          status: { $ne: ORDER_STATUS.CANCELLED },
        })
          .select('pricing reselling')
          .lean();
        const ordersCount = resellerOrders.length;
        const grossSalesPaise = resellerOrders.reduce(
          (sum, o) => sum + (o.reselling?.buyerAmount || o.pricing?.finalPrice || o.pricing?.grandTotal || 0),
          0
        );
        const marginEarnedPaise = balances.lifetimeEarnings || 0;
        const pendingLiabilityPaise = balances.pendingBalance || 0;

        return {
          _id: r._id,
          resellerCode: r.resellerCode || 'N/A',
          name: r.name,
          resellerName: r.name,
          email: r.email,
          phone: r.phone,
          status: r.resellerStatus,
          ordersCount,
          totalOrders: ordersCount,
          grossSalesPaise,
          grossSales: paiseToRupees(grossSalesPaise),
          marginEarnedPaise,
          marginEarned: paiseToRupees(marginEarnedPaise),
          pendingLiabilityPaise,
          pendingLiability: paiseToRupees(pendingLiabilityPaise),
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
          _id: c._id,
          name: c.name,
          customerName: c.name,
          email: c.email,
          phone: c.phone,
          isVerified: c.isVerified ? 'YES' : 'NO',
          isBlocked: c.isBlocked ? 'YES' : 'NO',
          resellerStatus: c.resellerStatus,
          ordersCount: orders.length,
          totalOrders: orders.length,
          lifetimeSpendPaise: totalSpend,
          lifetimeSpend: paiseToRupees(totalSpend),
          totalSpend: paiseToRupees(totalSpend),
          registeredAt: formatIstDate(c.createdAt),
          registeredDate: c.createdAt,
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

  /**
   * Reseller Order Margins Breakdown Report
   */
  async getResellerMarginsReport({ startDate, endDate, status, format = 'json' }) {
    const filter = { 'reselling.isResellerOrder': true };
    if (startDate || endDate) {
      filter.createdAt = {};
      if (startDate) filter.createdAt.$gte = new Date(startDate);
      if (endDate) filter.createdAt.$lte = new Date(endDate);
    }
    if (status) {
      filter['reselling.marginStatus'] = status;
    }

    const orders = await Order.find(filter)
      .populate('reselling.reseller', 'name email phone resellerCode')
      .sort({ createdAt: -1 })
      .lean();

    const rows = orders.map((o) => {
      const reseller = o.reselling?.reseller || {};
      return {
        orderNo: o.orderNo,
        date: formatIstDate(o.createdAt),
        resellerCode: reseller.resellerCode || 'N/A',
        resellerName: reseller.name || 'N/A',
        customerName: o.shippingAddress?.fullName || o.customerSnapshot?.name || 'Customer',
        basePrice: paiseToRupees(o.reselling?.baseAmount || 0),
        finalPrice: paiseToRupees(
          o.reselling?.buyerAmount || o.pricing?.grandTotal || o.pricing?.total || 0
        ),
        margin: paiseToRupees(o.reselling?.marginTotal || 0),
        paymentMethod: o.paymentMethod || o.payment?.method || 'N/A',
        marginStatus: o.reselling?.marginStatus || 'NONE',
        orderStatus: o.status,
      };
    });

    const columns = [
      { key: 'orderNo', label: 'Order No' },
      { key: 'date', label: 'Order Date (IST)' },
      { key: 'resellerCode', label: 'Reseller Code' },
      { key: 'resellerName', label: 'Reseller Name' },
      { key: 'customerName', label: 'Customer Name' },
      { key: 'basePrice', label: 'Base Price (₹)' },
      { key: 'finalPrice', label: 'Final Price (₹)' },
      { key: 'margin', label: 'Reseller Margin (₹)' },
      { key: 'paymentMethod', label: 'Payment Method' },
      { key: 'marginStatus', label: 'Margin Status' },
      { key: 'orderStatus', label: 'Order Status' },
    ];

    if (format === 'csv') {
      return {
        isCsv: true,
        csv: toCsv(rows, columns),
        filename: `reseller-margins-report-${Date.now()}.csv`,
      };
    }

    return { rows, columns, total: rows.length };
  }

  /**
   * Reseller Platform Liability & Reconciliation Report (PLAN §9.8 item 5)
   */
  async getResellerLiabilityReport({ format = 'json' }) {
    const orders = await Order.find({
      'reselling.isResellerOrder': true,
      status: { $ne: ORDER_STATUS.CANCELLED },
    }).lean();

    const totalResellerOrders = orders.length;
    let codOrdersCount = 0;
    let codDeliveredCount = 0;
    let codCollectedPaise = 0;
    let wholesaleRevenuePaise = 0;
    let totalMarginAccruedPaise = 0;

    for (const o of orders) {
      wholesaleRevenuePaise += o.reselling?.baseAmount || 0;
      totalMarginAccruedPaise += o.reselling?.marginTotal || 0;
      const isCod = o.paymentMethod === 'COD' || o.payment?.method === 'COD';
      if (isCod) {
        codOrdersCount += 1;
        if (o.status === ORDER_STATUS.DELIVERED) {
          codDeliveredCount += 1;
          codCollectedPaise +=
            o.reselling?.buyerAmount || o.pricing?.grandTotal || o.pricing?.total || 0;
        }
      }
    }

    const pendingTxs = await WalletTransaction.aggregate([
      { $match: { status: 'PENDING' } },
      { $group: { _id: null, total: { $sum: '$amount' } } },
    ]);
    const pendingHoldPaise = pendingTxs[0]?.total || 0;

    const paidPayouts = await PayoutRequest.aggregate([
      { $match: { status: 'PAID' } },
      { $group: { _id: null, total: { $sum: '$amount' } } },
    ]);
    const totalPaidOutPaise = paidPayouts[0]?.total || 0;

    const reversals = await WalletTransaction.aggregate([
      { $match: { type: 'EARNING_RETURN' } },
      { $group: { _id: null, total: { $sum: '$amount' } } },
    ]);
    const totalReversedPaise = reversals[0]?.total || 0;

    const activeResellers = await Customer.find({ resellerStatus: { $ne: 'NONE' } })
      .select('_id')
      .lean();
    let totalAvailableBalancePaise = 0;
    for (const r of activeResellers) {
      const b = await resellerService.getWalletBalances(r._id);
      totalAvailableBalancePaise += b.availableBalance;
    }

    const summary = {
      totalResellerOrders,
      codOrdersCount,
      codDeliveredCount,
      codCollected: paiseToRupees(codCollectedPaise),
      wholesaleRevenue: paiseToRupees(wholesaleRevenuePaise),
      totalMarginAccrued: paiseToRupees(totalMarginAccruedPaise),
      pendingHold: paiseToRupees(pendingHoldPaise),
      availableBalance: paiseToRupees(totalAvailableBalancePaise),
      totalPaidOut: paiseToRupees(totalPaidOutPaise),
      marginReversals: paiseToRupees(totalReversedPaise),
    };

    const rows = [
      {
        category: 'Order Volume',
        metric: 'Total Active Reseller Orders',
        value: totalResellerOrders.toString(),
      },
      {
        category: 'Order Volume',
        metric: 'Total COD Reseller Orders',
        value: codOrdersCount.toString(),
      },
      {
        category: 'Order Volume',
        metric: 'Delivered COD Orders',
        value: codDeliveredCount.toString(),
      },
      {
        category: 'Collections',
        metric: 'COD Cash Collected from Customers (Delivered)',
        value: paiseToRupees(codCollectedPaise),
      },
      {
        category: 'Revenue & Margins',
        metric: 'Younora Wholesale Revenue Retained',
        value: paiseToRupees(wholesaleRevenuePaise),
      },
      {
        category: 'Revenue & Margins',
        metric: 'Gross Reseller Margin Accrued',
        value: paiseToRupees(totalMarginAccruedPaise),
      },
      {
        category: 'Wallet Liability',
        metric: 'Pending Margin in Hold Period',
        value: paiseToRupees(pendingHoldPaise),
      },
      {
        category: 'Wallet Liability',
        metric: 'Available Margin Withdrawable in Reseller Wallets',
        value: paiseToRupees(totalAvailableBalancePaise),
      },
      {
        category: 'Disbursements',
        metric: 'Total Disbursed Payouts (PAID)',
        value: paiseToRupees(totalPaidOutPaise),
      },
      {
        category: 'Adjustments',
        metric: 'Clawed Back Margins (Returns)',
        value: paiseToRupees(totalReversedPaise),
      },
    ];

    const columns = [
      { key: 'category', label: 'Category' },
      { key: 'metric', label: 'Liability Metric' },
      { key: 'value', label: 'Amount / Value (₹ or Count)' },
    ];

    if (format === 'csv') {
      return {
        isCsv: true,
        csv: toCsv(rows, columns),
        filename: `reseller-liability-report-${Date.now()}.csv`,
      };
    }

    return { summary, rows, columns, total: rows.length };
  }
}

module.exports = new ReportsService();

