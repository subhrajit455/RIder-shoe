# Younora Haute Couture — Production Go-Live & Launch Checklist

> Master operational verification guide, production environment hardening, security protocols, and pre-launch smoke test procedures for the **Younora** luxury fashion e-commerce ecosystem.

---

## 1. Production Secrets & Environment Configuration

Ensure that no development or temporary test secrets are carried over into production.

| Component | Production Configuration Key | Verification Criterion |
|---|---|---|
| **MongoDB Atlas** | `MONGODB_URI` | Multi-node Replica Set (M10+) with TLS enabled, replica transactions active. |
| **JWT Secrets** | `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET` | Cryptographically random strings (min 64 chars); separate keys for Admin vs Customer. |
| **Razorpay Live** | `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET` | Live credentials issued after business KYC approval on Razorpay Dashboard. |
| **Razorpay Webhooks** | `RAZORPAY_WEBHOOK_SECRET` | Matches the secret configured on the Razorpay webhook endpoint (`/api/v1/payments/razorpay/webhook`). |
| **Bigship Production** | `BIGSHIP_API_KEY`, `BIGSHIP_CLIENT_ID` | Live carrier API account with active courier wallet balance and pickup address verified. |
| **Cloudinary Production**| `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | Dedicated production Cloudinary bucket with auto-optimization (f_auto, q_auto). |
| **Transactional Mail**| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS` | Production transactional email provider (SendGrid, Postmark, AWS SES) with SPF & DKIM configured. |

---

## 2. Infrastructure, Security & Compliance Verification

- [ ] **SSL / TLS Certificate:** Enforced HTTPS with HTTP Strict Transport Security (`HSTS`) enabled on Cloudflare / Edge CDN.
- [ ] **Content Security Policy (CSP):** Helmet configured with sanctioned origins:
  - Scripts: `'self'`, `https://checkout.razorpay.com`
  - Frames: `https://api.razorpay.com`
  - Images: `'self'`, `data:`, `https://res.cloudinary.com`
- [ ] **CORS Origin Whitelist:** Restricted strictly to registered production origins:
  - Customer Storefront: `https://younora.com`, `https://www.younora.com`
  - Administrative CRM: `https://admin.younora.com`
- [ ] **Paise Currency Integrity (Rule 7):** All pricing, discounts, shipping fees, tax amounts, and reseller wallet balances computed and stored as integer paise ($1\text{ Rupee} = 100\text{ paise}$).
- [ ] **Reseller Data Confidentiality:** Supplier cost prices redacted from public API outputs; reseller payout details encrypted at rest using AES-256.
- [ ] **Statutory GST Invoicing:** Generated invoices include GSTIN (`07AAAAA0000A1Z5`), HSN codes (`6204`), state code (`07`), and SGST/CGST breakdown.
- [ ] **Rate Limiting Protection:** Active rate limits on `/api/v1/auth/*`, `/api/v1/checkout/*`, `/api/v1/store/batch/*`, and `/api/v1/webhooks/*`.

---

## 3. SEO, Metadata & Discoverability Checklist

- [ ] **Robots.txt:** Deployed at `https://younora.com/robots.txt` allowing public indexing while disallowing `/account/`, `/reseller/`, `/checkout`, and `/api/`.
- [ ] **Sitemap.xml:** Deployed at `https://younora.com/sitemap.xml` mapping canonical homepage, catalog, categories, and editorial CMS routes.
- [ ] **Structured Data (JSON-LD):**
  - Schema.org `Organization` metadata with brand name, logo, contact points, and social profiles.
  - Schema.org `Product` metadata on all product detail pages with pricing, availability, and brand name.
  - Schema.org `BreadcrumbList` on catalog and product views.
- [ ] **OpenGraph & Twitter Card Tags:** Live dynamic meta tags for WhatsApp, Instagram, and social shares with luxury garment previews.

---

## 4. Accessibility (WCAG AA) & UX Standards

- [ ] **Color Contrast:** All text elements (Antique Gold `#D4AF37`, Ochre `#9A6700`, Royal Navy `#001244`) achieve WCAG AA compliance (4.5:1 ratio for normal text, 3:1 for large headings).
- [ ] **Keyboard Navigation:**
  - Accessible "Skip to main content" link present at top of layout.
  - Focusable interactive elements feature clear visible focus states (`focus-visible:ring-2`).
- [ ] **Component States:** All asynchronous screens implement Loading (Skeleton), Error, Empty, and Success states.
- [ ] **Responsive Fluidity:** Seamless layout on mobile viewports (375px+), tablets (768px+), and wide desktop displays (1440px+).

---

## 5. End-to-End Soft-Launch Smoke Journey

Execute this end-to-end verification sequence before opening public traffic:

1. **Catalog Browsing:**
   - Navigate to `/products`, apply filters for fabric (`Chanderi Silk`) and color, and verify URL query persistence.
2. **Batch Lineage Authenticity:**
   - Navigate to `/batches`, search test batch `YNR-2611-WMN-0001`, and verify loom location and artisan certification.
3. **Shopping Bag & Free Shipping Threshold:**
   - Add garment to cart, verify free shipping progress bar transitions to complimentary dispatch when cart reaches ₹5,000.
4. **Reseller Margin Calculation:**
   - Toggle YES on the Reselling Sheet, input customer collection price, and verify live margin calculation and wholesale redaction guarantee.
5. **Checkout & Pincode Check:**
   - Enter Indian pincode (`400050`), verify live Bigship courier serviceability, and test prepaid discount card vs COD.
6. **Order Placement & Invoice Generation:**
   - Place order, verify redirect to `/order-success/:orderNo`, and download official GST Tax Invoice PDF.
7. **Customer Order Detail & Reviews:**
   - Open `/account/orders/:orderNo`, view live tracking journey, and submit verified 5-star product review.
8. **Reseller Commission & Payout:**
   - Open `/reseller/wallet`, verify pending margin ledger record, and test payout request modal with ₹500 minimum threshold validation.
9. **Concierge Returns:**
   - Visit `/returns?orderNo=...`, submit return/exchange request, and verify concierge inbox confirmation.

---

## 6. Disaster Recovery & Rollback Protocols

- **Database Backup:** Ensure Atlas automated hourly snapshots are enabled with 7-day retention.
- **Rollback Procedure:** In the event of a critical deployment failure:
  ```bash
  # Rollback backend deployment
  docker rollback younora-api:previous
  # Rollback static hosting (Vercel / Netlify)
  vercel rollback
  ```
- **Operational Hotline:** Senior technical escalations routed to `ops@younora.com`.

