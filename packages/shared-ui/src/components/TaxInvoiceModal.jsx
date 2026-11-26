import React, { useState } from 'react';
import { Printer, Download, X, Loader2 } from 'lucide-react';
import { TaxInvoiceView } from './TaxInvoiceView';

/**
 * TaxInvoiceModal Component
 * Interactive modal that displays the luxury GST Tax Invoice with zoom/scroll,
 * robust isolated iframe printing (zero white/blank pages), and self-healing PDF download.
 */
export function TaxInvoiceModal({
  isOpen,
  onClose,
  order,
  invoice,
  storeSettings = {},
  isReseller = false,
  onDownloadPdf = null,
  isDownloadingPdf = false,
}) {
  const [internalDownloading, setInternalDownloading] = useState(false);

  if (!isOpen || !order) return null;

  const isDownloading = isDownloadingPdf || internalDownloading;

  /**
   * Robust Isolated Iframe Print
   * Eliminates blank/white pages caused by modal position:fixed / overflow-hidden styling.
   */
  const handlePrint = () => {
    const printContent = document.getElementById('tax-invoice-printable');
    if (!printContent) {
      window.print();
      return;
    }

    try {
      const iframe = document.createElement('iframe');
      iframe.style.position = 'fixed';
      iframe.style.right = '0';
      iframe.style.bottom = '0';
      iframe.style.width = '0';
      iframe.style.height = '0';
      iframe.style.border = '0';
      iframe.style.visibility = 'hidden';
      document.body.appendChild(iframe);

      const doc = iframe.contentWindow?.document;
      if (!doc) {
        window.print();
        return;
      }

      // Collect all active styles & font links from parent document
      const styleTags = Array.from(document.querySelectorAll('link[rel="stylesheet"], style'))
        .map((el) => el.outerHTML)
        .join('\n');

      doc.open();
      doc.write(`
        <!DOCTYPE html>
        <html>
          <head>
            <meta charset="utf-8" />
            <title>Tax Invoice - ${order.orderNo}</title>
            ${styleTags}
            <style>
              @page {
                size: A4 portrait;
                margin: 6mm;
              }
              *, *::before, *::after {
                -webkit-print-color-adjust: exact !important;
                print-color-adjust: exact !important;
                box-sizing: border-box;
              }
              html, body {
                background: #ffffff !important;
                color: #0f172a !important;
                margin: 0 !important;
                padding: 0 !important;
                font-family: ui-sans-serif, system-ui, sans-serif;
              }
              #tax-invoice-printable {
                max-width: 100% !important;
                width: 100% !important;
                margin: 0 !important;
                padding: 4mm !important;
                border: none !important;
                box-shadow: none !important;
              }
            </style>
          </head>
          <body>
            ${printContent.outerHTML}
          </body>
        </html>
      `);
      doc.close();

      setTimeout(() => {
        try {
          iframe.contentWindow?.focus();
          iframe.contentWindow?.print();
        } catch (printErr) {
          console.error('Iframe print error, falling back to window.print():', printErr);
          window.print();
        } finally {
          setTimeout(() => {
            if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
          }, 2000);
        }
      }, 350);
    } catch (e) {
      console.error('Print initialization error:', e);
      window.print();
    }
  };

  /**
   * Self-healing Download Action
   * Runs the provided onDownloadPdf prop safely; if absent or failing, falls back to direct API streaming.
   */
  const handleDownloadClick = async (e) => {
    if (e?.preventDefault) e.preventDefault();
    if (e?.stopPropagation) e.stopPropagation();

    if (typeof onDownloadPdf === 'function') {
      try {
        await onDownloadPdf(e);
        return;
      } catch (propErr) {
        console.warn('Passed onDownloadPdf failed, attempting direct download fallback:', propErr);
      }
    }

    try {
      setInternalDownloading(true);
      const invType = isReseller ? 'reselling' : 'internal';
      const envBase =
        import.meta?.env?.VITE_API_URL ||
        import.meta?.env?.VITE_BACKEND_URL ||
        (import.meta?.env?.PROD ? 'https://younora.onrender.com' : '');
      const cleanBase = String(envBase || '').replace(/\/$/, '');
      const downloadUrl = `${cleanBase}/api/v1/orders/${encodeURIComponent(order.orderNo)}/invoices/${invType}`;

      const token =
        typeof window !== 'undefined'
          ? window.localStorage?.getItem('ynr_cust_at') || window.localStorage?.getItem('ynr_admin_at')
          : null;
      const headers = token ? { Authorization: `Bearer ${token}` } : {};

      const res = await fetch(downloadUrl, {
        credentials: 'include',
        headers,
      });

      if (!res.ok) {
        throw new Error(`Invoice download returned status ${res.status}`);
      }

      const blob = await res.blob();
      const blobUrl = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.style.display = 'none';
      link.href = blobUrl;
      link.setAttribute('download', `Younora_Invoice_${order.orderNo}.pdf`);
      document.body.appendChild(link);
      link.click();

      setTimeout(() => {
        if (link.parentNode) link.parentNode.removeChild(link);
        if (typeof window?.URL?.revokeObjectURL === 'function') {
          window.URL.revokeObjectURL(blobUrl);
        }
      }, 1000);
    } catch (fallbackErr) {
      console.error('Direct PDF download failed:', fallbackErr);
    } finally {
      setInternalDownloading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/75 backdrop-blur-xs flex flex-col items-center justify-start p-2 sm:p-6">
      <div className="relative w-full max-w-[880px] bg-white rounded-lg shadow-2xl border border-slate-200 my-auto overflow-hidden">
        {/* Modal Top Action Bar */}
        <div className="sticky top-0 z-10 flex items-center justify-between px-4 sm:px-6 py-3 bg-[#001244] text-white border-b border-[#001f66] shrink-0">
          <div className="flex items-center gap-2 sm:gap-3">
            <span className="text-[11px] sm:text-xs font-bold uppercase tracking-wider text-[#D4AF37]">
              Tax Invoice
            </span>
            <span className="text-slate-400 text-xs">|</span>
            <span className="text-[11px] sm:text-xs font-mono font-medium text-slate-200">
              {order.orderNo}
            </span>
          </div>

          <div className="flex items-center gap-2">
            {/* Print Button */}
            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-bold bg-[#D4AF37] hover:bg-[#c59e2e] text-[#001244] transition-colors cursor-pointer shadow-xs"
              title="Print Tax Invoice"
            >
              <Printer className="w-3.5 h-3.5 text-[#001244]" />
              <span className="hidden xs:inline">Print</span>
            </button>

            {/* Download PDF Button */}
            <button
              type="button"
              onClick={handleDownloadClick}
              disabled={isDownloading}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-medium bg-[#0A1A3F] hover:bg-[#12285E] text-[#FFE7A8] transition-colors border border-[#1A3370] cursor-pointer disabled:opacity-50"
              title="Download Official PDF"
            >
              {isDownloading ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Download className="w-3.5 h-3.5 text-[#FFE7A8]" />
              )}
              <span>{isDownloading ? 'Saving...' : 'Download PDF'}</span>
            </button>

            {/* Close Button */}
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-full hover:bg-white/10 text-slate-300 hover:text-white transition-colors cursor-pointer ml-1"
              aria-label="Close invoice preview"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Invoice Body Container */}
        <div className="p-2 sm:p-6 bg-slate-50">
          <TaxInvoiceView
            order={order}
            invoice={invoice}
            storeSettings={storeSettings}
            isReseller={isReseller}
            containerId="tax-invoice-printable"
            className="w-full"
          />
        </div>
      </div>
    </div>
  );
}
