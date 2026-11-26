import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { TaxInvoiceView } from '../components/TaxInvoiceView';

/**
 * Triggers native browser Print Preview directly without requiring an intermediate modal popup.
 * Renders the clean, authentic A4 luxury tax invoice markup into an isolated iframe
 * and invokes native browser print preview.
 *
 * @param {Object} options
 * @param {Object} options.order - Order document with items, addresses, pricing
 * @param {Object} [options.invoice] - Optional existing invoice record
 * @param {Object} [options.storeSettings] - Store branding and GST settings
 * @param {boolean} [options.isReseller] - Whether this is a reseller buyer invoice
 */
export function printOrderInvoice({ order, invoice = null, storeSettings = {}, isReseller = false }) {
  if (!order) return;

  try {
    const htmlString = renderToStaticMarkup(
      React.createElement(TaxInvoiceView, {
        order,
        invoice,
        storeSettings,
        isReseller,
        containerId: 'tax-invoice-printable',
        className: 'border-0 shadow-none p-0 max-w-none w-full',
      })
    );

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

    // Collect all active style tags and external stylesheets from host document
    const styleTags = Array.from(document.querySelectorAll('link[rel="stylesheet"], style'))
      .map((el) => el.outerHTML)
      .join('\n');

    const safeOrderNo = String(order?.orderNo || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');

    doc.open();
    doc.write(`
      <!DOCTYPE html>
      <html>
        <head>
          <meta charset="utf-8" />
          <title>Tax Invoice - ${safeOrderNo}</title>
          ${styleTags}
          <style>
            @page {
              size: A4 portrait;
              margin: 8mm;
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
              font-family: ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
            }
            #tax-invoice-printable {
              max-width: 100% !important;
              width: 100% !important;
              margin: 0 !important;
              padding: 2mm !important;
              border: none !important;
              box-shadow: none !important;
            }
          </style>
        </head>
        <body>
          ${htmlString}
        </body>
      </html>
    `);
    doc.close();

    setTimeout(() => {
      try {
        iframe.contentWindow?.focus();
        iframe.contentWindow?.print();
      } catch (err) {
        console.error('Direct print preview failed, falling back to window.print():', err);
        window.print();
      } finally {
        setTimeout(() => {
          if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
        }, 2000);
      }
    }, 350);
  } catch (err) {
    console.error('printOrderInvoice error:', err);
    window.print();
  }
}
