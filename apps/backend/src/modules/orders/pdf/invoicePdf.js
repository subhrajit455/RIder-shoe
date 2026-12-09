const fs = require('fs');
const path = require('path');
const PDFDocument = require('pdfkit');
const {
  buildInvoiceViewModel,
  formatPaiseINR,
  formatNumberINR,
} = require('@younora/shared-constants');

/**
 * Locate Atelier Logo file safely
 */
function getLogoPath() {
  const possiblePaths = [
    path.resolve(__dirname, '../../../../assets/logo-circle.png'),
    path.resolve(__dirname, '../../../../assets/logo.png'),
    path.resolve(process.cwd(), 'apps/storefront/public/logo-circle.png'),
    path.resolve(process.cwd(), 'apps/crm/public/logo-circle.png'),
    path.resolve(process.cwd(), 'apps/backend/assets/logo.png'),
    path.resolve(process.cwd(), 'apps/crm/public/logo.png'),
    path.resolve(process.cwd(), 'apps/storefront/public/logo.png'),
  ];
  return possiblePaths.find((p) => fs.existsSync(p)) || null;
}

function formatPaise(paise) {
  return formatPaiseINR(paise);
}

/**
 * Safely extract address fields from any schema variant (guest, customer, snapshot)
 */
function extractAddress(addr, fallback = {}) {
  const a = addr || fallback || {};
  const stateStr = a.state || a.province || '—';
  return {
    name: a.name || a.fullName || a.customerName || 'Valued Patron',
    phone: a.phone || a.mobile || a.contactNumber || '—',
    line1: a.line1 || a.addressLine1 || a.address || a.street || '—',
    line2: a.line2 || a.addressLine2 || a.landmark || '',
    city: a.city || '—',
    state: stateStr,
    stateCode: a.stateCode || '',
    pincode: a.pincode || a.postalCode || a.zipCode || '—',
  };
}

/**
 * Builds Internal & Official GST Tax Invoice PDF (Younora Official Copy)
 * Features Atelier logo, Gold luxury accents, FIFO batch lineage, and full GST breakdown.
 */
function drawInvoiceTableHeader(doc, leftMargin, pageWidth, y) {
  doc.rect(leftMargin, y, pageWidth, 22).fill('#000000');
  doc.fillColor('#FFFFFF').fontSize(7.5).font('Helvetica-Bold');
  doc.text('#', leftMargin + 6, y + 7, { width: 16, align: 'center' });
  doc.text('DESCRIPTION & SPECIFICATION', leftMargin + 26, y + 7, { width: 226 });
  doc.text('HSN', leftMargin + 256, y + 7, { width: 40 });
  doc.text('QTY', leftMargin + 298, y + 7, { width: 28, align: 'right' });
  doc.text('RATE (INR)', leftMargin + 332, y + 7, { width: 64, align: 'right' });
  doc.text('GST %', leftMargin + 400, y + 7, { width: 42, align: 'right' });
  doc.text('AMOUNT (INR)', leftMargin + 446, y + 7, { width: 71, align: 'right' });
  return y + 26;
}

/**
 * Unified Monochrome A4 Portrait Invoice PDF Builder
 * Matches YOUNORA — Luxury Indian Haute Couture.pdf across Tax, Internal, and Reselling invoices.
 */
function generateUnifiedInvoicePdf(order, invoice, storeSettings = {}, type = null) {
  return new Promise((resolve, reject) => {
    try {
      const vm = buildInvoiceViewModel({ order, invoice, type, storeSettings });
      if (!vm) {
        throw new Error('Order is required to generate invoice PDF');
      }

      const doc = new PDFDocument({ margin: 36, size: 'A4', compress: false });
      const chunks = [];
      doc.on('data', (chunk) => chunks.push(chunk));
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', reject);

      const pageWidth = 523; // 595.28 - 72
      const leftMargin = 36;
      const rightColX = 349;
      const headerY = 36;
      const logoPath = getLogoPath();

      // -----------------------------------------------------------------------
      // 1. Header (Logo + Store Info + Title + Metadata Box)
      // -----------------------------------------------------------------------
      let brandTextX = leftMargin;
      if (logoPath) {
        try {
          doc.image(logoPath, leftMargin, headerY, { fit: [44, 44] });
          brandTextX = leftMargin + 54;
        } catch {
          brandTextX = leftMargin;
        }
      }

      const leftInfoWidth = 248;
      doc.fontSize(12).font('Helvetica-Bold').fillColor('#000000').text(vm.store.name, brandTextX, headerY, { width: leftInfoWidth });
      doc.fontSize(7.5).font('Helvetica').fillColor('#475569').text(vm.store.tagline, brandTextX, headerY + 15, { width: leftInfoWidth });
      doc.fontSize(7.5).font('Helvetica').fillColor('#1E293B').text(
        `GSTIN: ${vm.store.gstin}  |  State Code: ${vm.store.stateCode} (${vm.store.stateName})`,
        brandTextX,
        headerY + 27,
        { width: leftInfoWidth }
      );
      const addrLine = `Address: ${vm.store.address}  |  Email: ${vm.store.email}`;
      doc.fontSize(7).font('Helvetica').fillColor('#334155').text(addrLine, brandTextX, headerY + 39, {
        width: leftInfoWidth,
        lineGap: 1.5,
      });
      const leftBottomY = doc.y;

      // Top Right: Title + Subtitle + Bordered Metadata Box
      doc.fontSize(16).font('Helvetica-Bold').fillColor('#000000').text(vm.title, rightColX, headerY, { align: 'right', width: 210 });
      doc.fontSize(7.5).font('Helvetica').fillColor('#475569').text(vm.subtitle, rightColX, headerY + 19, { align: 'right', width: 210 });

      const metaList = [
        { label: 'Invoice No:', val: vm.meta.invoiceNumber, bold: true },
        { label: 'Invoice Date:', val: vm.meta.invoiceDate, bold: false },
        { label: 'Order No:', val: vm.meta.orderNo, bold: true },
        { label: 'Place of Supply:', val: vm.meta.placeOfSupply, bold: false },
      ];
      if (vm.meta.dispatchedVia) {
        metaList.push({ label: 'Dispatched Via:', val: vm.meta.dispatchedVia, bold: false });
      }

      const metaBoxY = headerY + 34;
      const metaPadding = 6;
      const metaRowHeight = 13;
      const metaBoxHeight = metaList.length * metaRowHeight + metaPadding * 2;
      doc.lineWidth(0.75).rect(rightColX, metaBoxY, 210, metaBoxHeight).fillAndStroke('#FFFFFF', '#000000');

      let mY = metaBoxY + metaPadding;
      metaList.forEach((m) => {
        doc.fontSize(7.5).font('Helvetica').fillColor('#475569').text(m.label, rightColX + 8, mY, { width: 76, align: 'left' });
        doc.fontSize(7.5).font(m.bold ? 'Helvetica-Bold' : 'Helvetica').fillColor('#000000').text(m.val, rightColX + 82, mY, { width: 120, align: 'right' });
        mY += metaRowHeight;
      });

      const dividerY = Math.max(leftBottomY + 10, metaBoxY + metaBoxHeight + 10);
      doc.rect(leftMargin, dividerY, pageWidth, 1).fill('#000000');

      // -----------------------------------------------------------------------
      // 2. Two-Column Address Cards (Billed To & Shipped To)
      // -----------------------------------------------------------------------
      const cardWidth = 255;
      const cardGap = 13;
      const addressCardY = dividerY + 12;
      const cardHeight = 76;

      const drawAddressCard = (x, heading, addr) => {
        doc.lineWidth(0.75).rect(x, addressCardY, cardWidth, cardHeight).fillAndStroke('#FFFFFF', '#000000');
        doc.fontSize(7).font('Helvetica-Bold').fillColor('#000000').text(heading, x + 10, addressCardY + 8);
        doc.fontSize(9).font('Helvetica-Bold').fillColor('#000000').text(addr.name, x + 10, addressCardY + 20, { width: cardWidth - 20, lineBreak: false });
        doc.fontSize(7.5).font('Helvetica').fillColor('#334155');
        doc.text(addr.line1 + (addr.line2 ? `, ${addr.line2}` : ''), x + 10, addressCardY + 33, { width: cardWidth - 20, lineBreak: false });
        doc.text(`${addr.city}, ${addr.state} - ${addr.pincode}`, x + 10, addressCardY + 45, { width: cardWidth - 20, lineBreak: false });
        doc.text(`Phone: ${addr.phone}`, x + 10, addressCardY + 58, { width: cardWidth - 20 });
      };

      drawAddressCard(leftMargin, 'BILLED TO (BUYER DETAILS)', vm.billedTo);
      drawAddressCard(leftMargin + cardWidth + cardGap, 'SHIPPED TO (DELIVERY ADDRESS)', vm.shippedTo);

      // -----------------------------------------------------------------------
      // 3. Product Table with Multi-Page Pagination & Repeatable Header
      // -----------------------------------------------------------------------
      let currentY = drawInvoiceTableHeader(doc, leftMargin, pageWidth, addressCardY + cardHeight + 14);
      const rowHeight = 28;
      const pageBottomLimit = doc.page.height - 60;

      vm.items.forEach((item) => {
        if (currentY + rowHeight > pageBottomLimit) {
          doc.addPage();
          currentY = drawInvoiceTableHeader(doc, leftMargin, pageWidth, 36);
        }

        doc.fontSize(7.5).font('Helvetica').fillColor('#475569').text(String(item.index), leftMargin + 6, currentY + 2, { width: 16, align: 'center' });
        doc.fontSize(8).font('Helvetica-Bold').fillColor('#000000').text(item.name, leftMargin + 26, currentY, { width: 226, lineBreak: false });
        const specText = item.color ? `Size: ${item.size}  |  Color: ${item.color}` : `Size: ${item.size}`;
        doc.fontSize(6.5).font('Helvetica').fillColor('#475569').text(specText, leftMargin + 26, currentY + 11, { width: 226, lineBreak: false });

        doc.fontSize(7.5).font('Helvetica').fillColor('#334155').text(item.hsnCode, leftMargin + 256, currentY + 2, { width: 40 });
        doc.fontSize(7.5).font('Helvetica-Bold').fillColor('#000000').text(String(item.qty), leftMargin + 298, currentY + 2, { width: 28, align: 'right' });
        doc.fontSize(7.5).font('Helvetica').fillColor('#1E293B').text(formatNumberINR(item.ratePaise), leftMargin + 332, currentY + 2, { width: 64, align: 'right' });
        doc.fontSize(7.5).font('Helvetica').fillColor('#334155').text(`${item.gstPercent}%`, leftMargin + 400, currentY + 2, { width: 42, align: 'right' });
        doc.fontSize(8).font('Helvetica-Bold').fillColor('#000000').text(formatNumberINR(item.amountPaise), leftMargin + 446, currentY + 2, { width: 71, align: 'right' });

        doc.rect(leftMargin, currentY + rowHeight - 4, pageWidth, 0.5).fill('#CBD5E1');
        currentY += rowHeight;
      });

      // Ensure Summary + Footer block fits cleanly without clipping/overlapping
      if (currentY + 230 > doc.page.height - 36) {
        doc.addPage();
        currentY = 36;
      } else {
        currentY += 12;
      }

      // -----------------------------------------------------------------------
      // 4. Summary Section (Left: Words, Payment, Terms | Right: Tax & Totals)
      // -----------------------------------------------------------------------
      const leftDetailsWidth = 268;
      doc.fontSize(7).font('Helvetica-Bold').fillColor('#000000').text('AMOUNT CHARGEABLE (IN WORDS):', leftMargin, currentY);
      doc.fontSize(8.5).font('Helvetica-Bold').fillColor('#000000').text(vm.totals.amountInWords, leftMargin, currentY + 11, { width: leftDetailsWidth });

      const paymentBlockY = currentY + 32;
      doc.fontSize(7).font('Helvetica-Bold').fillColor('#000000').text('PAYMENT DETAILS & STATUS:', leftMargin, paymentBlockY);
      const paymentParts = [
        `Method: ${vm.payment.methodLabel || vm.payment.method}`,
        `Status: ${vm.payment.status}`,
      ];
      if (vm.payment.gatewayRef) {
        paymentParts.push(`Gateway Ref: ${vm.payment.gatewayRef}`);
      }
      doc.fontSize(7.5).font('Helvetica').fillColor('#334155').text(
        paymentParts.join('  |  '),
        leftMargin,
        paymentBlockY + 11,
        { width: leftDetailsWidth }
      );

      const termsBlockY = paymentBlockY + 30;
      doc.fontSize(7).font('Helvetica-Bold').fillColor('#000000').text('TERMS & CONDITIONS:', leftMargin, termsBlockY);
      doc.fontSize(6.5).font('Helvetica').fillColor('#475569').text(
        '1. Handcrafted luxury garments: Store in protective muslin bags. Dry clean only.\n2. Goods once sold can be returned/exchanged within 7 days in original condition with intact security tag.\n3. All disputes are subject to the exclusive jurisdiction of the Courts of New Delhi.',
        leftMargin,
        termsBlockY + 11,
        { width: leftDetailsWidth, lineGap: 2 }
      );

      // Right Column: Financial Breakdown
      const summaryWidth = 228;
      const summaryX = leftMargin + pageWidth - summaryWidth;
      let ledgerY = currentY;

      const drawLedgerRow = (label, valueText, isBold = false) => {
        doc.fontSize(8).font(isBold ? 'Helvetica-Bold' : 'Helvetica').fillColor(isBold ? '#000000' : '#334155');
        doc.text(label, summaryX, ledgerY, { width: 128 });
        doc.text(valueText, summaryX + 124, ledgerY, { width: summaryWidth - 124, align: 'right' });
        ledgerY += 14;
      };

      drawLedgerRow('Taxable Value:', formatPaiseINR(vm.totals.taxablePaise));
      if (vm.totals.isIntraState) {
        const halfPctLabel = vm.totals.effectiveGstPct !== null ? ` ${vm.totals.effectiveGstPct / 2}%` : '';
        drawLedgerRow(`CGST (Central Tax${halfPctLabel}):`, formatPaiseINR(vm.totals.cgstPaise));
        drawLedgerRow(`SGST (State Tax${halfPctLabel}):`, formatPaiseINR(vm.totals.sgstPaise));
      } else {
        const fullPctLabel = vm.totals.effectiveGstPct !== null ? ` ${vm.totals.effectiveGstPct}%` : '';
        drawLedgerRow(`IGST (Integrated Tax${fullPctLabel}):`, formatPaiseINR(vm.totals.igstPaise));
      }

      drawLedgerRow(
        'Shipping & Handling:',
        vm.totals.shippingFeePaise > 0 ? formatPaiseINR(vm.totals.shippingFeePaise) : 'FREE (Complimentary)'
      );

      if (vm.totals.discountPaise > 0) {
        drawLedgerRow('Privilege Discount:', `-${formatPaiseINR(vm.totals.discountPaise)}`);
      }

      // Prominent Solid Black Grand Total Bar
      ledgerY += 4;
      doc.rect(summaryX, ledgerY, summaryWidth, 26).fill('#000000');
      doc.fontSize(9).font('Helvetica-Bold').fillColor('#FFFFFF').text('GRAND TOTAL:', summaryX + 10, ledgerY + 8, { width: 100 });
      doc.fontSize(10).font('Helvetica-Bold').fillColor('#FFFFFF').text(formatPaiseINR(vm.totals.grandTotalPaise), summaryX + 100, ledgerY + 7, { width: summaryWidth - 110, align: 'right' });

      ledgerY += 32;
      drawLedgerRow('Amount Paid:', formatPaiseINR(vm.payment.paidPaise), true);
      drawLedgerRow('Balance Due:', formatPaiseINR(vm.payment.duePaise), true);

      // -----------------------------------------------------------------------
      // 5. Footer: Legal Disclaimer & Signatory
      // -----------------------------------------------------------------------
      const footerY = Math.max(doc.y + 24, ledgerY + 24, 736);
      doc.rect(leftMargin, footerY, pageWidth, 0.5).fill('#CBD5E1');

      doc.fontSize(7).font('Helvetica').fillColor('#475569').text(
        'This is an authentic computer generated luxury tax invoice issued under Information Technology Act, 2000. No physical signature is required.',
        leftMargin,
        footerY + 10,
        { width: 330 }
      );

      const signX = leftMargin + pageWidth - 170;
      doc.fontSize(8).font('Helvetica-Bold').fillColor('#000000').text(`For ${vm.store.name}`, signX, footerY + 10, { align: 'right', width: 170 });
      doc.fontSize(7.5).font('Helvetica').fillColor('#475569').text('Master Couturier / Authorized Signatory', signX, footerY + 38, { align: 'right', width: 170 });

      doc.end();
    } catch (err) {
      reject(err);
    }
  });
}

function generateInternalInvoicePdf(order, invoice, storeSettings = {}) {
  const type = order?.reselling?.isResellerOrder ? 'INTERNAL' : 'TAX';
  return generateUnifiedInvoicePdf(order, invoice, storeSettings, type);
}

function generateResellingInvoicePdf(order, invoice, storeSettings = {}) {
  return generateUnifiedInvoicePdf(order, invoice, storeSettings, 'RESELLING');
}

/**
 * Builds Packing Slip PDF for Warehouse Dispatch
 */
function generatePackingSlipPdf(order, _storeSettings = {}) {
  return new Promise((resolve, reject) => {
    try {
      const doc = new PDFDocument({ margin: 36, size: 'A4', compress: false });
      const chunks = [];
      doc.on('data', (chunk) => chunks.push(chunk));
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', reject);

      const pageWidth = 523;
      const leftMargin = 36;
      const logoPath = getLogoPath();
      const headerY = 36;

      if (logoPath) {
        try {
          doc.image(logoPath, leftMargin, headerY, { fit: [110, 38] });
        } catch {
          doc.fontSize(14).fillColor('#001244').text('RIDER SHOE AND FASHION', leftMargin, headerY);
        }
      } else {
        doc.fontSize(14).fillColor('#001244').text('RIDER SHOE AND FASHION', leftMargin, headerY);
      }

      doc.fontSize(14).font('Helvetica-Bold').fillColor('#001244').text('FULFILLMENT PACKING SLIP', 220, headerY, { align: 'right', width: 339 });
      doc.fontSize(8).font('Helvetica').fillColor('#64748B').text(`Order No: ${order.orderNo}  |  Date: ${new Date(order.createdAt || Date.now()).toLocaleDateString('en-IN')}`, 220, headerY + 18, { align: 'right', width: 339 });

      const dividerY = 88;
      doc.rect(leftMargin, dividerY, pageWidth, 2).fill('#D4AF37');

      // Dispatch & Customer Cards
      const shipAddr = extractAddress(order.shippingAddress, order.billingAddress);
      const cardY = 98;
      const cardW = 256;

      doc.roundedRect(leftMargin, cardY, cardW, 64, 4).fillAndStroke('#F8FAFC', '#E2E8F0');
      doc.fontSize(7).font('Helvetica-Bold').fillColor('#D4AF37').text('DELIVERY COORDINATES', leftMargin + 8, cardY + 6);
      doc.fontSize(8.5).font('Helvetica-Bold').fillColor('#0F172A').text(shipAddr.name, leftMargin + 8, cardY + 16);
      doc.fontSize(7.5).font('Helvetica').fillColor('#475569');
      doc.text(`${shipAddr.line1}${shipAddr.line2 ? `, ${shipAddr.line2}` : ''}`, leftMargin + 8, cardY + 27, { width: cardW - 16, lineBreak: false });
      doc.text(`${shipAddr.city}, ${shipAddr.state} - ${shipAddr.pincode}`, leftMargin + 8, cardY + 38);
      doc.text(`Contact: ${shipAddr.phone}`, leftMargin + 8, cardY + 49);

      const rightCardX = leftMargin + cardW + 11;
      doc.roundedRect(rightCardX, cardY, cardW, 64, 4).fillAndStroke('#F8FAFC', '#E2E8F0');
      doc.fontSize(7).font('Helvetica-Bold').fillColor('#D4AF37').text('DISPATCH & PAYMENT INSTRUCTIONS', rightCardX + 8, cardY + 6);
      const isCod = (order.payment?.method || order.paymentMethod) === 'COD';
      doc.fontSize(8.5).font('Helvetica-Bold').fillColor(isCod ? '#B3261E' : '#047857').text(
        isCod ? 'CASH ON DELIVERY (COLLECT PAYMENT)' : 'PREPAID ORDER (DO NOT COLLECT CASH)',
        rightCardX + 8,
        cardY + 18
      );
      doc.fontSize(7.5).font('Helvetica').fillColor('#475569');
      if (isCod) {
        const codAmt = order.dueAmount ?? (order.pricing?.codCollectAmount || order.pricing?.grandTotal || order.totalAmount || 0);
        doc.text(`COD TO COLLECT: ${formatPaise(codAmt)}`, rightCardX + 8, cardY + 32);
      } else {
        doc.text('Payment verified via Razorpay Secured Checkout.', rightCardX + 8, cardY + 32);
      }
      const logisticsText = order.shipping?.courier
        ? `${order.shipping.courier}${order.shipping.awb ? ` (AWB: ${order.shipping.awb})` : ''}`
        : order.shipment?.carrier || order.shipment?.courierName || 'Expedited Logistics';
      doc.text(`Logistics Partner: ${logisticsText}`, rightCardX + 8, cardY + 44);

      // Picking List Table
      const tableTop = 176;
      doc.rect(leftMargin, tableTop, pageWidth, 20).fill('#001244');
      doc.fillColor('#FFFFFF').fontSize(7.5).font('Helvetica-Bold');
      doc.text('SKU CODE', leftMargin + 6, tableTop + 6);
      doc.text('GARMENT ITEM', leftMargin + 110, tableTop + 6);
      doc.text('COLOR / SIZE', leftMargin + 270, tableTop + 6);
      doc.text('FIFO BATCH #', leftMargin + 370, tableTop + 6);
      doc.text('QTY', leftMargin + 480, tableTop + 6, { width: 35, align: 'right' });

      let currentY = tableTop + 24;
      const items = Array.isArray(order.items) ? order.items : [];

      items.forEach((item, index) => {
        if (index % 2 === 1) {
          doc.rect(leftMargin, currentY - 3, pageWidth, 22).fill('#F8FAFC');
        }

        const colorName = typeof item.color === 'object' ? item.color?.name || '' : item.color || '';
        const sizeName = item.size || 'FREE_SIZE';
        const batchNumber = item.batchNo || item.batch?.batchNo || 'AUTO_FIFO';

        doc.fontSize(7.5).font('Helvetica-Bold').fillColor('#001244').text(item.sku || '—', leftMargin + 6, currentY, { width: 100, lineBreak: false });
        doc.fontSize(8).font('Helvetica-Bold').fillColor('#0F172A').text(item.name || item.title || item.productName || 'Garment', leftMargin + 110, currentY, { width: 155, lineBreak: false });
        doc.fontSize(7.5).font('Helvetica').fillColor('#475569').text(`${colorName} / ${sizeName}`, leftMargin + 270, currentY);
        doc.fontSize(7.5).font('Helvetica-Bold').fillColor('#001244').text(batchNumber, leftMargin + 370, currentY, { width: 105, lineBreak: false });
        doc.fontSize(8).font('Helvetica-Bold').fillColor('#0F172A').text(String(item.qty || 1), leftMargin + 480, currentY, { width: 35, align: 'right' });

        currentY += 22;
      });

      doc.rect(leftMargin, currentY, pageWidth, 1).fill('#CBD5E1');
      currentY += 28;

      // Warehouse Sign-off Checkboxes
      doc.fontSize(8).font('Helvetica-Bold').fillColor('#001244').text('FULFILLMENT QUALITY & HANDOVER AUDIT:', leftMargin, currentY);
      currentY += 14;

      doc.fontSize(7.5).font('Helvetica').fillColor('#475569');
      doc.text('[   ] Garment inspection & embroidery verification completed', leftMargin, currentY);
      doc.text('[   ] Security tag attached & intact', leftMargin, currentY + 12);
      doc.text('[   ] Handcrafted luxury packaging & brand hanger enclosed', leftMargin, currentY + 24);

      currentY += 46;
      doc.fontSize(8).font('Helvetica').fillColor('#001244').text(
        'Quality Inspected By: __________________________     Packed By: __________________________',
        leftMargin,
        currentY
      );

      doc.end();
    } catch (err) {
      reject(err);
    }
  });
}

module.exports = {
  formatPaise,
  generateInternalInvoicePdf,
  generateResellingInvoicePdf,
  generatePackingSlipPdf,
};
