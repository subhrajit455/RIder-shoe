const Invoice = require('./models/invoice.model');
const Settings = require('../settings/models/settings.model');
const { generateInvoiceNo } = require('../../core/utils/counters');
const { INVOICE_TYPE } = require('@younora/shared-constants');
const logger = require('../../core/logger');

class InvoiceService {
  /**
   * Generates invoice records for an order.
   * Internal invoice is always generated.
   * Reselling invoice is generated if order is a reseller order.
   *
   * @param {Object} order - Full order mongoose document or object
   * @param {import('mongoose').ClientSession} [session]
   */
  async generateInvoicesForOrder(order, session = undefined) {
    const invoices = [];

    // 1. Generate Internal Invoice
    const existingInternal = await Invoice.findOne({
      order: order._id,
      type: INVOICE_TYPE.INTERNAL,
    }).session(session || null);

    if (!existingInternal) {
      const internalNumber = await generateInvoiceNo(INVOICE_TYPE.INTERNAL, undefined, session);
      const internalInvoice = new Invoice({
        order: order._id,
        orderNo: order.orderNo,
        type: INVOICE_TYPE.INTERNAL,
        number: internalNumber,
        financialYear: internalNumber.split('/')[1],
        pdfUrl: `/api/v1/orders/${order.orderNo}/invoices/internal`,
        issuedTo: {
          name: order.billingAddress?.name || order.shippingAddress.name,
          phone: order.billingAddress?.phone || order.shippingAddress.phone,
          line1: order.billingAddress?.line1 || order.shippingAddress.line1,
          line2: order.billingAddress?.line2 || order.shippingAddress.line2 || '',
          city: order.billingAddress?.city || order.shippingAddress.city,
          state: order.billingAddress?.state || order.shippingAddress.state,
          stateCode: order.billingAddress?.stateCode || order.shippingAddress.stateCode || '07',
          pincode: order.billingAddress?.pincode || order.shippingAddress.pincode,
        },
        totals: {
          taxableAmount: order.pricing.taxableAmount,
          cgst: order.pricing.gstTotal.cgst,
          sgst: order.pricing.gstTotal.sgst,
          igst: order.pricing.gstTotal.igst,
          totalGst: order.pricing.gstTotal.total,
          shippingFee: order.pricing.shippingFee,
          codFee: order.pricing.codFee,
          discount: order.pricing.discount,
          grandTotal: order.pricing.grandTotal,
        },
      });

      await internalInvoice.save({ session });
      invoices.push(internalInvoice);
    }

    // 2. Generate Reselling Invoice if this is a reseller order
    if (order.reselling?.isResellerOrder) {
      const existingReselling = await Invoice.findOne({
        order: order._id,
        type: INVOICE_TYPE.RESELLING,
      }).session(session || null);

      if (!existingReselling) {
        const settings = await Settings.getSettings();
        const invoiceMode = settings.reselling?.invoiceMode || 'FINAL_PRICE';

        let resellingTotals;
        if (invoiceMode === 'FINAL_PRICE' && order.pricing.finalPrice) {
          const isIntraState = order.pricing.gstTotal?.isIntraState ?? true;
          let calculatedGst = 0;

          for (const item of order.items) {
            const unitPrice = item.resalePrice || item.sellingPrice;
            const lineTotal = unitPrice * item.qty;
            const gstRate = item.gstPercent ?? 0;
            const lineTaxable = Math.round(lineTotal / (1 + gstRate / 100));
            const lineGst = lineTotal - lineTaxable;

            calculatedGst += lineGst;
          }

          let cgst = 0;
          let sgst = 0;
          let igst = 0;

          if (isIntraState) {
            cgst = Math.floor(calculatedGst / 2);
            sgst = calculatedGst - cgst;
          } else {
            igst = calculatedGst;
          }

          resellingTotals = {
            taxableAmount: order.pricing.finalPrice - calculatedGst,
            cgst,
            sgst,
            igst,
            totalGst: calculatedGst,
            shippingFee: 0,
            codFee: 0,
            discount: 0,
            grandTotal: order.pricing.finalPrice,
          };
        } else {
          // BASE_PRICE mode: customer invoice shows base items total
          resellingTotals = {
            taxableAmount: order.pricing.taxableAmount,
            cgst: order.pricing.gstTotal.cgst,
            sgst: order.pricing.gstTotal.sgst,
            igst: order.pricing.gstTotal.igst,
            totalGst: order.pricing.gstTotal.total,
            shippingFee: order.pricing.shippingFee,
            codFee: order.pricing.codFee,
            discount: order.pricing.discount,
            grandTotal: order.pricing.grandTotal,
          };
        }

        const resellingNumber = await generateInvoiceNo(INVOICE_TYPE.RESELLING, undefined, session);
        const resellingInvoice = new Invoice({
          order: order._id,
          orderNo: order.orderNo,
          type: INVOICE_TYPE.RESELLING,
          number: resellingNumber,
          financialYear: resellingNumber.split('/')[1],
          pdfUrl: `/api/v1/orders/${order.orderNo}/invoices/reselling`,
          issuedTo: {
            name: order.shippingAddress.name,
            phone: order.shippingAddress.phone,
            line1: order.shippingAddress.line1,
            line2: order.shippingAddress.line2 || '',
            city: order.shippingAddress.city,
            state: order.shippingAddress.state,
            stateCode: order.shippingAddress.stateCode || '07',
            pincode: order.shippingAddress.pincode,
          },
          totals: resellingTotals,
        });

        await resellingInvoice.save({ session });
        invoices.push(resellingInvoice);
      }
    }

    logger.info({ orderNo: order.orderNo, count: invoices.length }, 'Invoices generated for order');
    return invoices;
  }

  /**
   * Safe, idempotent reconciliation for historical zero-total RESELLING invoices.
   * Preserves invoice numbers and order references; records audit trail on update.
   */
  async reconcileZeroResellingInvoices(actor = null) {
    const zeroInvoices = await Invoice.find({
      type: INVOICE_TYPE.RESELLING,
      $or: [{ 'totals.grandTotal': { $lte: 0 } }, { 'totals.grandTotal': null }],
    }).populate('order');

    let reconciledCount = 0;
    const manualReview = [];

    for (const inv of zeroInvoices) {
      const ord = inv.order;
      const targetFinal =
        ord?.pricing?.finalPrice ||
        ord?.reselling?.buyerAmount ||
        ord?.pricing?.grandTotal ||
        0;

      if (!ord || targetFinal <= 0) {
        manualReview.push({ invoiceNumber: inv.number, orderNo: inv.orderNo });
        continue;
      }

      const isIntraState = ord.pricing?.gstTotal?.isIntraState ?? true;
      let calculatedGst = 0;
      for (const item of ord.items || []) {
        const unitPrice = item.resalePrice || item.sellingPrice || 0;
        const lineTotal = unitPrice * (item.qty || 1);
        const gstRate = item.gstPercent ?? 0;
        const lineTaxable = Math.round(lineTotal / (1 + gstRate / 100));
        calculatedGst += lineTotal - lineTaxable;
      }

      const cgst = isIntraState ? Math.floor(calculatedGst / 2) : 0;
      const sgst = isIntraState ? calculatedGst - cgst : 0;
      const igst = isIntraState ? 0 : calculatedGst;

      const beforeGrandTotal = inv.totals?.grandTotal ?? 0;
      inv.totals = {
        ...(inv.totals || {}),
        taxableAmount: targetFinal - calculatedGst,
        cgst,
        sgst,
        igst,
        totalGst: calculatedGst,
        grandTotal: targetFinal,
      };
      await inv.save();
      reconciledCount += 1;

      try {
        const AuditService = require('../audit/audit.service');
        await AuditService.record({
          actor: actor?._id || null,
          action: 'RESELLING_INVOICE_RECONCILED',
          entity: 'Invoice',
          entityId: inv._id,
          before: { grandTotal: beforeGrandTotal },
          after: { grandTotal: targetFinal, number: inv.number, orderNo: inv.orderNo },
        });
      } catch {
        // Non-blocking audit log
      }
    }

    return { reconciledCount, manualReview };
  }
}

module.exports = new InvoiceService();

