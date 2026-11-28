# YOUNORA — Unified Invoice Design Audit & Master Plan (Phase 1)

> **Status:** Investigation & Design Only (No code, templates, database records, or APIs modified in Phase 1).
> **Master Visual Reference:** `YOUNORA — Luxury Indian Haute Couture.pdf` (A4 Portrait).

---

## 1. Current Invoice Architecture & File Paths

YOUNORA currently maintains **two completely separate invoice rendering pipelines** (HTML/React for browser print and PDFKit for backend PDF downloads) plus **three invoice type labels** (`INTERNAL`, `TAX`, `RESELLING`).

| Layer | File Path | Role |
|---|---|---|
| **Invoice Schema** | `apps/backend/src/modules/orders/models/invoice.model.js` | Stores `INTERNAL` and `RESELLING` invoice records (`number`, `totals`, `issuedTo`, `generatedAt`). Unique index on `(order, type)`. |
| **Invoice Persistence** | `apps/backend/src/modules/orders/invoice.service.js` | `generateInvoicesForOrder(order, session)` creates `INTERNAL` (`INV/...`) and, for reseller orders, `RESELLING` (`RINV/...`) records. |
| **Backend PDF Renderer** | `apps/backend/src/modules/orders/pdf/invoicePdf.js` | PDFKit generators: `generateInternalInvoicePdf`, `generateResellingInvoicePdf`, `generatePackingSlipPdf`. |
| **Download Endpoints** | `apps/backend/src/modules/orders/order.controller.js` | `downloadInvoice` (Storefront customer) and `getAdminInvoicePdf` (CRM staff). |
| **Order Routes** | `apps/backend/src/modules/orders/order.routes.js` | `GET /api/v1/orders/:orderNo/invoices/:type`. |
| **Reseller Invoices API** | `apps/backend/src/modules/reselling/reseller.service.js` | `listResellingInvoices(query)` serving `GET /api/v1/admin/reselling/invoices`. |
| **Shared Print Renderer** | `packages/shared-ui/src/utils/printInvoice.js` | `printOrderInvoice({ order, invoice, storeSettings, isReseller })` renders React static markup into a hidden iframe and triggers `window.print()`. |
| **Shared Print Template** | `packages/shared-ui/src/components/TaxInvoiceView.jsx` | React A4 layout used by `printOrderInvoice` (matches the reference PDF structure). |
| **CRM Order Detail** | `apps/crm/src/pages/orders/OrderDetailPage.jsx` | Exposes 4 buttons: `Print Invoice`, `Internal Invoice`, `Tax Invoice (GST)`, and `Reseller Invoice`. |
| **CRM Reselling Invoices** | `apps/crm/src/pages/resellers/ResellerInvoiceListPage.jsx` | Lists `RESELLING` invoices and triggers `RESELLING` PDF download. |
| **Storefront Order Detail** | `apps/storefront/src/pages/account/CustomerOrderDetailPage.jsx` | Exposes `Print Invoice` (`printOrderInvoice`) and `Tax Invoice (PDF)` (`downloadInvoice('TAX')`). |
| **Storefront Reseller Pages** | `apps/storefront/src/pages/reseller/ResellerDashboardPage.jsx`, `ResellerOrdersPage.jsx` | Triggers `downloadInvoice(orderNo, 'RESELLING')` (`Client Invoice` / `Retail PDF`). |

---

## 2. Existing Differences: CRM vs Storefront vs Downloaded PDF vs Printed Invoice

1. **Two Different Rendering Engines:**
   - **Browser Print (`printOrderInvoice` + `TaxInvoiceView.jsx`):** Uses React + Tailwind CSS in an iframe (`@page { size: A4 portrait; margin: 8mm }`). This is the source of the attached reference PDF.
   - **Downloaded PDF (`invoicePdf.js`):** Uses PDFKit imperative coordinates (`margin: 36`, `A4`), Navy (`#001244`) + Gold (`#D4AF37`) accents, and different layouts per function.
2. **Header & Store Details Mismatch:**
   - `TaxInvoiceView.jsx` displays Store Name, Tagline, GSTIN, State Code, **Full Store Address**, and Email.
   - `invoicePdf.js` omits the Store Address from the header and hardcodes fallback strings.
3. **Internal/Tax PDF vs Reseller PDF Structural Mismatch:**
   - `generateInternalInvoicePdf` includes `BILLED TO` + `SHIPPED TO` (2 columns), `HSN`, `RATE (INR)`, `GST %`, `PAYMENT DETAILS & STATUS`, `TERMS & CONDITIONS`, GST breakdown, and `For YOUNORA LUXURY ATELIER / Master Couturier / Authorized Signatory`.
   - `generateResellingInvoicePdf` drops `BILLED TO`, drops `RATE (INR)` & `GST %` columns, drops `PAYMENT DETAILS & STATUS`, drops `TERMS & CONDITIONS`, and drops the Authorized Signatory block.
4. **Pricing & Fallback Bugs in `TaxInvoiceView.jsx`:**
   - `TaxInvoiceView.jsx` checks `pricing.grandTotal` **before** `pricing.finalPrice`, so printing a reseller order in CRM (`OrderDetailPage.jsx` line 508) prints the **wholesale** total instead of the customer's final price unless `pricing.finalPrice` is prioritized when `isReseller` is true.
   - `TaxInvoiceView.jsx` line 106 contains a hardcoded fallback `'pay_U0pKurYXAzdw1u'` for `gatewayRef` when no gateway reference exists (instead of `'N/A'` or `'COD'`).
   - Neither `OrderDetailPage.jsx` nor `CustomerOrderDetailPage.jsx` passes `storeSettings` or `invoice` into `printOrderInvoice({ order })`, so Store GSTIN/Address/Invoice No fall back to defaults.
5. **Duplicate CRM Download Actions:**
   - In `order.controller.js` (`getAdminInvoicePdf` and `downloadInvoice`), both `'INTERNAL'` and `'TAX'` hit the `else` branch and call `generateInternalInvoicePdf`, returning the **exact same PDF** under two different button labels (`Internal Invoice` and `Tax Invoice (GST)`).
6. **Multi-Page Pagination:**
   - `invoicePdf.js` uses fixed `currentY += 26` loops and a fixed `footerY = 740` with **no page-break checks** (`doc.addPage()`) and **no repeatable table headers** if an order has many line items.

---

## 3. Proposed Master Design Specification

Aligned strictly to `YOUNORA — Luxury Indian Haute Couture.pdf`:

- **Page & Typography:**
  - **Size:** A4 Portrait (`595.28 × 841.89 pt` / `210 × 297 mm`), `10–12mm` margins.
  - **Palette:** Pure white (`#FFFFFF`) background; black (`#000000` / `#0F172A`) primary text, dark-grey (`#475569` / `#64748B`) secondary labels, `#000000` solid table header & grand total bar, minimal `0.5pt–1pt` `#CBD5E1` / `#E2E8F0` borders (removing heavy decorative colors so print and PDF look crisp and identical).
  - **Font Hierarchy:** Clean sans-serif (`Helvetica` / system sans) with `font-variant-numeric: tabular-nums` / right-aligned numeric columns; serif or bold uppercase brand title (`YOUNORA LUXURY ATELIER`).
- **10-Section Layout Structure (Identical Across All Invoice Types):**
  1. **Header:** Left: circular YOUNORA monogram logo, company name, tagline, GSTIN, State Code, full registered address, email. Right: Document title + subtitle (`TAX INVOICE` / `RETAIL INVOICE` / `INTERNAL ORDER INVOICE`) and bordered metadata box (`Invoice No`, `Invoice Date`, `Order No`, `Place of Supply`, optional `Dispatched Via`).
  2. **Two-Column Address Block:** `BILLED TO (BUYER DETAILS)` and `SHIPPED TO (DELIVERY ADDRESS)` in equal-width bordered boxes (for `RESELLING` where buyer = recipient, both show customer/recipient details or billing/shipping without exposing reseller personal wholesale details).
  3. **Product Table:** Solid black header (`#`, `DESCRIPTION & SPECIFICATION`, `HSN`, `QTY`, `RATE (INR)`, `GST %`, `AMOUNT (INR)`), subtle alternating row or hairline dividers, item title + `Size | Color` subline.
  4. **Amount in Words:** `AMOUNT CHARGEABLE (IN WORDS): Rupees ... Only`.
  5. **Payment Details & Status:** `Method | Status | Gateway Ref` (using `'N/A'` when absent, never a hardcoded payment ID).
  6. **Terms & Conditions:** 3 concise numbered atelier care, 7-day return, and jurisdiction clauses.
  7. **Tax & Charges Breakdown (Right Column):** `Taxable Value`, `CGST` + `SGST` (intra-state) or `IGST` (inter-state), `Discount` (if `> 0`), `Shipping & Handling` (`FREE (Complimentary)` or fee).
  8. **Prominent Grand Total Bar:** Full-width black bar inside right summary (`GRAND TOTAL: INR X,XXX.XX`).
  9. **Amount Paid & Balance Due:** Aligned right below Grand Total bar.
  10. **Footer:** Left: `"This is an authentic computer generated luxury tax invoice issued under Information Technology Act, 2000. No physical signature is required."` Right: `"For <ISSUER NAME>"` + `"Master Couturier / Authorized Signatory"` (or reseller business name when `senderNameEnabled` is active on `RESELLING` invoices).

---

## 4. Field-by-Field Invoice Data Mapping

| Section / Field | Source (Integer Paise / DB Field) | Notes |
|---|---|---|
| **Issuer Name** | `RESELLING` + `senderNameEnabled`: `order.reselling.senderName` / reseller business name; else `settings.store.name` | Never leaks wholesale pricing. |
| **Store GSTIN / State / Address / Email** | `settings.store.{gstin, stateCode, address, email}` | Single source of truth from `Settings`. |
| **Invoice No / Date** | `invoice.number`, `invoice.generatedAt` (fallback `order.createdAt`) | `INV/...` for `INTERNAL`/`TAX`, `RINV/...` for `RESELLING`. |
| **Place of Supply** | `shippingAddress.state` + `stateCode` | Drives CGST+SGST vs IGST display. |
| **Line Item Rate & Amount** | Normal/`INTERNAL`: `item.baseSellingPrice` / `item.sellingPrice` & `item.lineTotal`. `RESELLING`: `item.resalePrice` & `resalePrice * qty` | Unit Rate = tax-exclusive (`round(unitPrice / (1 + gstPercent/100))`) when GST-inclusive. |
| **Taxable / GST / Shipping / Discount** | `invoice.totals.{taxableAmount, cgst, sgst, igst, shippingFee, discount}` (fallback `order.pricing`) | No double taxation; `taxableAmount + totalGst === grandTotal` (adjusted for shipping/discount). |
| **Grand Total** | `INTERNAL`/`TAX`: `invoice.totals.grandTotal` / `order.pricing.grandTotal`. `RESELLING`: `invoice.totals.grandTotal` / `order.pricing.finalPrice` | Reconciles with Razorpay/COD customer payable amount. |
| **Amount Paid / Balance Due** | `RESELLING`: based on `grandTotal` (`finalPrice`) & `order.paidAmount` / `order.dueAmount`. `INTERNAL`: based on wholesale `grandTotal` | Prevents wholesale/final mismatch. |
| **Gateway Ref** | `order.payment.razorpayPaymentId \|\| order.payment.gatewayPaymentId \|\| 'N/A'` | Removes hardcoded `'pay_U0pKurYXAzdw1u'`. |

---

## 5. Tax Invoice vs Internal Invoice vs Reseller Invoice

| Dimension | **Tax Invoice (Customer / Official GST Copy)** | **Internal Invoice (Admin / Accounting Copy)** | **Reseller Invoice (`RESELLING` / Buyer Copy)** |
|---|---|---|---|
| **Who sees it?** | Normal customers (Storefront) & CRM Staff | Authorized CRM Staff ONLY (`resellers.view-sensitive` / `reselling-invoices.read` for reseller orders) | Reseller, End-Buyer, & CRM Staff |
| **DB `Invoice.type`** | `INTERNAL` (for normal orders) | `INTERNAL` (for reseller orders: wholesale accounting) | `RESELLING` (for reseller orders: retail buyer copy) |
| **Prices shown** | Customer selling price | Younora wholesale/realized price (`order.pricing.grandTotal`) | Customer final selling price (`order.pricing.finalPrice`) |
| **Privacy rules** | Standard customer copy (no supplier cost/batch) | May show Younora wholesale breakdown; **never** shown to end-buyer | **Strictly hides** wholesale base price, reseller margin, supplier cost, and FIFO batch |
| **Are all three necessary?** | **Yes for normal orders** (the customer's GST Tax Invoice). | **Yes for reseller orders** (Younora's internal wholesale GST accounting record vs retail copy). | **Yes for reseller orders** (white-labeled / retail price invoice forwarded to end-buyer). |

> **Key Simplification Insight:** For **normal (non-reseller) orders**, `INTERNAL` and `TAX` are literally the **same document** (`Invoice` with `type: 'INTERNAL'`). Having both `Internal Invoice` and `Tax Invoice (GST)` buttons in CRM is redundant and confusing. For **reseller orders**, there are genuinely **two** distinct financial documents: the **Internal Wholesale Tax Invoice** (staff-only) and the **Customer Retail Invoice (`RESELLING`)**.

---

## 6. Recommended CRM Invoice Actions

Simplify `OrderDetailPage.jsx` header actions from 4 buttons to **2 clear actions** (plus Packing Slip where applicable):

- **For Normal Orders (`!isReseller`):**
  1. `Print Tax Invoice` (renders unified template in print preview)
  2. `Download Tax Invoice (PDF)` (calls `TAX` / `INTERNAL` endpoint — removes duplicate `Internal Invoice` button)
- **For Reseller Orders (`isReseller`):**
  1. `Print Buyer Invoice` (renders unified `RESELLING` template at `finalPrice`)
  2. `Download Buyer Invoice (PDF)` (`RESELLING` PDF at `finalPrice`)
  3. `Download Internal Wholesale Invoice (PDF)` (shown **only** to staff with `resellers.view-sensitive` or `reselling-invoices.read` permission, clearly labeled as wholesale/internal)

---

## 7. Proposed Shared Renderer Architecture

To guarantee **100% visual parity** between Browser Print and Downloaded PDF across CRM and Storefront:

1. **Single View-Model Normalizer (`buildInvoiceViewModel({ order, invoice, type, storeSettings })`):**
   - A pure JS helper (in `@younora/shared-constants` or a shared module) that computes all display strings, paise amounts, tax splits, payment status, and privacy redactions in **one place** — used by both backend PDFKit and frontend `TaxInvoiceView`.
2. **Option A (Recommended — Zero New Dependencies, Fast & Deterministic):**
   - Keep **PDFKit** on the backend (`invoicePdf.js`) for server-side PDF downloads and **React `TaxInvoiceView.jsx`** on the frontend for instant browser print, **both driven by the exact same `buildInvoiceViewModel` contract and identical monochrome A4 layout tokens** (black `#000000` header/total bar, white background, identical column widths, identical 10 sections, identical strings).
   - *Why Option A over Puppeteer/HTML-to-PDF:* Adding headless Chromium/Puppeteer to the Node backend would violate `AGENTS.md` ("No new libraries without asking"), add ~300MB+ runtime weight, and risk Windows/container sandbox issues. Updating `invoicePdf.js` + `TaxInvoiceView.jsx` to share one view-model and identical visual spec achieves pixel-consistent output with zero new dependencies.
3. **Option B (Alternative — Server-Rendered Print HTML / PDF Preview):**
   - Have "Print Invoice" open the backend PDF endpoint (`inline`) in a hidden iframe or new tab and trigger `print()`.
   - *Trade-off:* Eliminates frontend template drift completely, though relies on browser PDF viewer print behavior (some mobile browsers download instead of opening print dialog). Keeping `TaxInvoiceView.jsx` + `buildInvoiceViewModel` avoids mobile print-dialog issues while keeping PDFKit and React in lockstep.

---

## 8. Multi-Page Printing & PDF Requirements

- **PDFKit (`invoicePdf.js`):**
  - Track `currentY` before each line item (`const rowHeight = 28; if (currentY + rowHeight > doc.page.height - 160) { doc.addPage(); drawTableHeader(); }`).
  - Extract `drawTableHeader(doc, y)` so multi-page invoices automatically repeat the black column header on page 2+.
  - Check remaining space before rendering the 10-section Summary + Terms + Footer block (`if (currentY + 190 > doc.page.height - 40) doc.addPage();`) so the totals and signatory never collide with or clip off the bottom of the page.
- **Browser Print (`TaxInvoiceView.jsx` / `printInvoice.js`):**
  - Use `thead { display: table-header-group; }` so HTML table headers repeat on every printed page.
  - Apply `break-inside: avoid; page-break-inside: avoid;` on table rows (`tr`), address cards, and the summary/footer block.
  - Set `@page { size: A4 portrait; margin: 10mm; }` consistently.

---

## 9. Implementation Phases & Regression Tests (After Approval)

- **Phase 2A — Shared View-Model & Data Fixes:**
  - Create shared invoice view-model helper; fix `TaxInvoiceView.jsx` reseller `finalPrice` priority and remove hardcoded `gatewayRef` fallback.
  - Pass `storeSettings` and `invoice` into `printOrderInvoice` from CRM & Storefront.
- **Phase 2B — Unified Monochrome A4 Master Template (`invoicePdf.js` + `TaxInvoiceView.jsx`):**
  - Unify `generateInternalInvoicePdf` and `generateResellingInvoicePdf` into one parameterized master PDF builder matching the reference PDF, with multi-page table header repetition and page-break guards.
  - Align `TaxInvoiceView.jsx` CSS to pure monochrome black/dark-grey A4 portrait.
- **Phase 2C — CRM Action Cleanup:**
  - Deduplicate `Internal Invoice` / `Tax Invoice (GST)` buttons in `OrderDetailPage.jsx` based on `!isReseller` vs `isReseller` + RBAC permission.
- **Regression Tests:**
  - Normal online & COD orders (intra-state CGST+SGST, inter-state IGST, shipping, coupon discount).
  - Reseller `RESELLING` vs `INTERNAL` PDF generation (`YNR-2611-00059`, `YNR-2611-00063`, `YNR-2611-00067`) verifying zero leak of wholesale/margin/batch/cost on `RESELLING` and exact `finalPrice` reconciliation.
  - Multi-page order (15+ line items) PDF generation verifying no overflow/overlap.
  - Storefront `TaxInvoiceView` unit tests for reseller vs normal order rendering and absent `gatewayRef`.

---

## 10. Risks & Mitigations

1. **GST Calculation & Rounding Drift:**
   - *Risk:* Recomputing GST from line items during PDF generation could differ by ₹0.01 from persisted `invoice.totals`.
   - *Mitigation:* Always read persisted `invoice.totals` first (`taxableAmount`, `cgst`, `sgst`, `igst`, `grandTotal`) and only fall back to `order.pricing` when no `Invoice` doc exists.
2. **Reseller Privacy Leakage:**
   - *Risk:* Unifying the template could accidentally render `baseSellingPrice`, `marginTotal`, or `batchNo` on `RESELLING` invoices.
   - *Mitigation:* Enforce strict mode flags (`type === 'RESELLING'` -> `hideWholesaleAndBatch = true`) inside `buildInvoiceViewModel` and assert absence of wholesale/batch strings in automated PDF tests.
3. **Payment Reconciliation:**
   - *Risk:* Reseller `INTERNAL` invoice shows wholesale `grandTotal` while `order.paidAmount` reflects customer `finalPrice` (under full-payment reseller model).
   - *Mitigation:* Clearly scope `Amount Paid` / `Balance Due` on `RESELLING` buyer invoices to customer `finalPrice`, and keep `INTERNAL` accounting invoices aligned with wholesale `grandTotal`.
4. **Historical Invoices:**
   - *Risk:* Older orders without `Invoice` records or with `totals.grandTotal === 0` fall back to `order.pricing`.
   - *Mitigation:* Dynamic fallback in `buildInvoiceViewModel` + existing idempotent `reconcileZeroResellingInvoices` helper without mutating historical `order` or `payment` records.
