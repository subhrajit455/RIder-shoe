/**
 * Shared Invoice View-Model Builder (CommonJS)
 * Single source of truth for Tax, Internal, and Reselling invoices across PDFKit & React Print.
 */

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

const STATE_NAMES_BY_CODE = {
  '01': 'Jammu and Kashmir',
  '02': 'Himachal Pradesh',
  '03': 'Punjab',
  '04': 'Chandigarh',
  '05': 'Uttarakhand',
  '06': 'Haryana',
  '07': 'Delhi',
  '08': 'Rajasthan',
  '09': 'Uttar Pradesh',
  '10': 'Bihar',
  '11': 'Sikkim',
  '12': 'Arunachal Pradesh',
  '13': 'Nagaland',
  '14': 'Manipur',
  '15': 'Mizoram',
  '16': 'Tripura',
  '17': 'Meghalaya',
  '18': 'Assam',
  '19': 'West Bengal',
  '20': 'Jharkhand',
  '21': 'Odisha',
  '22': 'Chhattisgarh',
  '23': 'Madhya Pradesh',
  '24': 'Gujarat',
  '25': 'Daman and Diu',
  '26': 'Dadra and Nagar Haveli',
  '27': 'Maharashtra',
  '28': 'Andhra Pradesh',
  '29': 'Karnataka',
  '30': 'Goa',
  '31': 'Lakshadweep',
  '32': 'Kerala',
  '33': 'Tamil Nadu',
  '34': 'Puducherry',
  '35': 'Andaman and Nicobar Islands',
  '36': 'Telangana',
  '37': 'Ladakh',
};

function getGstStateCode(stateName, fallback = '') {
  if (!stateName) return fallback;
  const cleaned = String(stateName).trim().toLowerCase();
  if (/^\d{2}$/.test(cleaned)) return cleaned;
  return GST_STATE_CODES[cleaned] || fallback;
}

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

function formatPaiseINR(paise) {
  const rs = (Number(paise) || 0) / 100;
  return `INR ${rs.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function formatNumberINR(paise) {
  const rs = (Number(paise) || 0) / 100;
  return rs.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function amountInWords(paise) {
  const rupees = Math.floor((Number(paise) || 0) / 100);
  if (rupees === 0) return 'Rupees Zero Only';

  const a = [
    '', 'One ', 'Two ', 'Three ', 'Four ', 'Five ', 'Six ', 'Seven ', 'Eight ', 'Nine ', 'Ten ',
    'Eleven ', 'Twelve ', 'Thirteen ', 'Fourteen ', 'Fifteen ', 'Sixteen ', 'Seventeen ', 'Eighteen ', 'Nineteen ',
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

const DEFAULT_STORE = {
  name: 'RIDER SHOE AND FASHION',
  tagline: 'Footwear, Watches & Everyday Accessories',
  gstin: '07AAAAA0000A1Z5',
  stateCode: '19',
  address:
    'JL No - 41, Dag No - 2775, Chakla, P.O - Chakla, P.S - Deganga, Subarnapur, North 24 Parganas, West Bengal - 743424',
  email: 'support@ridershoeandfashion.com',
  phone: '+91 83273 23942',
};

function buildInvoiceViewModel({
  order,
  invoice = null,
  type = null,
  storeSettings = {},
  isReseller = false,
} = {}) {
  if (!order) return null;

  const isResellerOrder = Boolean(isReseller || order.reselling?.isResellerOrder || type === 'RESELLING');
  const reqType = String(type || (isResellerOrder ? 'RESELLING' : 'TAX')).toUpperCase();
  const isResellingCopy = reqType === 'RESELLING' || (isResellerOrder && reqType !== 'INTERNAL');

  const invoiceDoc =
    invoice ||
    (Array.isArray(order.invoices)
      ? order.invoices.find((inv) =>
          isResellingCopy ? inv.type === 'RESELLING' : inv.type === 'INTERNAL'
        ) || order.invoices[0]
      : null);

  const store = storeSettings.store || {};
  const useSenderBrand =
    isResellingCopy &&
    Boolean(storeSettings.reselling?.senderNameEnabled) &&
    Boolean(order.reselling?.senderName);

  const issuerName = useSenderBrand
    ? order.reselling.senderName
    : store.name || DEFAULT_STORE.name;
  const tagline = useSenderBrand
    ? 'Curated Luxury Indian Fashion & Designer Wear'
    : store.tagline || DEFAULT_STORE.tagline;
  const storeStateCode = String(store.stateCode || DEFAULT_STORE.stateCode).trim();
  const storeStateName = store.stateName || STATE_NAMES_BY_CODE[storeStateCode] || 'West Bengal';

  let title = 'TAX INVOICE';
  let subtitle = '(Original for Recipient / Official GST Copy)';
  if (isResellingCopy) {
    title = 'RETAIL INVOICE';
    subtitle = '(Customer Copy)';
  } else if (isResellerOrder && reqType === 'INTERNAL') {
    title = 'INTERNAL INVOICE';
    subtitle = '(Wholesale Accounting Copy)';
  }

  const invoiceNumber =
    invoiceDoc?.number || `${isResellingCopy ? 'RINV' : 'INV'}/${order.orderNo}`;
  const invoiceDate = new Date(
    invoiceDoc?.generatedAt || order.createdAt || Date.now()
  ).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });

  const shipAddr = extractAddress(order.shippingAddress, order.billingAddress);
  const billAddr = isResellingCopy
    ? shipAddr
    : extractAddress(order.billingAddress, order.shippingAddress);

  const placeOfSupply = shipAddr.stateCode
    ? `${shipAddr.state} (${shipAddr.stateCode})`
    : shipAddr.state || 'Delhi (07)';

  const dispatchedVia =
    order.shipping?.courier || order.shipping?.awb
      ? `${order.shipping.courier || 'Courier'}${order.shipping.awb ? ` (${order.shipping.awb})` : ''}`
      : null;

  const pricing = order.pricing || {};
  const invTotals = invoiceDoc?.totals || null;
  const isTaxInclusive =
    storeSettings.tax?.pricesInclusiveOfTax ?? pricing.pricesInclusiveOfTax ?? true;

  const buyerStateCode = String(shipAddr.stateCode || '').trim();
  const isIntraState =
    buyerStateCode && storeStateCode
      ? buyerStateCode === storeStateCode
      : pricing.gstTotal?.isIntraState ?? true;

  const rawItems = Array.isArray(order.items) ? order.items : [];
  const items = rawItems.map((item, index) => {
    const qty = item.qty || 1;
    const unitSelling = isResellingCopy
      ? item.resalePrice || item.sellingPrice || item.unitPrice || 0
      : item.baseSellingPrice || item.sellingPrice || item.unitPrice || 0;
    const lineTotal = isResellingCopy
      ? unitSelling * qty
      : item.lineTotal || unitSelling * qty;
    const gstPercent = item.gstPercent ?? 12;
    const ratePaise = isTaxInclusive
      ? Math.round(unitSelling / (1 + gstPercent / 100))
      : unitSelling;
    const colorName =
      typeof item.color === 'object' ? item.color?.name || '' : item.color || '';

    return {
      index: index + 1,
      name: item.name || item.title || item.productName || 'Luxury Handcrafted Garment',
      size: item.size || 'FREE_SIZE',
      color: colorName,
      hsnCode: item.hsnCode || '6204',
      qty,
      ratePaise,
      gstPercent,
      amountPaise: lineTotal,
    };
  });

  let grandTotalPaise = 0;
  let taxablePaise = 0;
  let cgstPaise = 0;
  let sgstPaise = 0;
  let igstPaise = 0;
  let shippingFeePaise = 0;
  let discountPaise = 0;

  if (isResellingCopy) {
    grandTotalPaise =
      invTotals?.grandTotal && invTotals.grandTotal > 0
        ? invTotals.grandTotal
        : pricing.finalPrice ||
          order.reselling?.buyerAmount ||
          order.reselling?.customerFinalPrice ||
          pricing.grandTotal ||
          0;
    shippingFeePaise = invTotals?.shippingFee ?? 0;
    discountPaise = invTotals?.discount ?? 0;

    if (invTotals && invTotals.grandTotal > 0 && invTotals.taxableAmount !== undefined) {
      taxablePaise = invTotals.taxableAmount;
      cgstPaise = invTotals.cgst || 0;
      sgstPaise = invTotals.sgst || 0;
      igstPaise = invTotals.igst || 0;
    } else {
      let calcGst = 0;
      items.forEach((it) => {
        const lineTaxable = isTaxInclusive
          ? Math.round(it.amountPaise / (1 + it.gstPercent / 100))
          : it.amountPaise;
        calcGst += isTaxInclusive
          ? it.amountPaise - lineTaxable
          : Math.round((it.amountPaise * it.gstPercent) / 100);
      });
      taxablePaise = isTaxInclusive
        ? Math.max(0, grandTotalPaise - calcGst - shippingFeePaise + discountPaise)
        : Math.max(0, grandTotalPaise - calcGst - shippingFeePaise + discountPaise);
      if (isIntraState) {
        cgstPaise = Math.floor(calcGst / 2);
        sgstPaise = calcGst - cgstPaise;
      } else {
        igstPaise = calcGst;
      }
    }
  } else {
    grandTotalPaise =
      invTotals?.grandTotal && invTotals.grandTotal > 0
        ? invTotals.grandTotal
        : pricing.grandTotal ||
          pricing.finalPayable ||
          pricing.orderTotal ||
          order.totalAmount ||
          0;
    shippingFeePaise = invTotals?.shippingFee ?? pricing.shippingFee ?? 0;
    discountPaise = invTotals?.discount ?? pricing.discount ?? pricing.couponDiscount ?? 0;
    taxablePaise =
      invTotals?.taxableAmount ??
      pricing.taxableAmount ??
      Math.round(grandTotalPaise / 1.12);
    const totalGst =
      invTotals?.totalGst ??
      pricing.gstTotal?.total ??
      Math.max(0, grandTotalPaise - taxablePaise - shippingFeePaise + discountPaise);

    if (isIntraState) {
      cgstPaise = invTotals?.cgst ?? pricing.gstTotal?.cgst ?? Math.floor(totalGst / 2);
      sgstPaise = invTotals?.sgst ?? pricing.gstTotal?.sgst ?? (totalGst - cgstPaise);
    } else {
      igstPaise = invTotals?.igst ?? pricing.gstTotal?.igst ?? totalGst;
    }
  }

  const payment = order.payment || {};
  const isOrderPaid =
    payment.status === 'PAID' ||
    payment.status === 'COD_COLLECTED' ||
    ['DELIVERED', 'COMPLETED'].includes(order.status) ||
    ['DELIVERED', 'COMPLETED'].includes(order.orderStatus);

  let paidPaise = 0;
  if (isOrderPaid) {
    paidPaise = isResellingCopy
      ? grandTotalPaise
      : order.paidAmount && order.paidAmount > 0
      ? order.paidAmount
      : grandTotalPaise;
  } else if (order.paidAmount && order.paidAmount > 0) {
    paidPaise = Math.min(order.paidAmount, grandTotalPaise);
  }
  const duePaise = Math.max(0, grandTotalPaise - paidPaise);

  const payMethod = payment.method || order.paymentMethod || 'ONLINE';
  const payStatus = payment.status || order.paymentStatus || (isOrderPaid ? 'PAID' : 'PENDING');
  const rawGatewayRef =
    payment.razorpayPaymentId ||
    payment.gatewayPaymentId ||
    payment.reference ||
    order.paymentReference ||
    null;
  const gatewayRef =
    rawGatewayRef && String(rawGatewayRef).trim() ? String(rawGatewayRef).trim() : null;

  let methodLabel = payMethod;
  if (payMethod === 'COD') {
    methodLabel = gatewayRef ? 'Cash on Delivery (COD + Advance)' : 'Cash on Delivery (COD)';
  } else if (payment.mode) {
    methodLabel = `${payMethod} (${payment.mode})`;
  } else if (gatewayRef && String(gatewayRef).startsWith('pay_')) {
    methodLabel = `${payMethod} (Razorpay)`;
  }

  const effectiveGstPct =
    items.length > 0 && items.every((it) => it.gstPercent === items[0].gstPercent)
      ? items[0].gstPercent
      : null;

  return {
    type: isResellingCopy ? 'RESELLING' : isResellerOrder && reqType === 'INTERNAL' ? 'INTERNAL' : 'TAX',
    isResellingCopy,
    title,
    subtitle,
    store: {
      name: issuerName,
      tagline,
      gstin: store.gstin || DEFAULT_STORE.gstin,
      stateCode: storeStateCode,
      stateName: storeStateName,
      address: store.address || DEFAULT_STORE.address,
      email: store.email || DEFAULT_STORE.email,
      phone: store.phone || DEFAULT_STORE.phone,
    },
    meta: {
      invoiceNumber,
      invoiceDate,
      orderNo: order.orderNo,
      placeOfSupply,
      dispatchedVia,
    },
    billedTo: billAddr,
    shippedTo: shipAddr,
    items,
    payment: {
      method: payMethod,
      methodLabel,
      status: payStatus,
      gatewayRef,
      paidPaise,
      duePaise,
    },
    totals: {
      taxablePaise,
      cgstPaise,
      sgstPaise,
      igstPaise,
      isIntraState,
      effectiveGstPct,
      shippingFeePaise,
      discountPaise,
      grandTotalPaise,
      amountInWords: amountInWords(grandTotalPaise),
    },
  };
}

module.exports = {
  buildInvoiceViewModel,
  formatPaiseINR,
  formatNumberINR,
  amountInWords,
  getGstStateCode,
};
