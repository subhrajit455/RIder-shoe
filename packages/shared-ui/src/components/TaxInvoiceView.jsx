import React from 'react';
import {
  buildInvoiceViewModel,
  formatPaiseINR,
  formatNumberINR,
} from '@younora/shared-constants';

/**
 * TaxInvoiceView Component
 * Unified Monochrome A4 Portrait Invoice matching YOUNORA — Luxury Indian Haute Couture.pdf.
 */
export function TaxInvoiceView({
  order,
  invoice = null,
  type = null,
  storeSettings = {},
  isReseller = false,
  containerId = 'tax-invoice-printable',
  className = '',
}) {
  const vm = buildInvoiceViewModel({ order, invoice, type, storeSettings, isReseller });
  if (!vm) return null;

  return (
    <div
      id={containerId}
      className={`bg-white text-black font-sans p-6 sm:p-10 max-w-[850px] mx-auto border border-slate-300 shadow-sm print:p-0 print:border-none print:shadow-none print:max-w-none print:w-full ${className}`}
      style={{
        WebkitPrintColorAdjust: 'exact',
        printColorAdjust: 'exact',
      }}
    >
      {/* 1. HEADER SECTION */}
      <div className="flex flex-col sm:flex-row print:flex-row justify-between items-start gap-6 print:gap-4 pb-4 print:pb-3">
        <div className="flex items-start gap-4">
          <img
            src="/logo-circle.png"
            alt="Younora Monogram"
            className="w-14 h-14 object-contain shrink-0 rounded-full border border-black"
            onError={(e) => {
              e.target.onerror = null;
              e.target.style.display = 'none';
            }}
          />
          <div>
            <h1 className="text-base sm:text-lg font-bold text-black tracking-wide uppercase">
              {vm.store.name}
            </h1>
            <p className="text-[11px] text-slate-600 font-medium">
              {vm.store.tagline}
            </p>
            <p className="text-[10px] text-slate-700 mt-1">
              GSTIN: <span className="font-semibold text-black">{vm.store.gstin}</span>
              <span className="mx-1.5 text-slate-400">|</span>
              State Code: <span className="font-semibold text-black">{vm.store.stateCode} ({vm.store.stateName})</span>
            </p>
            <p className="text-[10px] text-slate-700 leading-snug max-w-[420px]">
              Address: <span className="font-medium text-black">{vm.store.address}</span>
              <span className="mx-1.5 text-slate-400">|</span>
              Email: <span className="font-medium text-black">{vm.store.email}</span>
            </p>
          </div>
        </div>

        <div className="w-full sm:w-[260px] text-left sm:text-right shrink-0">
          <div className="text-right">
            <h2 className="text-xl sm:text-2xl font-black text-black tracking-tight">
              {vm.title}
            </h2>
            <p className="text-[10px] text-slate-600 -mt-0.5">
              {vm.subtitle}
            </p>
          </div>

          <div className="mt-3 bg-white border border-black p-2.5 text-[11px] text-left space-y-1">
            <div className="flex justify-between items-center gap-2">
              <span className="text-slate-600">Invoice No:</span>
              <span className="font-bold text-black font-mono text-[11.5px]">{vm.meta.invoiceNumber}</span>
            </div>
            <div className="flex justify-between items-center gap-2">
              <span className="text-slate-600">Invoice Date:</span>
              <span className="font-medium text-black">{vm.meta.invoiceDate}</span>
            </div>
            <div className="flex justify-between items-center gap-2">
              <span className="text-slate-600">Order No:</span>
              <span className="font-bold text-black font-mono text-[11.5px]">{vm.meta.orderNo}</span>
            </div>
            <div className="flex justify-between items-center gap-2">
              <span className="text-slate-600">Place of Supply:</span>
              <span className="font-medium text-black">{vm.meta.placeOfSupply}</span>
            </div>
            {vm.meta.dispatchedVia ? (
              <div className="flex justify-between items-center gap-2 pt-0.5 border-t border-slate-200">
                <span className="text-slate-600">Dispatched Via:</span>
                <span className="font-medium text-black">{vm.meta.dispatchedVia}</span>
              </div>
            ) : null}
          </div>
        </div>
      </div>

      {/* Black Horizontal Divider */}
      <div className="h-[1px] bg-black w-full my-3" />

      {/* 2. BILLED TO & SHIPPED TO CARDS */}
      <div className="grid grid-cols-1 sm:grid-cols-2 print:grid-cols-2 gap-4 print:gap-3 my-3 text-xs break-inside-avoid">
        <div className="bg-white border border-black p-3">
          <p className="text-[10px] font-bold tracking-wider text-black uppercase mb-1">
            BILLED TO (BUYER DETAILS)
          </p>
          <p className="font-bold text-black text-[13px]">{vm.billedTo.name}</p>
          <p className="text-slate-700 mt-0.5 leading-relaxed">
            {vm.billedTo.line1}
            {vm.billedTo.line2 ? `, ${vm.billedTo.line2}` : ''}
          </p>
          <p className="text-slate-700">
            {vm.billedTo.city}, {vm.billedTo.state} - {vm.billedTo.pincode}
          </p>
          <p className="text-slate-700 mt-1">
            <span className="font-medium text-black">Phone:</span> {vm.billedTo.phone}
          </p>
        </div>

        <div className="bg-white border border-black p-3">
          <p className="text-[10px] font-bold tracking-wider text-black uppercase mb-1">
            SHIPPED TO (DELIVERY ADDRESS)
          </p>
          <p className="font-bold text-black text-[13px]">{vm.shippedTo.name}</p>
          <p className="text-slate-700 mt-0.5 leading-relaxed">
            {vm.shippedTo.line1}
            {vm.shippedTo.line2 ? `, ${vm.shippedTo.line2}` : ''}
          </p>
          <p className="text-slate-700">
            {vm.shippedTo.city}, {vm.shippedTo.state} - {vm.shippedTo.pincode}
          </p>
          <p className="text-slate-700 mt-1">
            <span className="font-medium text-black">Phone:</span> {vm.shippedTo.phone}
          </p>
        </div>
      </div>

      {/* 3. LINE ITEMS TABLE */}
      <div className="mt-4 overflow-x-auto">
        <table className="w-full text-left border-collapse text-[11px]">
          <thead className="table-header-group">
            <tr className="bg-black text-white">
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
            {vm.items.map((item) => (
              <tr key={`${item.index}-${item.name}`} className="bg-white break-inside-avoid">
                <td className="py-3 px-2.5 text-center text-slate-600 font-medium">
                  {item.index}
                </td>
                <td className="py-3 px-3">
                  <p className="font-bold text-black text-xs">{item.name}</p>
                  <p className="text-[10px] text-slate-600 mt-0.5">
                    Size: <span className="font-medium text-black">{item.size}</span>
                    {item.color ? (
                      <>
                        <span className="mx-1 text-slate-300">|</span>
                        Color: <span className="font-medium text-black">{item.color}</span>
                      </>
                    ) : null}
                  </p>
                </td>
                <td className="py-3 px-2.5 text-slate-700 font-mono text-[10.5px]">
                  {item.hsnCode}
                </td>
                <td className="py-3 px-2 text-right font-bold text-black">
                  {item.qty}
                </td>
                <td className="py-3 px-3 text-right font-mono text-slate-800">
                  {formatNumberINR(item.ratePaise)}
                </td>
                <td className="py-3 px-2 text-right text-slate-700 font-medium">
                  {item.gstPercent}%
                </td>
                <td className="py-3 px-3 text-right font-mono font-bold text-black">
                  {formatNumberINR(item.amountPaise)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="h-[1px] bg-slate-300 w-full" />
      </div>

      {/* 4. SUMMARY SECTION & FOOTER */}
      <div className="break-inside-avoid">
        <div className="grid grid-cols-1 sm:grid-cols-12 print:grid-cols-12 gap-6 print:gap-4 mt-4 pt-2">
          <div className="sm:col-span-7 print:col-span-7 space-y-3.5 print:space-y-2.5 text-xs">
            <div>
              <p className="text-[10px] font-bold text-black uppercase tracking-wide">
                AMOUNT CHARGEABLE (IN WORDS):
              </p>
              <p className="text-xs font-bold text-black mt-0.5">
                {vm.totals.amountInWords}
              </p>
            </div>

            <div>
              <p className="text-[10px] font-bold text-black uppercase tracking-wide">
                PAYMENT DETAILS & STATUS:
              </p>
              <p className="text-[11px] text-slate-700 mt-0.5">
                Method: <span className="font-semibold text-black">{vm.payment.methodLabel || vm.payment.method}</span>
                <span className="mx-1.5 text-slate-400">|</span>
                Status: <span className="font-semibold text-black">{vm.payment.status}</span>
                {vm.payment.gatewayRef ? (
                  <>
                    <span className="mx-1.5 text-slate-400">|</span>
                    Gateway Ref: <span className="font-mono text-black">{vm.payment.gatewayRef}</span>
                  </>
                ) : null}
              </p>
            </div>

            <div>
              <p className="text-[10px] font-bold text-black uppercase tracking-wide">
                TERMS & CONDITIONS:
              </p>
              <ol className="text-[10px] text-slate-600 mt-1 space-y-1 list-decimal list-inside leading-relaxed">
                <li>Handcrafted luxury garments: Store in protective muslin bags. Dry clean only.</li>
                <li>Goods once sold can be returned/exchanged within 7 days in original condition with intact security tag.</li>
                <li>All disputes are subject to the exclusive jurisdiction of the Courts of New Delhi.</li>
              </ol>
            </div>
          </div>

          <div className="sm:col-span-5 print:col-span-5 space-y-1.5 text-xs">
            <div className="flex justify-between items-center text-slate-700">
              <span>Taxable Value:</span>
              <span className="font-mono font-medium text-black">{formatPaiseINR(vm.totals.taxablePaise)}</span>
            </div>

            {vm.totals.isIntraState ? (
              <>
                <div className="flex justify-between items-center text-slate-700">
                  <span>CGST (Central Tax{vm.totals.effectiveGstPct !== null ? ` ${vm.totals.effectiveGstPct / 2}%` : ''}):</span>
                  <span className="font-mono font-medium text-black">{formatPaiseINR(vm.totals.cgstPaise)}</span>
                </div>
                <div className="flex justify-between items-center text-slate-700">
                  <span>SGST (State Tax{vm.totals.effectiveGstPct !== null ? ` ${vm.totals.effectiveGstPct / 2}%` : ''}):</span>
                  <span className="font-mono font-medium text-black">{formatPaiseINR(vm.totals.sgstPaise)}</span>
                </div>
              </>
            ) : (
              <div className="flex justify-between items-center text-slate-700">
                <span>IGST (Integrated Tax{vm.totals.effectiveGstPct !== null ? ` ${vm.totals.effectiveGstPct}%` : ''}):</span>
                <span className="font-mono font-medium text-black">{formatPaiseINR(vm.totals.igstPaise)}</span>
              </div>
            )}

            <div className="flex justify-between items-center text-slate-700">
              <span>Shipping & Handling:</span>
              <span className="font-mono text-black">
                {vm.totals.shippingFeePaise > 0 ? formatPaiseINR(vm.totals.shippingFeePaise) : 'FREE (Complimentary)'}
              </span>
            </div>

            {vm.totals.discountPaise > 0 ? (
              <div className="flex justify-between items-center text-slate-700">
                <span>Privilege Discount:</span>
                <span className="font-mono font-medium text-black">-{formatPaiseINR(vm.totals.discountPaise)}</span>
              </div>
            ) : null}

            <div className="bg-black text-white p-2.5 flex justify-between items-center mt-2.5">
              <span className="text-[11px] font-bold text-white uppercase tracking-wider">
                GRAND TOTAL:
              </span>
              <span className="text-sm font-black font-mono text-white">
                {formatPaiseINR(vm.totals.grandTotalPaise)}
              </span>
            </div>

            <div className="flex justify-between items-center text-xs pt-1.5 font-bold text-black">
              <span>Amount Paid:</span>
              <span className="font-mono">{formatPaiseINR(vm.payment.paidPaise)}</span>
            </div>

            <div className="flex justify-between items-center text-xs font-bold text-black">
              <span>Balance Due:</span>
              <span className="font-mono">{formatPaiseINR(vm.payment.duePaise)}</span>
            </div>
          </div>
        </div>

        {/* 5. FOOTER & LEGAL DISCLAIMER */}
        <div className="mt-8 pt-4 border-t border-slate-300 flex flex-col sm:flex-row justify-between items-end gap-4 text-xs">
          <div className="max-w-[420px] text-[10px] text-slate-600 leading-relaxed">
            This is an authentic computer generated luxury tax invoice issued under Information Technology Act, 2000. No physical signature is required.
          </div>
          <div className="text-right shrink-0">
            <p className="text-[11px] font-bold text-black">For {vm.store.name}</p>
            <div className="h-6" />
            <p className="text-[10px] text-slate-600">Master Couturier / Authorized Signatory</p>
          </div>
        </div>
      </div>
    </div>
  );
}
export default TaxInvoiceView;
