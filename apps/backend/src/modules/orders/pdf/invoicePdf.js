const fs = require('fs');
const path = require('path');
const PDFDocument = require('pdfkit');

/**
 * Locate Atelier Logo file safely
 */
function getLogoPath() {
  const possiblePaths = [
    path.resolve(__dirname, '../../../../assets/logo.png'),
    path.resolve(process.cwd(), 'apps/backend/assets/logo.png'),
    path.resolve(process.cwd(), 'apps/crm/public/logo.png'),
    path.resolve(process.cwd(), 'apps/storefront/public/logo.png'),
  ];
  return possiblePaths.find((p) => fs.existsSync(p)) || null;
}

/**
 * Format paise into Indian Rupees string (Rule 7)
 */
function formatPaise(paise) {
  const rs = (Number(paise) || 0) / 100;
  return `INR ${rs.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

/**
 * Convert integer paise into Words (e.g. "Rupees Forty-Five Thousand Only")
 */
function amountInWords(paise) {
  const rupees = Math.floor((Number(paise) || 0) / 100);
  if (rupees === 0) return 'Rupees Zero Only';

  const a = [
    '',
    'One ',
    'Two ',
    'Three ',
    'Four ',
    'Five ',
    'Six ',
    'Seven ',
    'Eight ',
    'Nine ',
    'Ten ',
    'Eleven ',
    'Twelve ',
    'Thirteen ',
    'Fourteen ',
    'Fifteen ',
    'Sixteen ',
    'Seventeen ',
    'Eighteen ',
    'Nineteen ',
  ];
  const b = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

  function numToWords(n) {
    if (n < 20) return a[n];
    if (n < 100) return b[Math.floor(n / 10)] + (n % 10 !== 0 ? ' ' + a[n % 10] : ' ');
    if (n < 1000) return a[Math.floor(n / 100)] + 'Hundred ' + (n % 100 !== 0 ? numToWords(n % 100) : '');
    return '';
  }

  let str = '';
  const crore = Math.floor(rupees / 10000000);
  const lakh = Math.floor((rupees % 10000000) / 100000);
  const thousand = Math.floor((rupees % 100000) / 1000);
  const remainder = rupees % 1000;

  if (crore > 0) str += numToWords(crore) + 'Crore ';
  if (lakh > 0) str += numToWords(lakh) + 'Lakh ';
  if (thousand > 0) str += numToWords(thousand) + 'Thousand ';
  if (remainder > 0) str += numToWords(remainder);

  return `Rupees ${str.trim()} Only`;
}

const GST_STATE_CODES = {
  'jammu and kashmir': '01',
  'himachal pradesh': '02',
  'punjab': '03',
  'chandigarh': '04',
  'uttarakhand': '05',
  'haryana': '06',
  'delhi': '07',
  'rajasthan': '08',
  'uttar pradesh': '09',
  'bihar': '10',
  'sikkim': '11',
  'arunachal pradesh': '12',
  'nagaland': '13',
  'manipur': '14',
  'mizoram': '15',
  'tripura': '16',
  'meghalaya': '17',
  'assam': '18',
  'west bengal': '19',
  'jharkhand': '20',
  'odisha': '21',
  'orissa': '21',
  'chhattisgarh': '22',
  'madhya pradesh': '23',
  'gujarat': '24',
  'daman and diu': '25',
  'dadra and nagar haveli': '26',
  'maharashtra': '27',
  'andhra pradesh': '28',
  'karnataka': '29',
  'goa': '30',
  'lakshadweep': '31',
  'kerala': '32',
  'tamil nadu': '33',
  'puducherry': '34',
  'pondicherry': '34',
  'andaman and nicobar islands': '35',
  'telangana': '36',
  'ladakh': '37',
};

function getGstStateCode(stateName, fallback = '') {
  if (!stateName) return fallback;
  const cleaned = String(stateName).trim().toLowerCase();
  if (/^\d{2}$/.test(cleaned)) return cleaned;
  return GST_STATE_CODES[cleaned] || fallback;
}

/**
 * Safely extract address fields from any schema variant (guest, customer, snapshot)
 */
function extractAddress(addr, fallback = {}) {
  const a = addr || fallback || {};
  const stateStr = a.state || a.province || '—';
  const stateCodeStr = a.stateCode || getGstStateCode(stateStr, '');
  return {
    name: a.name || a.fullName || a.customerName || 'Valued Patron',
    phone: a.phone || a.mobile || a.contactNumber || '—',
    line1: a.line1 || a.addressLine1 || a.address || a.street || '—',
    line2: a.line2 || a.addressLine2 || a.landmark || '',
    city: a.city || '—',
    state: stateStr,
    stateCode: stateCodeStr,
    pincode: a.pincode || a.postalCode || a.zipCode || '—',
  };
}

/**
 * Builds Internal & Official GST Tax Invoice PDF (Younora Official Copy)
 * Features Atelier logo, Gold luxury accents, FIFO batch lineage, and full GST breakdown.
 */
function generateInternalInvoicePdf(order, invoice, storeSettings = {}) {
  return new Promise((resolve, reject) => {
    try {
      const doc = new PDFDocument({ margin: 36, size: 'A4', compress: false });
      const chunks = [];
      doc.on('data', (chunk) => chunks.push(chunk));
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', reject);

      const pageWidth = 523; // 595.28 - 72
      const leftMargin = 36;
      const logoPath = getLogoPath();
      const rightColX = 349;
      const headerY = 36;

      // -----------------------------------------------------------------------
      // 1. Header (Logo + Brand + Meta Box)
      // -----------------------------------------------------------------------
      if (logoPath) {
        try {
          doc.image(logoPath, leftMargin, headerY, { fit: [120, 42] });
        } catch {
          doc.fontSize(16).fillColor('#001244').text('YOUNORA', leftMargin, headerY);
        }
      } else {
        doc.fontSize(18).fillColor('#001244').font('Helvetica-Bold').text('YOUNORA', leftMargin, headerY);
      }

      // Brand details under logo
      doc.fontSize(10).font('Helvetica-Bold').fillColor('#001244').text('YOUNORA LUXURY ATELIER', leftMargin, headerY + 46);
      doc.fontSize(7.5).font('Helvetica').fillColor('#64748B').text('Authentic Indian Haute Couture & Artisanal Silks', leftMargin, headerY + 58);
      doc.fontSize(7.5).fillColor('#475569').text(
        `GSTIN: ${storeSettings.store?.gstin || '07AAAAA0000A1Z5'}  |  State Code: ${storeSettings.store?.stateCode || '19'} (West Bengal)`,
        leftMargin,
        headerY + 68
      );
      doc.fontSize(7.5).fillColor('#475569').text(
        `Email: ${storeSettings.store?.email || 'younoraecom@gmail.com'}  |  Phone: ${storeSettings.store?.phone || '+91 83273 23942'}`,
        leftMargin,
        headerY + 78
      );

      // Top Right - Tax Invoice Title
      doc.fontSize(15).font('Helvetica-Bold').fillColor('#001244').text('TAX INVOICE', rightColX, headerY, { align: 'right', width: 210 });
      doc.fontSize(7.5).font('Helvetica').fillColor('#64748B').text('(Original for Recipient / Official GST Copy)', rightColX, headerY + 18, { align: 'right', width: 210 });

      // Clean Non-Overlapping Metadata Card Box
      const metaBoxY = 66;
      const invoiceNumber = invoice?.number || `INV/${order.orderNo}`;
      const invoiceDateStr = new Date(invoice?.generatedAt || order.createdAt || Date.now()).toLocaleDateString('en-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      });
      const shipAddr = extractAddress(order.shippingAddress, order.billingAddress);
      const billAddr = extractAddress(order.billingAddress, order.shippingAddress);

      const placeOfSupply = shipAddr.stateCode
        ? `${shipAddr.state} (${shipAddr.stateCode})`
        : shipAddr.state || 'Delhi (07)';

      const metaList = [
        { label: 'Invoice No:', val: invoiceNumber, bold: true },
        { label: 'Invoice Date:', val: invoiceDateStr, bold: false },
        { label: 'Order No:', val: order.orderNo, bold: true },
        { label: 'Place of Supply:', val: placeOfSupply, bold: false },
      ];

      if (order.shipping?.courier || order.shipping?.awb) {
        metaList.push({
          label: 'Dispatched Via:',
          val: `${order.shipping.courier || 'Courier'}${order.shipping.awb ? ` (${order.shipping.awb})` : ''}`,
          bold: false,
        });
      }

      const metaBoxPadding = 6;
      const metaBoxRowHeight = 13;
      const metaBoxHeight = metaList.length * metaBoxRowHeight + metaBoxPadding * 2;
      doc.roundedRect(rightColX, metaBoxY, 210, metaBoxHeight, 3).fillAndStroke('#F8FAFC', '#E2E8F0');

      let mY = metaBoxY + metaBoxPadding;
      metaList.forEach((m) => {
        doc.fontSize(7.5).font('Helvetica').fillColor('#64748B').text(m.label, rightColX + 8, mY, { width: 72, align: 'left' });
        doc.fontSize(7.5).font(m.bold ? 'Helvetica-Bold' : 'Helvetica').fillColor('#0F172A').text(m.val, rightColX + 78, mY, { width: 124, align: 'right' });
        mY += metaBoxRowHeight;
      });

      // Gold Accent Divider placed safely below header & metadata box
      const goldDividerY = Math.max(headerY + 92, metaBoxY + metaBoxHeight + 8);
      doc.rect(leftMargin, goldDividerY, pageWidth, 2).fill('#D4AF37');

      // -----------------------------------------------------------------------
      // 2. Billed To & Shipped To Cards (Safe Extraction)
      // -----------------------------------------------------------------------
      const cardWidth = 256;
      const addressCardY = goldDividerY + 8;
      const cardHeight = 72;

      // Billed To Card
      doc.roundedRect(leftMargin, addressCardY, cardWidth, cardHeight, 4).fillAndStroke('#F8FAFC', '#E2E8F0');
      doc.fontSize(7).font('Helvetica-Bold').fillColor('#D4AF37').text('BILLED TO (BUYER DETAILS)', leftMargin + 8, addressCardY + 6);
      doc.fontSize(8.5).font('Helvetica-Bold').fillColor('#0F172A').text(billAddr.name, leftMargin + 8, addressCardY + 17, { width: cardWidth - 16, lineBreak: false });
      doc.fontSize(7.5).font('Helvetica').fillColor('#475569');
      doc.text(billAddr.line1 + (billAddr.line2 ? `, ${billAddr.line2}` : ''), leftMargin + 8, addressCardY + 29, { width: cardWidth - 16, lineBreak: false });
      doc.text(`${billAddr.city}, ${billAddr.state} - ${billAddr.pincode}`, leftMargin + 8, addressCardY + 40, { width: cardWidth - 16 });
      doc.text(`Phone: ${billAddr.phone}`, leftMargin + 8, addressCardY + 52);

      // Shipped To Card
      const shipCardX = leftMargin + cardWidth + 11;
      doc.roundedRect(shipCardX, addressCardY, cardWidth, cardHeight, 4).fillAndStroke('#F8FAFC', '#E2E8F0');
      doc.fontSize(7).font('Helvetica-Bold').fillColor('#D4AF37').text('SHIPPED TO (DELIVERY ADDRESS)', shipCardX + 8, addressCardY + 6);
      doc.fontSize(8.5).font('Helvetica-Bold').fillColor('#0F172A').text(shipAddr.name, shipCardX + 8, addressCardY + 17, { width: cardWidth - 16, lineBreak: false });
      doc.fontSize(7.5).font('Helvetica').fillColor('#475569');
      doc.text(shipAddr.line1 + (shipAddr.line2 ? `, ${shipAddr.line2}` : ''), shipCardX + 8, addressCardY + 29, { width: cardWidth - 16, lineBreak: false });
      doc.text(`${shipAddr.city}, ${shipAddr.state} - ${shipAddr.pincode}`, shipCardX + 8, addressCardY + 40, { width: cardWidth - 16 });
      doc.text(`Phone: ${shipAddr.phone}`, shipCardX + 8, addressCardY + 52);

      // -----------------------------------------------------------------------
      // 3. Line Items Table with FIFO Batches
      // -----------------------------------------------------------------------
      const tableTop = addressCardY + cardHeight + 10;
      doc.rect(leftMargin, tableTop, pageWidth, 20).fill('#001244');

      doc.fillColor('#FFFFFF').fontSize(7.5).font('Helvetica-Bold');
      doc.text('#', leftMargin + 6, tableTop + 6);
      doc.text('DESCRIPTION & SPECIFICATION', leftMargin + 24, tableTop + 6);
      doc.text('HSN', leftMargin + 296, tableTop + 6);
      doc.text('QTY', leftMargin + 334, tableTop + 6, { width: 26, align: 'right' });
      doc.text('RATE (INR)', leftMargin + 364, tableTop + 6, { width: 62, align: 'right' });
      doc.text('GST %', leftMargin + 430, tableTop + 6, { width: 30, align: 'right' });
      doc.text('AMOUNT (INR)', leftMargin + 464, tableTop + 6, { width: 53, align: 'right' });

      let currentY = tableTop + 24;
      const items = Array.isArray(order.items) ? order.items : [];

      items.forEach((item, index) => {
        const itemRate = item.baseSellingPrice || item.sellingPrice || item.unitPrice || 0;
        const lineTotal = item.lineTotal || itemRate * (item.qty || 1);
        const colorName = typeof item.color === 'object' ? item.color?.name || '' : item.color || '';
        const sizeName = item.size || 'FREE_SIZE';

        // Alternate row background
        if (index % 2 === 1) {
          doc.rect(leftMargin, currentY - 3, pageWidth, 26).fill('#F8FAFC');
        }

        doc.fontSize(7.5).font('Helvetica').fillColor('#64748B').text(String(index + 1), leftMargin + 6, currentY);

        // Title and variant specifications
        doc.fontSize(8).font('Helvetica-Bold').fillColor('#0F172A').text(
          item.name || item.title || item.productName || 'Luxury Garment',
          leftMargin + 24,
          currentY,
          { width: 265, lineBreak: false }
        );
        const specDetails = colorName
          ? `Size: ${sizeName}  |  Color: ${colorName}`
          : `Size: ${sizeName}`;
        doc.fontSize(6.5).font('Helvetica').fillColor('#64748B').text(
          specDetails,
          leftMargin + 24,
          currentY + 11,
          { width: 265, lineBreak: false }
        );

        // HSN
        doc.fontSize(7.5).font('Helvetica').fillColor('#475569').text(item.hsnCode || '6204', leftMargin + 296, currentY);

        // Qty
        doc.fontSize(7.5).font('Helvetica-Bold').fillColor('#0F172A').text(String(item.qty || 1), leftMargin + 334, currentY, { width: 26, align: 'right' });

        // Unit Rate (tax-exclusive base rate)
        const ratePaise = Math.round(itemRate / (1 + (item.gstPercent || 12) / 100));
        doc.fontSize(7.5).font('Helvetica').fillColor('#0F172A').text(
          ((ratePaise || itemRate) / 100).toLocaleString('en-IN', { minimumFractionDigits: 2 }),
          leftMargin + 364,
          currentY,
          { width: 62, align: 'right' }
        );

        // GST %
        doc.fontSize(7.5).font('Helvetica').fillColor('#475569').text(`${item.gstPercent || 12}%`, leftMargin + 430, currentY, { width: 30, align: 'right' });

        // Line Total
        doc.fontSize(8).font('Helvetica-Bold').fillColor('#001244').text(
          ((lineTotal || 0) / 100).toLocaleString('en-IN', { minimumFractionDigits: 2 }),
          leftMargin + 464,
          currentY,
          { width: 53, align: 'right' }
        );

        currentY += 26;
      });

      // Bottom border of table
      doc.rect(leftMargin, currentY, pageWidth, 1).fill('#CBD5E1');
      currentY += 14;

      // -----------------------------------------------------------------------
      // 4. Summary & Ledger Breakdown (Right Box) & Words (Left Box)
      // -----------------------------------------------------------------------
      const pricing = order.pricing || {};
      const grandTotalPaise = pricing.grandTotal || pricing.finalPayable || order.totalAmount || 0;
      const taxablePaise = pricing.taxableAmount || Math.round(grandTotalPaise / 1.12);

      const storeStateCode = String(storeSettings.store?.stateCode || '07').trim();
      const buyerStateCode = String(shipAddr.stateCode || '').trim();
      const isIntraState = buyerStateCode && storeStateCode ? buyerStateCode === storeStateCode : (pricing.gstTotal?.isIntraState ?? true);

      const summaryWidth = 220;
      const summaryX = leftMargin + pageWidth - summaryWidth;

      // Left Column: Amount in Words, Bank Details, Declaration
      const leftDetailsX = leftMargin;
      doc.fontSize(7).font('Helvetica-Bold').fillColor('#64748B').text('AMOUNT CHARGEABLE (IN WORDS):', leftDetailsX, currentY);
      doc.fontSize(8).font('Helvetica-Bold').fillColor('#001244').text(amountInWords(grandTotalPaise), leftDetailsX, currentY + 10, { width: 270 });

      doc.fontSize(7).font('Helvetica-Bold').fillColor('#64748B').text('PAYMENT DETAILS & STATUS:', leftDetailsX, currentY + 28);
      const payStatus = order.payment?.status || order.paymentStatus || 'COMPLETED';
      const payMethod = order.payment?.method || order.paymentMethod || 'PREPAID';
      doc.fontSize(7.5).font('Helvetica').fillColor('#334155').text(
        `Method: ${payMethod}  |  Status: ${payStatus}  |  Gateway Ref: ${order.payment?.razorpayPaymentId || order.payment?.gatewayPaymentId || 'N/A'}`,
        leftDetailsX,
        currentY + 38
      );

      doc.fontSize(7).font('Helvetica-Bold').fillColor('#64748B').text('TERMS & CONDITIONS:', leftDetailsX, currentY + 54);
      doc.fontSize(6.5).font('Helvetica').fillColor('#64748B').text(
        '1. Handcrafted luxury garments: Store in protective muslin bags. Dry clean only.\n2. Goods once sold can be returned/exchanged within 7 days in original condition with intact security tag.\n3. All disputes are subject to the exclusive jurisdiction of the Courts of New Delhi.',
        leftDetailsX,
        currentY + 64,
        { width: 270, lineGap: 1.5 }
      );

      // Right Column: Financial Calculations Ledger
      let ledgerY = currentY;
      const printLedgerLine = (label, valPaise, isDeduction = false, isBold = false) => {
        doc.fontSize(8).font(isBold ? 'Helvetica-Bold' : 'Helvetica').fillColor(isBold ? '#001244' : '#475569');
        doc.text(label, summaryX, ledgerY);
        const prefix = isDeduction ? '-' : '';
        doc.text(
          `${prefix}${formatPaise(valPaise)}`,
          summaryX + 100,
          ledgerY,
          { width: summaryWidth - 100, align: 'right' }
        );
        ledgerY += 13;
      };

      printLedgerLine('Taxable Value:', taxablePaise);

      if (isIntraState) {
        const cgstVal = pricing.gstTotal?.cgst ?? Math.round((grandTotalPaise - taxablePaise) / 2);
        const sgstVal = pricing.gstTotal?.sgst ?? Math.round((grandTotalPaise - taxablePaise) / 2);
        printLedgerLine('CGST (Central Tax 6%):', cgstVal);
        printLedgerLine('SGST (State Tax 6%):', sgstVal);
      } else {
        const igstVal = pricing.gstTotal?.igst ?? (grandTotalPaise - taxablePaise);
        printLedgerLine('IGST (Integrated Tax 12%):', igstVal);
      }

      if (pricing.shippingFee) {
        printLedgerLine('Shipping & Handling:', pricing.shippingFee);
      } else {
        doc.fontSize(8).font('Helvetica').fillColor('#475569').text('Shipping & Handling:', summaryX, ledgerY);
        doc.text('FREE (Complimentary)', summaryX + 100, ledgerY, { width: summaryWidth - 100, align: 'right' });
        ledgerY += 13;
      }

      if (pricing.discount || pricing.couponDiscount) {
        printLedgerLine('Festive Privilege Discount:', pricing.discount || pricing.couponDiscount, true);
      }

      // Elegant Luxury Grand Total Box
      ledgerY += 4;
      doc.roundedRect(summaryX, ledgerY, summaryWidth, 26, 3).fillAndStroke('#001244', '#001244');
      doc.fontSize(9).font('Helvetica-Bold').fillColor('#D4AF37').text('GRAND TOTAL:', summaryX + 10, ledgerY + 8);
      doc.fontSize(10).font('Helvetica-Bold').fillColor('#FFFFFF').text(
        formatPaise(grandTotalPaise),
        summaryX + 90,
        ledgerY + 7,
        { width: summaryWidth - 100, align: 'right' }
      );

      if ((order.paidAmount !== undefined && order.paidAmount > 0) || (order.dueAmount !== undefined && order.dueAmount > 0)) {
        ledgerY += 30;
        doc.fontSize(8).font('Helvetica-Bold').fillColor('#166534').text('Amount Paid:', summaryX + 10, ledgerY);
        doc.fontSize(8).font('Helvetica-Bold').fillColor('#166534').text(
          formatPaise(order.paidAmount || 0),
          summaryX + 90,
          ledgerY,
          { width: summaryWidth - 100, align: 'right' }
        );
        ledgerY += 13;
        doc.fontSize(8).font('Helvetica-Bold').fillColor('#991B1B').text('Balance Due:', summaryX + 10, ledgerY);
        doc.fontSize(8).font('Helvetica-Bold').fillColor('#991B1B').text(
          formatPaise(order.dueAmount || 0),
          summaryX + 90,
          ledgerY,
          { width: summaryWidth - 100, align: 'right' }
        );
      }

      // -----------------------------------------------------------------------
      // 5. Sign-off and Legal Disclaimer
      // -----------------------------------------------------------------------
      const footerY = 740;
      doc.rect(leftMargin, footerY, pageWidth, 0.5).fill('#E2E8F0');

      doc.fontSize(7).font('Helvetica').fillColor('#64748B').text(
        'This is an authentic computer generated luxury tax invoice issued under Information Technology Act, 2000. No physical signature is required.',
        leftMargin,
        footerY + 8,
        { width: 330 }
      );

      // Signatory
      const signX = leftMargin + pageWidth - 160;
      doc.fontSize(8).font('Helvetica-Bold').fillColor('#001244').text('For YOUNORA LUXURY ATELIER', signX, footerY + 8, { align: 'right', width: 160 });
      doc.fontSize(7.5).font('Helvetica').fillColor('#64748B').text('Master Couturier / Authorized Signatory', signX, footerY + 38, { align: 'right', width: 160 });

      doc.end();
    } catch (err) {
      reject(err);
    }
  });
}

/**
 * Builds Reselling Invoice PDF (Buyer Copy)
 * Strictly hides supplier batch codes, base prices, and margin details.
 */
function generateResellingInvoicePdf(order, invoice, storeSettings = {}) {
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
      const rightColX = 349;
      const headerY = 36;

      if (logoPath) {
        try {
          doc.image(logoPath, leftMargin, headerY, { fit: [120, 42] });
        } catch {
          doc.fontSize(16).fillColor('#001244').text('YOUNORA', leftMargin, headerY);
        }
      } else {
        doc.fontSize(18).fillColor('#001244').font('Helvetica-Bold').text('YOUNORA', leftMargin, headerY);
      }

      const brandHeader =
        storeSettings.reselling?.senderNameEnabled && order.reselling?.senderName
          ? order.reselling.senderName
          : storeSettings.store?.name || 'YOUNORA DESIGNER ATELIER';

      doc.fontSize(10).font('Helvetica-Bold').fillColor('#001244').text(brandHeader, leftMargin, headerY + 46);
      doc.fontSize(7.5).font('Helvetica').fillColor('#64748B').text('Curated Luxury Indian Fashion & Designer Wear', leftMargin, headerY + 58);

      // Top Right - Retail Invoice Title
      doc.fontSize(15).font('Helvetica-Bold').fillColor('#001244').text('RETAIL INVOICE', rightColX, headerY, { align: 'right', width: 210 });
      doc.fontSize(7.5).font('Helvetica').fillColor('#64748B').text('(Customer Copy)', rightColX, headerY + 18, { align: 'right', width: 210 });

      // Clean Metadata Box
      const metaBoxY = 66;
      const invoiceNumber = invoice?.number || `RINV/${order.orderNo}`;
      const invoiceDateStr = new Date(invoice?.generatedAt || order.createdAt || Date.now()).toLocaleDateString('en-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      });

      const metaList = [
        { label: 'Invoice No:', val: invoiceNumber, bold: true },
        { label: 'Invoice Date:', val: invoiceDateStr, bold: false },
        { label: 'Order No:', val: order.orderNo, bold: true },
        { label: 'Customer Care:', val: storeSettings.store?.email || 'younoraecom@gmail.com', bold: false },
      ];

      if (order.shipping?.courier || order.shipping?.awb) {
        metaList.push({
          label: 'Dispatched Via:',
          val: `${order.shipping.courier || 'Courier'}${order.shipping.awb ? ` (${order.shipping.awb})` : ''}`,
          bold: false,
        });
      }

      const metaBoxPadding = 6;
      const metaBoxRowHeight = 13;
      const metaBoxHeight = metaList.length * metaBoxRowHeight + metaBoxPadding * 2;
      doc.roundedRect(rightColX, metaBoxY, 210, metaBoxHeight, 3).fillAndStroke('#F8FAFC', '#E2E8F0');

      let mY = metaBoxY + metaBoxPadding;
      metaList.forEach((m) => {
        doc.fontSize(7.5).font('Helvetica').fillColor('#64748B').text(m.label, rightColX + 8, mY, { width: 72, align: 'left' });
        doc.fontSize(7.5).font(m.bold ? 'Helvetica-Bold' : 'Helvetica').fillColor('#0F172A').text(m.val, rightColX + 78, mY, { width: 124, align: 'right' });
        mY += metaBoxRowHeight;
      });

      // Gold Accent
      const goldDividerY = Math.max(headerY + 92, metaBoxY + metaBoxHeight + 8);
      doc.rect(leftMargin, goldDividerY, pageWidth, 2).fill('#D4AF37');

      // Delivery Address
      const shipAddr = extractAddress(order.shippingAddress, order.billingAddress);
      const addressCardY = goldDividerY + 8;
      const cardHeight = 56;
      doc.roundedRect(leftMargin, addressCardY, pageWidth, cardHeight, 4).fillAndStroke('#F8FAFC', '#E2E8F0');
      doc.fontSize(7).font('Helvetica-Bold').fillColor('#D4AF37').text('DELIVER TO (CUSTOMER DETAILS)', leftMargin + 8, addressCardY + 6);
      doc.fontSize(8.5).font('Helvetica-Bold').fillColor('#0F172A').text(shipAddr.name, leftMargin + 8, addressCardY + 16);
      doc.fontSize(7.5).font('Helvetica').fillColor('#475569');
      doc.text(`${shipAddr.line1}${shipAddr.line2 ? `, ${shipAddr.line2}` : ''} | ${shipAddr.city}, ${shipAddr.state} - ${shipAddr.pincode} | Phone: ${shipAddr.phone}`, leftMargin + 8, addressCardY + 28);

      // Table Header (Strictly no supplier batch, no base cost)
      const tableTop = addressCardY + cardHeight + 10;
      doc.rect(leftMargin, tableTop, pageWidth, 20).fill('#001244');
      doc.fillColor('#FFFFFF').fontSize(7.5).font('Helvetica-Bold');
      doc.text('#', leftMargin + 6, tableTop + 6);
      doc.text('GARMENT DESCRIPTION', leftMargin + 24, tableTop + 6);
      doc.text('SIZE', leftMargin + 290, tableTop + 6);
      doc.text('QTY', leftMargin + 350, tableTop + 6, { width: 30, align: 'right' });
      doc.text('PRICE (INR)', leftMargin + 395, tableTop + 6, { width: 60, align: 'right' });
      doc.text('TOTAL (INR)', leftMargin + 465, tableTop + 6, { width: 52, align: 'right' });

      let currentY = tableTop + 24;
      const items = Array.isArray(order.items) ? order.items : [];

      items.forEach((item, index) => {
        const itemPrice = item.resalePrice || item.sellingPrice || item.unitPrice || 0;
        const lineTotal = itemPrice * (item.qty || 1);
        const colorName = typeof item.color === 'object' ? item.color?.name || '' : item.color || '';

        if (index % 2 === 1) {
          doc.rect(leftMargin, currentY - 3, pageWidth, 24).fill('#F8FAFC');
        }

        doc.fontSize(7.5).font('Helvetica').fillColor('#64748B').text(String(index + 1), leftMargin + 6, currentY);
        doc.fontSize(8).font('Helvetica-Bold').fillColor('#0F172A').text(
          item.name || item.title || item.productName || 'Garment',
          leftMargin + 24,
          currentY,
          { width: 250, lineBreak: false }
        );
        doc.fontSize(6.5).font('Helvetica').fillColor('#64748B').text(
          `Color: ${colorName || 'Default'}${item.hsnCode ? `  |  HSN: ${item.hsnCode}` : ''}`,
          leftMargin + 24,
          currentY + 10
        );

        doc.fontSize(7.5).font('Helvetica').fillColor('#0F172A').text(item.size || 'FREE_SIZE', leftMargin + 290, currentY);
        doc.fontSize(7.5).font('Helvetica-Bold').fillColor('#0F172A').text(String(item.qty || 1), leftMargin + 350, currentY, { width: 30, align: 'right' });
        doc.fontSize(7.5).font('Helvetica').fillColor('#0F172A').text(
          ((itemPrice || 0) / 100).toLocaleString('en-IN', { minimumFractionDigits: 2 }),
          leftMargin + 395,
          currentY,
          { width: 60, align: 'right' }
        );
        doc.fontSize(8).font('Helvetica-Bold').fillColor('#001244').text(
          ((lineTotal || 0) / 100).toLocaleString('en-IN', { minimumFractionDigits: 2 }),
          leftMargin + 465,
          currentY,
          { width: 52, align: 'right' }
        );

        currentY += 24;
      });

      doc.rect(leftMargin, currentY, pageWidth, 1).fill('#CBD5E1');
      currentY += 16;

      const grandTotalPaise =
        invoice?.totals?.grandTotal ||
        order.pricing?.finalPrice ||
        order.reselling?.buyerAmount ||
        order.pricing?.grandTotal ||
        0;

      // Words & Payable Box
      doc.fontSize(7).font('Helvetica-Bold').fillColor('#64748B').text('TOTAL AMOUNT IN WORDS:', leftMargin, currentY);
      doc.fontSize(8).font('Helvetica-Bold').fillColor('#001244').text(amountInWords(grandTotalPaise), leftMargin, currentY + 10, { width: 280 });

      const summaryWidth = 200;
      const summaryX = leftMargin + pageWidth - summaryWidth;
      let summaryY = currentY;

      if (invoice?.totals && (invoice.totals.totalGst > 0 || invoice.totals.taxableAmount > 0)) {
        doc.fontSize(7.5).font('Helvetica').fillColor('#475569').text('Taxable Value:', summaryX, summaryY);
        doc.fontSize(7.5).font('Helvetica').fillColor('#0F172A').text(formatPaise(invoice.totals.taxableAmount || 0), summaryX + 90, summaryY, { width: summaryWidth - 90, align: 'right' });
        summaryY += 12;
        if ((invoice.totals.cgst || 0) > 0 || (invoice.totals.sgst || 0) > 0) {
          doc.fontSize(7.5).font('Helvetica').fillColor('#475569').text('CGST + SGST (Incl.):', summaryX, summaryY);
          doc.fontSize(7.5).font('Helvetica').fillColor('#0F172A').text(formatPaise((invoice.totals.cgst || 0) + (invoice.totals.sgst || 0)), summaryX + 90, summaryY, { width: summaryWidth - 90, align: 'right' });
          summaryY += 12;
        } else if ((invoice.totals.igst || 0) > 0) {
          doc.fontSize(7.5).font('Helvetica').fillColor('#475569').text('IGST (Incl.):', summaryX, summaryY);
          doc.fontSize(7.5).font('Helvetica').fillColor('#0F172A').text(formatPaise(invoice.totals.igst || 0), summaryX + 90, summaryY, { width: summaryWidth - 90, align: 'right' });
          summaryY += 12;
        }
        summaryY += 4;
      }

      doc.roundedRect(summaryX, summaryY - 4, summaryWidth, 26, 3).fillAndStroke('#001244', '#001244');
      doc.fontSize(9).font('Helvetica-Bold').fillColor('#D4AF37').text('AMOUNT PAYABLE:', summaryX + 8, summaryY + 4);
      doc.fontSize(10).font('Helvetica-Bold').fillColor('#FFFFFF').text(formatPaise(grandTotalPaise), summaryX + 90, summaryY + 3, { width: summaryWidth - 98, align: 'right' });

      if ((order.paidAmount !== undefined && order.paidAmount > 0) || (order.dueAmount !== undefined && order.dueAmount > 0)) {
        let rY = summaryY + 28;
        doc.fontSize(8).font('Helvetica-Bold').fillColor('#166534').text('Amount Paid:', summaryX + 8, rY);
        doc.fontSize(8).font('Helvetica-Bold').fillColor('#166534').text(
          formatPaise(order.paidAmount || 0),
          summaryX + 90,
          rY,
          { width: summaryWidth - 98, align: 'right' }
        );
        rY += 13;
        doc.fontSize(8).font('Helvetica-Bold').fillColor('#991B1B').text('Balance Due:', summaryX + 8, rY);
        doc.fontSize(8).font('Helvetica-Bold').fillColor('#991B1B').text(
          formatPaise(order.dueAmount || 0),
          summaryX + 90,
          rY,
          { width: summaryWidth - 98, align: 'right' }
        );
      }

      // Footer
      const footerY = 740;
      doc.rect(leftMargin, footerY, pageWidth, 0.5).fill('#E2E8F0');
      doc.fontSize(7.5).font('Helvetica').fillColor('#64748B').text(
        'Thank you for your purchase! For return queries or concierge support, please reach out with your order number.',
        leftMargin,
        footerY + 12,
        { align: 'center', width: pageWidth }
      );

      doc.end();
    } catch (err) {
      reject(err);
    }
  });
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
          doc.fontSize(16).fillColor('#001244').text('YOUNORA', leftMargin, headerY);
        }
      } else {
        doc.fontSize(16).fillColor('#001244').text('YOUNORA', leftMargin, headerY);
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
