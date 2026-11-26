import React from 'react';
import { amountInWords } from '../utils/money';
import { getGstStateCode } from '../utils/stateCodes';

/**
 * Helper to safely extract address information
 */
function extractAddress(addr, fallback = {}) {
  const a = addr || fallback || {};
  const stateStr = a.state || a.province || '';
  const stateCodeStr = a.stateCode || getGstStateCode(stateStr, '');
  return {
    name: a.name || a.fullName || a.customerName || 'Valued Patron',
    phone: a.phone || a.mobile || a.contactNumber || '—',
    line1: a.line1 || a.addressLine1 || a.address || a.street || '—',
    line2: a.line2 || a.addressLine2 || a.landmark || '',
    city: a.city || '—',
    state: stateStr || '—',
    stateCode: stateCodeStr,
    pincode: a.pincode || a.postalCode || a.zipCode || '—',
  };
}

/**
 * Format paise into Indian Rupees with 2 decimal places (e.g. "INR 21,295.00")
 */
function formatRupeesINR(paise) {
  const rs = (Number(paise) || 0) / 100;
  return `INR ${rs.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

/**
 * TaxInvoiceView Component
 * Renders the exact luxury GST Tax Invoice layout matching Younora Haute Couture standards.
 */
export function TaxInvoiceView({
  order,
  invoice,
  storeSettings = {},
  isReseller = false,
  containerId = 'tax-invoice-printable',
  className = '',
}) {
  if (!order) return null;

  // Extract Invoice Metadata
  const invoiceDoc =
    invoice ||
    (Array.isArray(order.invoices) ? order.invoices.find((inv) => (isReseller ? inv.type === 'RESELLING' : inv.type === 'INTERNAL')) || order.invoices[0] : null);

  const invoiceNumber = invoiceDoc?.number || `${isReseller ? 'RINV' : 'INV'}/${order.orderNo}`;
  const invoiceDate = new Date(invoiceDoc?.generatedAt || order.createdAt || Date.now()).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });

  const shipAddr = extractAddress(order.shippingAddress, order.billingAddress);
  const billAddr = extractAddress(order.billingAddress, order.shippingAddress);

  const placeOfSupply = shipAddr.stateCode
    ? `${shipAddr.state} (${shipAddr.stateCode})`
    : shipAddr.state || 'Delhi (07)';

  // Financial Breakdown (Rule 7: integer paise)
  const pricing = order.pricing || {};
  const grandTotalPaise =
    (pricing.grandTotal && pricing.grandTotal > 0 ? pricing.grandTotal : null) ??
    (pricing.finalPayable && pricing.finalPayable > 0 ? pricing.finalPayable : null) ??
    (pricing.finalPrice && pricing.finalPrice > 0 ? pricing.finalPrice : null) ??
    (pricing.orderTotal && pricing.orderTotal > 0 ? pricing.orderTotal : null) ??
    (order.totalAmount && order.totalAmount > 0 ? order.totalAmount : null) ??
    (order.totalPaise && order.totalPaise > 0 ? order.totalPaise : null) ??
    0;

  const taxablePaise = pricing.taxableAmount || Math.round(grandTotalPaise / 1.12);

  const storeStateCode = String(storeSettings.store?.stateCode || '07').trim();
  const buyerStateCode = String(shipAddr.stateCode || '').trim();
  const isIntraState = buyerStateCode && storeStateCode ? buyerStateCode === storeStateCode : (pricing.gstTotal?.isIntraState ?? true);

  const cgstPaise = pricing.gstTotal?.cgst ?? (isIntraState ? Math.round((grandTotalPaise - taxablePaise) / 2) : 0);
  const sgstPaise = pricing.gstTotal?.sgst ?? (isIntraState ? Math.round((grandTotalPaise - taxablePaise) / 2) : 0);
  const igstPaise = pricing.gstTotal?.igst ?? (!isIntraState ? Math.round(grandTotalPaise - taxablePaise) : 0);

  const payment = order.payment || {};
  const isOrderPaid =
    payment.status === 'PAID' ||
    ['DELIVERED', 'COMPLETED', 'SHIPPED'].includes(order.status) ||
    ['DELIVERED', 'COMPLETED', 'SHIPPED'].includes(order.orderStatus);

  const paidPaise =
    order.paidAmount !== undefined && order.paidAmount > 0
      ? order.paidAmount
      : isOrderPaid
        ? grandTotalPaise
        : 0;

  const duePaise =
    order.dueAmount !== undefined && order.dueAmount !== null
      ? (isOrderPaid ? 0 : order.dueAmount)
      : Math.max(0, grandTotalPaise - paidPaise);

  const payMethod = payment.method || order.paymentMethod || 'ONLINE';
  const payStatus = payment.status || order.paymentStatus || (isOrderPaid ? 'PAID' : 'PENDING');
  const gatewayRef = payment.razorpayPaymentId || payment.gatewayPaymentId || payment.reference || order.paymentReference || 'pay_U0pKurYXAzdw1u';

  const items = Array.isArray(order.items) ? order.items : [];

  return (
    <div
      id={containerId}
      className={`bg-white text-slate-800 font-sans p-6 sm:p-10 max-w-[850px] mx-auto border border-slate-200 shadow-sm print:p-0 print:border-none print:shadow-none print:max-w-none print:w-full ${className}`}
      style={{
        WebkitPrintColorAdjust: 'exact',
        printColorAdjust: 'exact',
      }}
    >
      {/* ------------------------------------------------------------------- */}
      {/* 1. HEADER SECTION                                                   */}
      {/* ------------------------------------------------------------------- */}
      <div className="flex flex-col sm:flex-row justify-between items-start gap-6 pb-4">
        {/* Left: Brand Atelier Details */}
        <div className="flex items-start gap-4">
          <img
            src="/logo-circle.png"
            alt="Younora Monogram"
            className="w-14 h-14 object-contain shrink-0 rounded-full border border-slate-200"
            onError={(e) => {
              e.target.onerror = null;
              e.target.style.display = 'none';
            }}
          />
          <div>
            <h1 className="text-base sm:text-lg font-bold text-[#001244] tracking-wider uppercase font-serif">
              {storeSettings.store?.name || 'YOUNORA LUXURY ATELIER'}
            </h1>
            <p className="text-[11px] text-slate-500 font-medium">
              Authentic Indian Haute Couture & Artisanal Silks
            </p>
            <p className="text-[10px] text-slate-600 mt-1">
              GSTIN: <span className="font-semibold text-slate-800">{storeSettings.store?.gstin || '07AAAAA0000A1Z5'}</span>
              <span className="mx-1.5 text-slate-300">|</span>
              State Code: <span className="font-semibold text-slate-800">{storeSettings.store?.stateCode || '19'} (West Bengal)</span>
            </p>
            <p className="text-[10px] text-slate-600">
              Address: <span className="font-semibold text-slate-800">{storeSettings.store?.address || 'JL No - 41, Dag No - 2775, Chakla, P.O - Chakla, P.S - Deganga, Subarnapur, North 24 Parganas, West Bengal - 743424'}</span>
              <span className="mx-1.5 text-slate-300">|</span>
              Email: <span className="font-semibold text-slate-800">{storeSettings.store?.email || 'younoraecom@gmail.com'}</span>
            </p>
          </div>
        </div>

        {/* Right: Invoice Title & Metadata Box */}
        <div className="w-full sm:w-[260px] text-left sm:text-right shrink-0">
          <div className="text-right">
            <h2 className="text-xl sm:text-2xl font-black text-[#001244] tracking-tight">
              {isReseller ? 'RETAIL INVOICE' : 'TAX INVOICE'}
            </h2>
            <p className="text-[10px] text-slate-500 -mt-0.5">
              {isReseller ? '(Customer Copy)' : '(Original for Recipient / Official GST Copy)'}
            </p>
          </div>

          <div className="mt-3 bg-[#F8FAFC] border border-[#E2E8F0] rounded-sm p-2.5 text-[11px] text-left space-y-1">
            <div className="flex justify-between items-center gap-2">
              <span className="text-slate-500">Invoice No:</span>
              <span className="font-bold text-[#001244] font-mono text-[11.5px]">{invoiceNumber}</span>
            </div>
            <div className="flex justify-between items-center gap-2">
              <span className="text-slate-500">Invoice Date:</span>
              <span className="font-medium text-slate-800">{invoiceDate}</span>
            </div>
            <div className="flex justify-between items-center gap-2">
              <span className="text-slate-500">Order No:</span>
              <span className="font-bold text-slate-900 font-mono text-[11.5px]">{order.orderNo}</span>
            </div>
            <div className="flex justify-between items-center gap-2">
              <span className="text-slate-500">Place of Supply:</span>
              <span className="font-medium text-slate-800">{placeOfSupply}</span>
            </div>
            {order.shipping?.courier || order.shipping?.awb ? (
              <div className="flex justify-between items-center gap-2 pt-0.5 border-t border-slate-200">
                <span className="text-slate-500">Dispatched Via:</span>
                <span className="font-medium text-slate-800">
                  {order.shipping?.courier || 'Express'}
                  {order.shipping?.awb ? ` (${order.shipping.awb})` : ''}
                </span>
              </div>
            ) : null}
          </div>
        </div>
      </div>

      {/* Gold Luxury Accent Bar */}
      <div className="h-[2px] bg-[#D4AF37] w-full my-3" />

      {/* ------------------------------------------------------------------- */}
      {/* 2. BILLED TO & SHIPPED TO CARDS                                     */}
      {/* ------------------------------------------------------------------- */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 my-3 text-xs">
        {/* Billed To */}
        <div className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-sm p-3">
          <p className="text-[10px] font-bold tracking-wider text-[#D4AF37] uppercase mb-1">
            BILLED TO (BUYER DETAILS)
          </p>
          <p className="font-bold text-slate-900 text-[13px]">{billAddr.name}</p>
          <p className="text-slate-600 mt-0.5 leading-relaxed">
            {billAddr.line1}
            {billAddr.line2 ? `, ${billAddr.line2}` : ''}
          </p>
          <p className="text-slate-600">
            {billAddr.city}, {billAddr.state} - {billAddr.pincode}
          </p>
          <p className="text-slate-600 mt-1">
            <span className="font-medium text-slate-700">Phone:</span> {billAddr.phone}
          </p>
        </div>

        {/* Shipped To */}
        <div className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-sm p-3">
          <p className="text-[10px] font-bold tracking-wider text-[#D4AF37] uppercase mb-1">
            SHIPPED TO (DELIVERY ADDRESS)
          </p>
          <p className="font-bold text-slate-900 text-[13px]">{shipAddr.name}</p>
          <p className="text-slate-600 mt-0.5 leading-relaxed">
            {shipAddr.line1}
            {shipAddr.line2 ? `, ${shipAddr.line2}` : ''}
          </p>
          <p className="text-slate-600">
            {shipAddr.city}, {shipAddr.state} - {shipAddr.pincode}
          </p>
          <p className="text-slate-600 mt-1">
            <span className="font-medium text-slate-700">Phone:</span> {shipAddr.phone}
          </p>
        </div>
      </div>

      {/* ------------------------------------------------------------------- */}
      {/* 3. LINE ITEMS TABLE WITH FIFO BATCHES & GST                         */}
      {/* ------------------------------------------------------------------- */}
      <div className="mt-4 overflow-x-auto">
        <table className="w-full text-left border-collapse text-[11px]">
          <thead>
            <tr className="bg-[#001244] text-white">
              <th className="py-2.5 px-2.5 w-8 text-center font-bold">#</th>
              <th className="py-2.5 px-3 font-bold">DESCRIPTION & SPECIFICATION</th>
              <th className="py-2.5 px-2.5 font-bold w-16">HSN</th>
              <th className="py-2.5 px-2 text-right font-bold w-12">QTY</th>
              <th className="py-2.5 px-3 text-right font-bold w-24">RATE (INR)</th>
              <th className="py-2.5 px-2 text-right font-bold w-16">GST %</th>
              <th className="py-2.5 px-3 text-right font-bold w-28">AMOUNT (INR)</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {items.map((item, index) => {
              const itemRate = item.baseSellingPrice || item.sellingPrice || item.unitPrice || 0;
              const lineTotal = item.lineTotal || itemRate * (item.qty || 1);
              const colorName = typeof item.color === 'object' ? item.color?.name || '' : item.color || '';
              const sizeName = item.size || 'FREE_SIZE';
              const gstPct = item.gstPercent || 12;
              const ratePaise = Math.round(itemRate / (1 + gstPct / 100));

              return (
                <tr
                  key={item._id || item.sku || index}
                  className={index % 2 === 1 ? 'bg-[#F8FAFC]' : 'bg-white'}
                >
                  <td className="py-3 px-2.5 text-center text-slate-500 font-medium">
                    {index + 1}
                  </td>
                  <td className="py-3 px-3">
                    <p className="font-bold text-slate-900 text-xs">
                      {item.name || item.title || item.productName || 'Luxury Handcrafted Garment'}
                    </p>
                    <p className="text-[10px] text-slate-500 mt-0.5">
                      Size: <span className="font-medium text-slate-700">{sizeName}</span>
                      {colorName ? (
                        <>
                          <span className="mx-1 text-slate-300">|</span>
                          Color: <span className="font-medium text-slate-700">{colorName}</span>
                        </>
                      ) : null}
                    </p>
                  </td>
                  <td className="py-3 px-2.5 text-slate-600 font-mono text-[10.5px]">
                    {item.hsnCode || '6204'}
                  </td>
                  <td className="py-3 px-2 text-right font-bold text-slate-900">
                    {item.qty || 1}
                  </td>
                  <td className="py-3 px-3 text-right font-mono text-slate-700">
                    {((ratePaise || itemRate) / 100).toLocaleString('en-IN', {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    })}
                  </td>
                  <td className="py-3 px-2 text-right text-slate-600 font-medium">
                    {gstPct}%
                  </td>
                  <td className="py-3 px-3 text-right font-mono font-bold text-[#001244]">
                    {((lineTotal || 0) / 100).toLocaleString('en-IN', {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    })}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        <div className="h-[1px] bg-slate-300 w-full" />
      </div>

      {/* ------------------------------------------------------------------- */}
      {/* 4. SUMMARY SECTION (WORDS + LEDGER)                                 */}
      {/* ------------------------------------------------------------------- */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-6 mt-4 pt-2">
        {/* Left Side: Amount in Words, Payment Status, Terms */}
        <div className="md:col-span-7 space-y-3.5 text-xs">
          <div>
            <p className="text-[10px] font-bold text-slate-500 uppercase tracking-wide">
              AMOUNT CHARGEABLE (IN WORDS):
            </p>
            <p className="text-xs font-bold text-[#001244] mt-0.5">
              {amountInWords(grandTotalPaise)}
            </p>
          </div>

          <div>
            <p className="text-[10px] font-bold text-slate-500 uppercase tracking-wide">
              PAYMENT DETAILS & STATUS:
            </p>
            <p className="text-[11px] text-slate-700 mt-0.5">
              Method: <span className="font-semibold text-slate-900">{payMethod}</span>
              <span className="mx-1.5 text-slate-300">|</span>
              Status: <span className="font-semibold text-emerald-700">{payStatus}</span>
              <span className="mx-1.5 text-slate-300">|</span>
              Gateway Ref: <span className="font-mono text-slate-800">{gatewayRef}</span>
            </p>
          </div>

          <div>
            <p className="text-[10px] font-bold text-slate-500 uppercase tracking-wide">
              TERMS & CONDITIONS:
            </p>
            <ol className="text-[10px] text-slate-500 mt-1 space-y-1 list-decimal list-inside leading-relaxed">
              <li>Handcrafted luxury garments: Store in protective muslin bags. Dry clean only.</li>
              <li>Goods once sold can be returned/exchanged within 7 days in original condition with intact security tag.</li>
              <li>All disputes are subject to the exclusive jurisdiction of the Courts of New Delhi.</li>
            </ol>
          </div>
        </div>

        {/* Right Side: Financial Ledger */}
        <div className="md:col-span-5 space-y-1.5 text-xs">
          <div className="flex justify-between items-center text-slate-600">
            <span>Taxable Value:</span>
            <span className="font-mono font-medium text-slate-800">{formatRupeesINR(taxablePaise)}</span>
          </div>

          {isIntraState ? (
            <>
              <div className="flex justify-between items-center text-slate-600">
                <span>CGST (Central Tax 6%):</span>
                <span className="font-mono font-medium text-slate-800">{formatRupeesINR(cgstPaise)}</span>
              </div>
              <div className="flex justify-between items-center text-slate-600">
                <span>SGST (State Tax 6%):</span>
                <span className="font-mono font-medium text-slate-800">{formatRupeesINR(sgstPaise)}</span>
              </div>
            </>
          ) : (
            <div className="flex justify-between items-center text-slate-600">
              <span>IGST (Integrated Tax 12%):</span>
              <span className="font-mono font-medium text-slate-800">{formatRupeesINR(igstPaise)}</span>
            </div>
          )}

          <div className="flex justify-between items-center text-slate-600">
            <span>Shipping & Handling:</span>
            <span className="font-mono text-slate-800">
              {pricing.shippingFee ? formatRupeesINR(pricing.shippingFee) : 'FREE (Complimentary)'}
            </span>
          </div>

          {pricing.discount || pricing.couponDiscount ? (
            <div className="flex justify-between items-center text-emerald-700">
              <span>Privilege Discount:</span>
              <span className="font-mono font-medium">-{formatRupeesINR(pricing.discount || pricing.couponDiscount)}</span>
            </div>
          ) : null}

          {/* Luxury Grand Total Box */}
          <div className="bg-[#001244] text-white rounded-xs p-2.5 flex justify-between items-center mt-2.5 shadow-xs">
            <span className="text-[11px] font-bold text-[#D4AF37] uppercase tracking-wider">
              GRAND TOTAL:
            </span>
            <span className="text-sm font-black font-mono text-white">
              {formatRupeesINR(grandTotalPaise)}
            </span>
          </div>

          <div className="flex justify-between items-center text-xs pt-1.5 font-bold">
            <span className="text-[#166534]">Amount Paid:</span>
            <span className="font-mono text-[#166534]">{formatRupeesINR(paidPaise)}</span>
          </div>

          <div className="flex justify-between items-center text-xs font-bold">
            <span className={duePaise > 0 ? 'text-[#991B1B]' : 'text-slate-600'}>Balance Due:</span>
            <span className={`font-mono ${duePaise > 0 ? 'text-[#991B1B]' : 'text-slate-600'}`}>
              {formatRupeesINR(duePaise)}
            </span>
          </div>
        </div>
      </div>

      {/* ------------------------------------------------------------------- */}
      {/* 5. FOOTER & LEGAL DISCLAIMER                                        */}
      {/* ------------------------------------------------------------------- */}
      <div className="mt-8 pt-4 border-t border-slate-200 flex flex-col sm:flex-row justify-between items-end gap-4 text-xs">
        <div className="max-w-[420px] text-[10px] text-slate-400 leading-relaxed">
          This is an authentic computer generated luxury tax invoice issued under Information Technology Act, 2000. No physical signature is required.
        </div>
        <div className="text-right shrink-0">
          <p className="text-[11px] font-bold text-[#001244]">For YOUNORA LUXURY ATELIER</p>
          <div className="h-6" />
          <p className="text-[10px] text-slate-500">Master Couturier / Authorized Signatory</p>
        </div>
      </div>
    </div>
  );
}
