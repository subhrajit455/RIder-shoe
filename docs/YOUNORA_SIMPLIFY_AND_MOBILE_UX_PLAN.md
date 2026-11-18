# YOUNORA — Simplify the Existing Codebase
## Simple CRM + Mobile-First Dynamic Storefront (Transformation Plan)

| | |
|---|---|
| **Goal** | Turn the existing `younora-main` monorepo into (1) a **simple, easy CRM** and (2) a **mobile-first, fully dynamic storefront** — **without rewriting** |
| **Codebase** | `younora-main` (backend ~54k lines, CRM ~27k, storefront ~15k, 61 backend test files) |
| **Replaces** | The "greenfield" phase order in `YOUNORA_V2_Master_Phasewise_Implementation_Plan.md` (see §2) |
| **Keeps from earlier plans** | `YOUNORA_V2_SCOPE_REUSE_PLAN.md` (requirements), `YOUNORA_RESELLER_FEATURE_PLAN.md` (checkout margin rules) |
| **Doc version** | 3.0 — 17 Nov 2026 |

> **Audit note:** everything in §1 comes from reading the code (static review). I could **not** run the tests or builds here (no network / `npm install`). Run the baseline in Phase S0 before trusting any "done" claim in the old sign-off docs.

---

## 1. Where the codebase stands today (audit)

### 1.1 What is already good (keep)
- Monorepo: `apps/backend` (Express 5 + Mongoose), `apps/crm` (Vite + React), `apps/storefront` (Vite + React), `packages/shared-constants`, `packages/shared-ui`.
- Backend modules: auth, users, catalog (products/variants/size charts/taxonomy), cart, wishlist, pricing, checkout, orders (+ invoice PDF), payments (Razorpay), shipping, reviews, manual returns, cms (banners/home sections/pages/enquiry), dashboard, reports, notifications (in-app + Socket.IO), settings, audit, reselling.
- 61 test files (~19k lines), OpenAPI + Postman, runbooks, CI-style docs, security hardening notes.
- Storefront Home already loads banners / home sections / products from the API (not hard-coded). Cart drawer, size chart modal, wishlist, account pages, reseller portal exist.
- CRM already has a mobile drawer sidebar (md breakpoint) and many pages.

### 1.2 What makes it feel "heavy" (the problems you described)
| # | Finding | Evidence |
|---|---------|----------|
| 1 | **30 sidebar items** with fancy labels ("Batch Lineage", "Movement Ledger", "Patron Enquiries", "Programme Settings", "Business Statements", "Audit Ledger", "Design Showcase") | `apps/crm/src/components/layout/Sidebar.jsx` (nav array) |
| 2 | **Inventory is a mini-ERP:** batches, FIFO allocation, movement ledger, receive stock, adjustments (~2.6k backend lines, 6 CRM pages) | `modules/inventory`, `crm/pages/inventory/*` |
| 3 | **Batch engine is wired into checkout and order cancel/restore** (`allocations` in `checkout.service.js`, `order.service.js`, `payment.service.js`, `manualReturn.service.js`, invoice PDF) — so it cannot simply be deleted | grep results |
| 4 | **`batchNo` is on color options and variants, not a unique product-level code**; storefront has a separate **Batch Lookup** modal + page | `product.model.js` (color schema), `variant.model.js`, `storefront/components/batch/*`, `BatchLookupPage.jsx` |
| 5 | **Reseller is large:** wallet ledger, payouts, encrypted KYC, trade invoices, share links with per-unit margin **and** a checkout "Reselling" sheet (~2.5k backend lines, 5 CRM pages) | `modules/reselling`, `crm/pages/resellers/*`, `ResellingSheet.jsx` |
| 6 | **Shipping is Bigship-API-first** (create-shipment job, provider adapter); manual AWB exists only as an *override* | `modules/shipping`, `adminOrder.routes.js` (`/shipment/manual-awb`) |
| 7 | **Reviews allow up to 5 photos** (you want stars + comment only) | `reviews/review.validation.js` |
| 8 | **No paid/due amounts or payment history on orders** — only `payment.status` (PENDING/PAID/COD_PENDING/…); admin manual order offers only COD or ONLINE | `order.model.js`, `ManualOrderPage.jsx` |
| 9 | **No "admin adds customer with temporary password"** route found | `users.routes.js` |
| 10 | **Brand colors don't match the logo:** code uses navy `#001244` + gold `#D4AF37` and the tagline "Haute Couture"; the logo is black/espresso + gold + orange, tagline "Luxury Fashion" | `MobileNav.jsx`, CRM `ynr-navy-*` tokens |
| 11 | **Mobile UX is basic:** left drawer menu only (no bottom tab bar); CRM lists are mostly `<table>`; many CRM pages are 600–1500 lines | `MobileNav.jsx`, `crm/pages/*` |
| 12 | Dev-only pages in production nav (`DesignShowcase`) | `Sidebar.jsx`, both apps |
| 13 | Storefront is a **Vite SPA** (not Next.js) → weaker SEO/link previews for shared product links | `apps/storefront` |
| 14 | In-app notifications exist (Socket.IO) but **no Web Push dependency** is installed | backend `package.json` |

### 1.3 Decision: transform, don't restart
Restarting would throw away ~19k lines of tests and working checkout/payment/order logic. The plan below is a **"diet + polish"**: hide first, fix gaps, redesign the screens, delete dead code last.

---

## 2. How to use the uploaded `YOUNORA_V2_Master_Phasewise_Implementation_Plan.md`

That file is a **greenfield** plan (18 phases, "audit GreenTree → build everything"). Your codebase already contains most of it, so **do not run its phases in order.** Use it as the **requirements spec**, and run the phases in §8 of this file.

| Uploaded plan phase | Status in `younora-main` | What we do now |
|---|---|---|
| P0 Green Tree audit | Done in this chat (see `YOUNORA_V2_SCOPE_REUSE_PLAN.md` §1) | Skip |
| P1 Architecture/DB | Exists | Add only the small schema changes in §5 |
| P2 Auth + customers | Exists | Add admin "add customer + temp password" (S4) |
| P3 Categories/attributes/size/color | Exists (large `TaxonomyPage`) | Simplify UI (S3) |
| P4 Product/variant/inventory | Exists, over-built | Product-level batch no., hide batch engine (S3) |
| P5 Storefront | Exists | Mobile-first redesign (S8) |
| P6 Cart/wishlist/checkout | Exists | Mobile checkout steps (S8c) |
| P7 Orders/admin orders/invoices | Exists | Paid/due + payments history (S4) |
| P8 Razorpay | Exists | Verify with tests only (S0) |
| P9 Bigship | Exists API-first | Manual AWB panel first (S5) |
| P10 Reviews + returns | Exists | Remove photos, simplify (S6) |
| P11 Reseller | Exists, large | Trim + flag (S7) |
| P12 Homepage CMS | Exists | Simplify CRM screen (S2/S8) |
| P13 Search/filters/SEO | Partly | Search by name + batch no. + SKU (S3), SEO notes (S8) |
| P14 Dashboard/reports | Exists | Green-Tree-style dashboard (S2) |
| P15–P18 Security/test/deploy/docs | Mostly exists | Regression + launch checklist (S10) |

### 2.1 Conflicts between the uploaded plan and our decisions
| Topic | Uploaded plan | Our decision (use this) |
|---|---|---|
| Product code | `productCode` like `GT-TS-000123`, plus SKU per variant | Same idea. Store as **`batchNo`** (client's word) on the **product**, unique, searchable; keep `sku` per variant. Avoid renaming across the codebase |
| Reseller | Reseller price + link attribution + commission | Our Meesho-style rule: **margin added at checkout, final price on invoice**. Existing code also has share links — keep only what the client confirms (S7) |
| Returns | Return system | **Phone-call returns**, admin creates a record (already close: `manualReturns`) |
| Reviews | Moderated | **Stars + comment only**, no photos |
| Email/SMS "reuse Green Tree" | Reuse | Customer messages go through **in-app notifications**; SMS only if the client keeps OTP (decide) |
| Deep links / smart links / app wrapper | Included | **Out of scope for now** (keep normal web product URLs) |

---

## 3. Target: "Simple CRM" principles

1. **One page = one job.** List page (search + 2–3 filters + table/cards) → detail page or drawer → one primary button.
2. **Plain words only.** No "Ledger", "Lineage", "Programme", "Patron", "Statements". Use: Products, Stock, Orders, Customers, Reports.
3. **Max ~16 sidebar items.** Anything advanced lives *inside* a page as a tab or under Settings.
4. **Same IA as Green Tree**, because staff already know it.
5. **Defaults over options.** Auto-generate order/invoice/SKU numbers, auto-fill prices, remember last-used values.
6. **Mobile-usable CRM.** The owner will use it from a phone: card lists under 768px, large tap targets, no horizontal-scroll tables for primary screens.
7. **Hide, don't delete (first).** Hidden features sit behind a feature flag until tests confirm nothing depends on them.

### 3.1 New CRM sidebar (30 → 16)
| New label | Replaces (current labels) | Notes |
|---|---|---|
| **Dashboard** | Dashboard | 4 cards (Products, Orders, Customers, Revenue) + Recent Orders + Low Stock + Pending Reviews (like Green Tree) |
| **Products** | Products & Matrix, Low Stock Alerts, (stock actions) | Stock is edited **inside the product** (variant table); "Low stock" is a filter |
| **Categories & Sizes** | Taxonomy & Sizes | Tabs: Categories · Sub-categories · Size Charts · Colors/Sizes lists |
| **Orders** | Orders & Payments, Bigship Shipping | One page. Shipping is a panel inside order detail. List filter: Website / Admin-created |
| **Create Order** | (Manual order) | The Green Tree "Invoice" flow: pick/add customer → items → payment (paid/due) → invoice |
| **Customers** | Customer Registry | Includes **+ Add Customer** (temp password) |
| **Carts** | Customer Carts | Read-only list + "Call customer" |
| **Wishlists** | Customer Wishlists | Read-only list |
| **Returns** | Manual Returns | Phone-based records |
| **Reviews** | Product Reviews | Approve / Hide / Delete |
| **Resellers** *(flag)* | Reseller Accounts, Payout Requests, Reselling Orders, Trade Invoices, Programme Settings | Collapsed to one page with tabs; hidden until enabled |
| **Coupons** | Coupons & Promos | |
| **Home Page** | Promotional Banners, Homepage Builder | One page: Hero slides · Category tiles · Sections |
| **Pages** | Static Pages | |
| **Enquiries** | Patron Enquiries | |
| **Settings** | Platform Settings, Staff Management, Business Statements (reports), Audit Ledger | Tabs: Store · Payments (COD on/off, Razorpay status) · Tax & Shipping Charge · Staff · Reports · Activity Log |
| *(removed)* | Receive Stock, Stock Adjustments, Movement Ledger, Batch Lineage, Design Showcase | Hidden/dev-only (see §4) |

---

## 4. Backend actions (module by module)

| Module | Action | Detail |
|---|---|---|
| **catalog / product** | **Change** | Add **product-level `batchNo`** (unique, trimmed, uppercase, indexed). Stop requiring color/variant `batchNo` in the form; keep fields for backward compatibility. Keep `sku` per variant. Text search must include `name`, `batchNo`, `sku`, `brand`, tags (**verify** current search, then add) |
| **inventory** | **Hide, auto-manage** | Keep the engine (checkout/cancel/return depend on `allocations`). Add a service `ensureAutoBatch(product)` so each product has **one automatic batch** named from its `batchNo`; "Stock" in the product form adjusts that batch. Remove Receive/Adjust/Ledger/Lineage from CRM. Optional: keep movement records for audit but no UI |
| **orders** | **Add** | `payments[]` history (`amount, mode, reference, at, by, note`), `paidAmount`, `dueAmount`; extend `payment.status` with `PARTIALLY_PAID`; admin endpoint `POST /admin/orders/:orderNo/payments`; payment modes `CASH, UPI, BANK, CARD, RAZORPAY`. `due = grandTotal − paidAmount` (never negative) |
| **orders (admin create)** | **Extend** | `/admin/orders/manual` accepts `paidAmount`, `paymentMode`, optional `customer` inline create; returns invoice link; audit log if admin edits price |
| **users** | **Add** | `POST /admin/customers` (mobile, name, email?, address?) → generates temporary password, stores hash, `mustChangePassword=true`, returns plain password **once**; login forces change |
| **shipping** | **Simplify** | Primary: `PUT /admin/orders/:orderNo/shipment/manual-awb` (courier, AWB, tracking URL, shipped date) + status update. Keep Bigship provider behind `settings.shipping.autoBook` (default **off**). Customer notified in-app when Shipped/Delivered |
| **reviews** | **Simplify** | Remove `photos` from create/update validation and UI; keep moderation (Pending/Visible/Hidden); stars + comment |
| **manualReturns** | **Keep, polish** | Admin-only creation after phone call; fields: reason, call note, refund amount/mode, restock yes/no, status. Customer side shows only "Call us to return" (phone from settings) |
| **reselling** | **Trim behind flag** | `settings.features.reseller=false` by default. Keep checkout margin (Meesho rule). Share links, wallet, payouts, trade invoices stay in code but unreachable from UI until the client confirms (S7) |
| **cms** | **Keep** | Slides/banners, home sections, pages, enquiries. Add `mobileImage` to banners if missing |
| **notifications** | **Keep** | In-app + Socket.IO. Web Push = optional later phase (S11) |
| **reports / audit / dashboard** | **Simplify UI** | Keep APIs. One Reports tab (Sales, GST, Stock, Returns) and one Activity Log tab under Settings. Dashboard endpoint matches Green Tree cards |
| **settings** | **Add flags** | `features: { reseller, autoShipping, webPush }`, `store.returnPhone`, `store.tagline`, `trustStrip[]`, `freeShippingAbove`, COD toggle (exists) |

### 4.1 Schema/migration notes
- Add fields with safe defaults; **no destructive migrations**.
- `batchNo` backfill script: for each product without one, generate `YNR-<YYMM>-<seq>` (admin can edit) — must be unique.
- Orders created before this change: `paidAmount` = `grandTotal` when `payment.status=PAID`, else 0; `dueAmount` accordingly.
- Keep old API response shapes; add new fields (additive only), as `AGENTS.md` already requires.

---

## 5. Data/API additions (summary)

| Add | Where | Notes |
|---|---|---|
| `product.batchNo` (unique) | Product model + validation + form + search + invoice line + order item snapshot | One global product code |
| `order.payments[]`, `paidAmount`, `dueAmount`, `PARTIALLY_PAID` | Order model/service/PDF/CRM/customer order page | Invoice shows Paid/Due |
| `POST /admin/orders/:orderNo/payments` | orders | Add a payment entry |
| `POST /admin/customers` (+ `mustChangePassword`) | users/auth | Temp password flow |
| `settings.features.*`, `settings.store.returnPhone/tagline/trustStrip` | settings | Dynamic storefront text |
| `GET /store/search` includes batchNo/SKU | catalog | No separate batch search |

---

## 6. CRM UX spec (screen by screen)

### 6.1 Global patterns
- **Top bar:** page title, global search (customers by mobile/name, orders by number, products by name/batch no.), notifications bell, profile.
- **List pages:** search box + max 3 filters (status, date, source) in a collapsible "Filters" row; **table ≥ 768px, cards < 768px**; pagination "Load more".
- **Forms:** single column on mobile, sticky bottom "Save" bar, inline validation, unsaved-changes warning.
- **Confirmations:** only for destructive/irreversible actions (cancel order, delete).
- **Empty/loading/error states** on every page (skeletons, friendly text).
- **Status chips** with fixed colors: Pending (amber) · Processing (blue) · Shipped (indigo) · Delivered (green) · Cancelled (red).

### 6.2 Dashboard (Green Tree layout)
Cards: **Products · Orders · Customers · Revenue** (tap = go to list). Below: **Recent Orders** (Order No, Customer, Date, Items, Amount, Status, View) · **Low Stock** (top 5) · **Pending Reviews** count · **Open Returns** count.

### 6.3 Products
- **List:** image, name, **Batch No.**, category, price range, total stock, active toggle, Edit. Search by name/batch/SKU. Filters: category, status, low stock.
- **Form (single page, collapsible sections, in this order):**
  1. **Basic:** name, Batch No. (live uniqueness check), brand, short/full description
  2. **Category:** audience → category → sub-category
  3. **Garment details:** fabric, fit, pattern, occasion, sleeve, neck, length, care, model info, country of origin, manufacturer details *(see field list in `YOUNORA_V2_SCOPE_REUSE_PLAN.md` §5)*
  4. **Colors & Sizes:** choose color chips + size chips → **auto-generate rows**; per row: MRP, selling price, stock (+ "apply to all"); images **per color**
  5. **Size chart:** Use global chart / Custom / None
  6. **Tax & shipping:** HSN, GST %, weight/dimensions
  7. **Publish:** Active, Featured, New arrival, Resell allowed
- **Stock:** editable in the variant table ("+ Add stock" / "Set stock"); no separate stock pages.

### 6.4 Create Order (Green Tree "Invoice")
Step flow on one scrolling page (mobile friendly):
1. **Customer:** search by mobile → select, or "Add new" (name + mobile + address; temp password created in the background).
2. **Items:** search by name/batch no./SKU → pick color + size → qty. Price pre-filled; admin can edit (audit-logged). Totals update live.
3. **Charges:** discount, shipping, tax (auto, editable).
4. **Payment:** mode (Cash/UPI/Bank/COD), **Paid now** → shows **Due** instantly.
5. **Create & download invoice** (PDF with batch no., paid, due, amount in words).

### 6.5 Orders
- **List:** Order No, Customer, Date, Items, Amount, **Paid / Due**, Status, Source chip (Website/Admin), View. Filters: status, source, date.
- **Detail (top to bottom):** header (status chip + primary action) → customer & address → items (image, name, **batch no.**, color, size, qty, price) → **Payment box** (total, paid, due, history, "Add payment") → **Shipping box** (courier, AWB, tracking link, status, "Mark shipped/delivered") → timeline → invoice button → Cancel (with reason).

### 6.6 Customers / Carts / Wishlists
- **Customers:** list (name, mobile, orders, total spent) + **Add Customer** + detail (orders, addresses, reset temp password).
- **Carts / Wishlists:** read-only lists grouped by customer, with a "Call" button (`tel:`) and product thumbnails.

### 6.7 Returns, Reviews, Resellers
- **Returns:** "New return" from an order after a phone call → items, reason, call note → status flow (Requested → Approved/Rejected → Received → Refunded/Closed), refund amount/mode, restock toggle.
- **Reviews:** list with stars, comment, product, customer; actions Show/Hide/Delete; filter Pending/Visible/Hidden.
- **Resellers (flag):** one page, tabs: Resellers · Margin report · Settings. Hidden until enabled.

### 6.8 Home Page & Settings
- **Home Page:** tabs *Hero slides* (image, mobile image, title, subtitle, button text/link, order, active), *Category tiles* (image, title, link), *Sections* (New Arrivals, Featured, Best Sellers — toggles + titles), *Trust strip* (4 editable items: icon, title, text). Live mobile preview optional.
- **Settings tabs:** Store info · **Payments** (COD on/off, Razorpay connected? status) · **Tax & Shipping charge** (GST, flat/pincode charge, free shipping above) · **Return info** (phone, policy text) · Staff (Admin/Staff + simple presets: *Full access*, *Orders & Customers only*, *Products only*) · Reports · Activity Log.

### 6.9 Plain-words glossary (rename in UI strings)
| Old | New |
|---|---|
| Products & Matrix | Products |
| Taxonomy & Sizes | Categories & Sizes |
| Batch Lineage / Movement Ledger | *(hidden)* |
| Orders & Payments | Orders |
| Customer Registry | Customers |
| Manual Returns | Returns |
| Patron Enquiries | Enquiries |
| Promotional Banners + Homepage Builder | Home Page |
| Platform Settings | Settings |
| Business Statements | Reports |
| Audit Ledger | Activity Log |
| Programme Settings / Trade Invoices | *(inside Resellers, hidden)* |

---

## 7. Storefront UX spec — mobile first, fully dynamic

### 7.1 Brand tokens (single source of truth)
Replace hard-coded `#001244` / `#D4AF37` and `ynr-navy-*` with tokens that match the logo (change in **one** Tailwind/CSS tokens file; both apps import it):

| Token | Hex | Use |
|---|---|---|
| `--ynr-onyx` | `#0B0705` | Header/footer/hero overlay |
| `--ynr-espresso` | `#1A100B` | Dark surfaces, CRM sidebar, primary button text on gold |
| `--ynr-gold-500` / `-300` / `-700` | `#D9A441` / `#F2CF85` / `#B07D2A` | Accent, buttons, links |
| `--ynr-amber-500` | `#E8731A` | Sale badge, highlights |
| `--ynr-ivory` / `--ynr-cream` / `--ynr-sand` | `#F8F1E4` / `#EFE4D0` / `#E7DCC8` | Backgrounds, dividers |
| Success / Warning / Danger / Info | `#2E7D4F` / `#D98E04` / `#B3261E` / `#2F6F8F` | Status |

Fonts: **Cormorant Garamond** (headings) + **Inter** (body). Tagline "Luxury Fashion" comes from settings, not code. `[CONFIRM]` — if the client prefers the current navy look, only the token file changes.

### 7.2 Mobile app shell
- **Top bar:** logo (left), search icon, cart icon with count. Height 56px, sticky.
- **Bottom tab bar (new, < 1024px):** Home · Shop/Categories · Search · Wishlist · Account (cart stays in top bar). 56px, thumb-friendly, hides while typing.
- **Left drawer** only for secondary links (Pages, Contact, Return info).
- **Search overlay:** full-screen, recent searches, suggestions (name, batch no., SKU), tap-to-product.
- **Touch targets ≥ 44px**, body text ≥ 16px in inputs (prevents iOS zoom).

### 7.3 Home (Luxora structure → dynamic blocks)
Order on mobile: **Hero slider** (swipe, dots, CTA) → **Trust strip** (2×2 on mobile; editable text; "Easy returns — call to request") → **Category tiles** (2-column mosaic) → **New Arrivals** (tabs All/Women/Men/Kids → horizontal swipe rail, "View all") → **Featured** → **Best Sellers** → **Reviews/Social proof (optional)** → Footer.
Every block reads from `GET /store/home` / banners / products; blocks with no data **do not render** (no empty headings).

### 7.4 Product list
- 2-column grid on mobile, 3–4 on desktop. Card: image (aspect 3:4, lazy), NEW / −% badge, ♥ wishlist, name, price + struck MRP, color dots (max 4 + "+2").
- **Sticky bar:** *Sort* | *Filter* → both open **bottom sheets**. Filters: size, color, price, fabric, audience, in-stock; "Apply (N results)".
- **Infinite scroll or "Load more"** (keep scroll position on back).
- Skeleton cards while loading; friendly empty state.

### 7.5 Product page (conversion focus)
- **Swipeable gallery** (images switch with selected color), pinch/zoom, image count dots.
- Title, **price + MRP + % off**, rating summary (stars + count), **Batch No.** small text (searchable ID).
- **Color swatches** → **size chips** (out-of-stock disabled with strike; "Only 2 left" when low).
- **Size Guide** link → bottom sheet (product chart or global chart).
- **Pincode check** (delivery + COD availability from API).
- **Sticky bottom bar:** *Add to Bag* + *Buy Now* (+ wishlist). Hidden when keyboard open.
- Accordions: Details (garment fields), Care, Delivery & Returns ("**To return, call <phone>**" from settings), Reviews (stars + comment; "Write a review" for delivered buyers).
- Similar products rail.

### 7.6 Cart (Luxora)
- **Mobile:** cards (image, name, "Color | Size", qty stepper, price, remove); coupon field; summary (Items, Sub total, Shipping, Taxes, Coupon discount, Total); **sticky "Proceed to Checkout"** with total.
- **Desktop:** the Luxora table layout + Order Summary panel + Coupon + "Clear cart" + trust strip.
- All totals come from the cart API (server-calculated); no client price math.

### 7.7 Checkout (3 steps, like the Meesho reference)
1. **Address** (saved addresses, add new, pincode check) → 2. **Summary** (items, price details) → 3. **Payment** (COD if enabled / Pay Online with prepaid discount badge; **"Reselling the order?"** row for approved resellers → bottom sheet with Yes/No + final price + live margin).
Sticky footer = **payable now** + **Place Order**. Success page: order no., invoice, "Track order". Failure page: retry payment.

### 7.8 Account (mobile)
Orders list (status chips, Paid/Due), order detail with **tracking timeline + courier/AWB + tracking link**, invoice download, **return info ("Call us")**, wishlist, addresses, notifications, reviews, reseller area (only if approved).

### 7.9 Performance & quality targets
- Cloudinary transforms (`w_`, `f_auto`, `q_auto`) for every image size; `loading="lazy"`; explicit width/height to avoid layout shift.
- Route-level code splitting; image placeholders; no layout jump when fonts load.
- Lighthouse mobile target ≥ 85 (Perf), ≥ 90 (Accessibility/SEO) on Home/List/Product.
- SEO: `Seo.jsx` (title/description/OG per page); sitemap + product JSON-LD via backend or prerender. **If SEO/link previews matter** (WhatsApp/Instagram shares), plan a later move to Next.js or add prerendering `[CONFIRM]`.
- Remove: `BatchLookupModal`, `BatchLookupPage`, `openBatchModal` from `CartContext`/`MobileNav`/`Header`; `DesignShowcase` from production routes.

### 7.10 Dynamic data map (nothing hard-coded)
| UI block | Source |
|---|---|
| Logo, tagline, phone, free-shipping amount, trust strip text | `GET /store/settings` |
| Menu (Men/Women/Kids → categories) | `GET /store/menu` |
| Hero, tiles, sections | `GET /store/home`, banners endpoint |
| Product lists/rails, search, filters | `GET /store/products`, `/store/search` |
| Product page, size chart, reviews, pincode | `GET /store/products/:slug`, reviews endpoint, pincode endpoint |
| Cart, coupon, totals | cart endpoints |
| Checkout, payment options, COD flag, reseller rules | checkout preview + settings |
| Orders, tracking, invoice | orders endpoints |
Verify actual endpoint names in `docs/openapi.json` before coding; adapt names, not behaviour.

---

## 8. Phase plan (simplification program)

> Run **one phase at a time**: implement → run tests → manual check → sign-off note in `docs/phases/S<n>-signoff.md` → next. Create branch `simplify/S<n>` per phase.

| Phase | Name | Outcome |
|---|---|---|
| **S0** | Baseline & dependency audit | Tests/builds status known; batch/reseller/shipping dependencies mapped; safe-to-hide list |
| **S1** | Brand tokens & shared UI | Logo-matched palette/fonts in one tokens file; buttons, chips, cards, bottom sheet, tab bar components |
| **S2** | CRM navigation & labels | 16-item sidebar, plain labels, feature flags, dev pages removed, dashboard like Green Tree |
| **S3** | Product & stock simplification | Product-level `batchNo`, search by name/batch/SKU, auto-batch, simple product form, stock inside product |
| **S4** | Orders, payments & customers | Paid/due + payment history, Create Order page flow, admin add customer + temp password, invoice shows paid/due/batch |
| **S5** | Shipping simple | Manual AWB + courier panel + status; auto-booking behind flag |
| **S6** | Reviews & returns | Reviews without photos; phone-return records polished; customer "call to return" info |
| **S7** | Reseller trim | Flag-gated; one CRM page; decide share links vs checkout margin only |
| **S8a** | Storefront shell, Home, List | Bottom tab bar, search overlay, Luxora-style Home, list with sheets |
| **S8b** | Product page | Gallery, swatches, size chips, sticky bar, size guide, pincode, reviews |
| **S8c** | Cart, checkout, account | Mobile cart, 3-step checkout, orders/tracking pages |
| **S9** | CRM mobile responsiveness | Card lists under 768px for primary pages, sticky save bars |
| **S10** | Cleanup, regression, release | Remove dead code that tests prove unused, update OpenAPI/Postman, launch checklist |
| **S11** *(optional)* | Web Push, SEO/prerender | Browser push; Next.js/prerender decision |

### Phase details and acceptance

**S0 — Baseline & dependency audit** *(1–2 days)*
- Tasks: install, run `npm test` (backend), lint, builds for CRM/storefront; record failures; list every place batch allocation, reseller fields, Bigship job, and review photos are used; propose the hide/delete list.
- Acceptance: `docs/phases/S0-audit.md` with test results + dependency map; tag `before-simplify`.

**S1 — Brand tokens & shared UI** *(2–3 days)*
- Tasks: central tokens (CSS variables + Tailwind preset in `packages/shared-ui`); replace hard-coded colors (`#001244`, `#D4AF37`) and `ynr-navy-*`; add fonts; shared `BottomSheet`, `BottomTabBar`, `StatusChip`, `EmptyState`, `Skeleton`, `PageHeader`.
- Acceptance: no hard-coded brand hex left in apps; both apps visually consistent; contrast checked.

**S2 — CRM navigation & labels** *(2–3 days)*
- Tasks: rebuild nav array in `Sidebar.jsx` per §3.1; rename labels/titles/breadcrumbs per §6.9; merge Banners + Home Builder into **Home Page** tabs; Resellers hidden by flag; remove `DesignShowcase` route in production; dashboard cards/recent orders/low stock.
- Acceptance: ≤ 16 items; every old URL either redirects or is intentionally gone; role guards still work; tests/lint pass.

**S3 — Product & stock simplification** *(4–6 days)*
- Tasks: product-level `batchNo` (model, validation, form, uniqueness check endpoint, backfill script); search by name/batchNo/SKU (CRM + `/store/search`); `ensureAutoBatch`; product form per §6.3 with matrix generator; stock editing inside variant table; hide inventory pages; low stock as filter.
- Acceptance: creating a product with colors/sizes/stock works end-to-end; checkout/cancel/return stock tests still pass; searching a batch no. finds the product in CRM and storefront; no inventory pages in nav.

**S4 — Orders, payments & customers** *(5–7 days)*
- Tasks: `payments[]`, `paidAmount`, `dueAmount`, `PARTIALLY_PAID`; add-payment endpoint + UI; Create Order page per §6.4; invoice PDF shows batch no., paid, due, amount in words; `POST /admin/customers` + temp password + forced change; customer order page shows Paid/Due.
- Acceptance: partial payment flow correct (total/paid/due/status); invoice content verified; temp password works once then forces change; audit entry on edited prices.

**S5 — Shipping simple** *(2–3 days)*
- Tasks: shipping panel in order detail (courier dropdown + free text, AWB, tracking URL, shipped date, status buttons); `autoBook` flag default off; in-app notification to customer on Shipped/Delivered; hide standalone Shipments page (or keep as a tab).
- Acceptance: cannot mark Shipped without courier + AWB; customer sees courier/AWB; Bigship code untouched when flag off.

**S6 — Reviews & returns** *(2–3 days)*
- Tasks: drop review photos (API + UI); review list actions (Show/Hide/Delete); returns screens per §6.7; storefront "call to return" block fed from settings.
- Acceptance: review create with `photos` is ignored/rejected per decision; hidden reviews excluded from public and rating; return flow restocks when chosen.

**S7 — Reseller trim** *(2–3 days)*
- Tasks: flag `features.reseller`; collapse CRM pages to one; hide customer reseller area when off; decide (with client) whether **share links** stay; keep checkout margin rules (final price on invoice only, margin never shown to end customer).
- Acceptance: flag off → no reseller UI/routes exposed; flag on → full flow passes existing reseller tests.

**S8a/b/c — Storefront mobile-first** *(S8a 4–5, S8b 4–5, S8c 5–6 days)*
- Tasks and acceptance follow §7.2–§7.8. Test on 360×800, 390×844, 768×1024 and desktop.
- Acceptance: all primary flows usable one-handed; sticky bars don't cover content; sheets close on back button/overlay; keyboard doesn't hide primary actions.

**S9 — CRM mobile** *(3–4 days)*
- Tasks: card layout under 768px for Products, Orders, Customers, Returns, Reviews; sticky Save bars; larger tap targets; collapse long forms into sections.
- Acceptance: owner can create an order and update shipping from a phone without horizontal scrolling.

**S10 — Cleanup & release** *(3–5 days)*
- Tasks: delete code proven unused (ledger UI, batch lookup, design showcases); update tests; refresh OpenAPI/Postman; update `docs/PLAN.md` and `PROGRESS.md`; launch checklist; staging UAT with the owner.
- Acceptance: CI green, no unused routes in nav, docs match reality.

---

## 9. Feature flags (all default as shown)
| Flag | Default | Effect |
|---|---|---|
| `features.reseller` | `false` | Hides reseller CRM pages/portal/checkout row |
| `features.autoShipping` | `false` | Bigship auto-booking job off; manual AWB only |
| `features.webPush` | `false` | Browser push off (in-app only) |
| `features.batchEngineUi` | `false` | Inventory pages hidden (auto batch still runs) |
| `store.returnPhone` | *(required)* | Shown on product/order pages |

---

## 10. Rules for the AI agent (add to `AGENTS.md`)
1. **Surgical changes only** — never mass-rename fields; add fields, hide UI, keep API shapes (additive).
2. **Hide before delete.** Delete only when S0's dependency map + tests prove it's unused.
3. **Simple wording.** Every new UI string must be plain English a shop owner understands.
4. **Mobile first.** Build the small-screen layout first, then enhance for desktop.
5. **No new libraries** without asking.
6. **Server decides money.** No client price math; paid/due computed on the server.
7. **Tests:** update or add tests for each change; run backend tests + lint before declaring done.
8. **One phase per session.** Plan first, wait for approval, then implement in small slices.

---

## 11. Antigravity prompts

### 11.1 Master prompt (start of every session)
```
Project: Younora (existing monorepo younora-main). Follow AGENTS.md and PROJECT_RULES.md plus docs/YOUNORA_SIMPLIFY_AND_MOBILE_UX_PLAN.md
(this plan). Requirements spec: docs/YOUNORA_V2_SCOPE_REUSE_PLAN.md and docs/YOUNORA_RESELLER_FEATURE_PLAN.md.
Do NOT rebuild or re-run the greenfield phases from YOUNORA_V2_Master_Phasewise_Implementation_Plan.md.
Goal: make the CRM simple (plain words, ~16 menu items, easy forms) and the storefront mobile-first and fully dynamic.
Rules: surgical changes, additive API changes, hide before delete, no new libraries without asking, server calculates money,
mobile layout first. Work on ONE phase only: <PHASE>.
STEP 1: inspect the relevant files and output a short plan (files to change, what will be hidden/deleted, tests). WAIT for my approval.
STEP 2: implement in small slices; after each slice run tests/lint and list changed files + how I can verify manually.
```

### 11.2 Phase prompts
**S0**
```
Phase S0. Do not change code. Install deps, run backend tests, lint, and builds for crm and storefront. Write docs/phases/S0-audit.md with:
test/build results; where product/variant batchNo, inventory allocations, reseller fields, Bigship auto-booking, and review photos are used
(file + function list); and a proposed safe hide/delete list. Create tag before-simplify.
```
**S1**
```
Phase S1. Create one design-tokens source in packages/shared-ui (CSS variables + Tailwind preset) with the Younora palette from plan §7.1.
Replace hard-coded #001244/#D4AF37 and ynr-navy-* in crm and storefront. Add fonts. Create shared BottomSheet, BottomTabBar, StatusChip,
EmptyState, Skeleton, PageHeader. Show screenshots/steps to verify. Plan first.
```
**S2**
```
Phase S2. In apps/crm Sidebar.jsx rebuild navigation to the 16 items in plan §3.1, rename labels/titles/breadcrumbs per §6.9,
merge Banners + Homepage Builder into one Home Page screen with tabs, put Resellers behind settings.features.reseller, remove
DesignShowcase from production, and make the Dashboard match plan §6.2. Keep old URLs redirecting where sensible. Run tests/lint. Plan first.
```
**S3**
```
Phase S3. Add unique product-level batchNo (model, zod validation, uniqueness-check endpoint, backfill script). Include batchNo/SKU in CRM product
search and /store/search. Add ensureAutoBatch so stock is edited per variant inside the product form while the existing batch/allocation engine
keeps working underneath. Simplify ProductFormPage per plan §6.3 (matrix generator, images per color, size chart choice). Hide inventory pages
behind features.batchEngineUi=false. Do not break checkout/cancel/return tests. Plan first.
```
**S4**
```
Phase S4. Add order payments[], paidAmount, dueAmount and PARTIALLY_PAID; endpoint POST /admin/orders/:orderNo/payments; update order service,
invoice PDF (batch no., paid, due, amount in words), CRM order detail (payment box) and customer order page. Extend /admin/orders/manual and
ManualOrderPage per plan §6.4 (inline customer create, paid now/due). Add POST /admin/customers with temporary password and forced change on first login.
Backfill existing orders. Tests for partial payments and temp password. Plan first.
```
**S5**
```
Phase S5. Make manual shipping the primary flow: shipping box in order detail (courier, AWB, tracking URL, shipped date, status buttons),
require courier+AWB before SHIPPED, in-app notification to customer. Put Bigship auto-booking behind features.autoShipping=false. Plan first.
```
**S6**
```
Phase S6. Remove review photos from API and UI, keep moderation (show/hide/delete). Polish manual returns UI per plan §6.7 and show
"Call us to return" (settings.store.returnPhone) on product, order and account pages. Plan first.
```
**S7**
```
Phase S7. Gate reselling behind features.reseller (default false). Collapse reseller CRM pages into one page with tabs. Keep checkout margin rules
(final price on invoice, margin never visible to end customer). List what share-link/wallet/payout features exist and wait for my decision before
removing anything. Plan first.
```
**S8a / S8b / S8c**
```
Phase S8<a|b|c>. Storefront mobile-first redesign following plan §7 (a: shell, bottom tab bar, search overlay, Home, product list with sheets;
b: product page; c: cart, 3-step checkout incl. reseller sheet, account/orders/tracking). Use only API data (no hard-coded products/text; texts from
settings). Remove Batch Lookup modal/page. Test at 360x800, 390x844, 768x1024. Plan first (components, routes, API calls).
```
**S9**
```
Phase S9. Make CRM usable on phones: card layouts under 768px for Products, Orders, Customers, Returns, Reviews; sticky save bars; larger tap targets;
collapsible form sections. No horizontal scrolling on primary screens. Plan first.
```
**S10**
```
Phase S10. Remove only code that S0's dependency map and tests prove unused; update tests, OpenAPI, Postman, docs/PLAN.md, PROGRESS.md; produce
launch checklist and S10 sign-off. Plan first.
```
**Review prompt (after every slice)**
```
Review the diff against the plan: any destructive schema change? API shape broken? client-side money math? fancy wording left in UI? mobile layout
verified? tests updated? List issues only; do not fix until I approve.
```

---

## 12. Open decisions (answer in the client meeting)
1. **Batch no. format** and who types it; does a restock of the same product keep the same batch no.?
2. **Brand look:** logo palette (black/gold/orange) or keep current navy? (token switch)
3. **Customer login:** mobile + password only, or self-signup with OTP (SMS provider)?
4. **Reseller:** keep share links? who can become a reseller? settlement model, margin caps, GST on invoice (CA).
5. **Shipping:** courier list for the dropdown, tracking link format, auto-booking later?
6. **Return policy:** days, exclusions, support phone number.
7. **Reviews:** only delivered-order buyers? auto-publish or approve first?
8. **SEO/link previews:** stay on Vite or plan Next.js/prerender later?
9. **Web Push:** needed now or later?

---

## 13. Risks
| Risk | Mitigation |
|---|---|
| Hiding batch UI breaks stock/cancel logic | `ensureAutoBatch`, S0 dependency map, keep allocation tests green |
| Over-trimming reseller before client confirms | Flag + wait for decision before deleting |
| Big CRM pages (1000+ lines) hard to restyle | Split into small components per section while redesigning (only the pages being touched) |
| Mobile regressions | Test matrix (360/390/768/desktop) in every S8/S9 sign-off |
| Old sign-off docs claim "100% done" | Treat as unverified until S0 results |
| Brand change touches many files | Tokens file first (S1), then search/replace by token |

---

## 14. Decision log
| # | Date | Decision |
|---|------|----------|
| S-1 | 2026-11-17 | Keep `younora-main`; run a simplification program, not a rewrite |
| S-2 | 2026-11-17 | Uploaded greenfield master plan = requirements only; phases replaced by S0–S11 |
| S-3 | 2026-11-17 | Product-level `batchNo` is the global code; batch engine hidden, not deleted |
| S-4 | 2026-11-17 | CRM menu reduced to ~16 plain-word items |
| S-5 | 2026-11-17 | Manual AWB primary; Bigship auto-booking behind flag |
| S-6 | 2026-11-17 | Reseller behind flag; checkout margin rule retained |
| S-7 | 2026-11-17 | Storefront gets bottom tab bar, bottom sheets, sticky buy bar (mobile first) |
