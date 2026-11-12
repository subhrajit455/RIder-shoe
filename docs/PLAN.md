# YOUNORA LUXURY FASHION — E-Commerce Platform
## Master Project Plan v3.2 (Final) — Architecture, Meesho-Style Reselling, Phase-Wise Build Guide

| | |
|---|---|
| **Project** | Younora Luxury Fashion — own-brand storefront + CRM + reseller panel |
| **Stack** | MERN — MongoDB, Express 5, React (CRM) / Next.js (storefront), Node 20, **CommonJS** |
| **Version** | 3.2 — 12 Nov 2026 (supersedes v1.0, v2.0, v3.0, v3.1) |
| **Build order** | Backend (fully tested) → CRM → Storefront (incl. Reseller panel) |
| **Working style** | One phase at a time. Agent describes the phase → owner approves → agent codes → agent writes sign-off → agent gives commit + tag → STOP |
| **Philosophy** | Simple application that works properly first. Advanced features come later (see §24). |

> **File location:** `docs/PLAN.md` (repo root). The Antigravity agent reads this file directly. The owner does **not** need to paste prompts per phase. The owner only says **"Start Phase <ID>"**.


### What changed in v3.1 — reselling redesigned after reviewing the real Meesho flow
v3.0 assumed "reseller shares a link, buyer pays base + margin online". The Meesho flow (screenshots + public guides) works differently, so the module was rebuilt:
1. **The reseller is the buyer.** The reseller collects an order from their own customer (WhatsApp etc.), then places the order on Younora with the **customer's address** and adds a margin at the payment step ("Reselling the order?").
2. **Online payment charges only the order total.** The reseller collects the final price from their customer outside the platform. No margin wallet entry for prepaid orders.
3. **COD: the courier collects the FINAL price.** Younora pays the margin to the reseller's wallet **after delivery + a hold period**; returns/RTO cancel or reverse it.
4. **Prepaid discount** exists (₹378 on COD vs ₹345 online) and is part of the pricing engine.
5. Share links, share tokens and `reseller_shares` are **removed** from v1 (plain product sharing only).
6. Customer-facing documents show the **final price only**; base price, margin and reseller identity stay hidden.
See §9 for the full spec, including what the CRM must handle.

---

## TABLE OF CONTENTS
0. Phase Progress Tracker
1. Overview, Goals, Roles
2. **Agent Operating Protocol (MANDATORY)**
3. Engineering Rules
4. Brand & Design System
5. System Architecture
6. Data Flow Diagrams
7. Database Design
8. Core Business Logic Specs
9. Reselling Module (full spec)
10. Manual Returns Register
11. Batch System & Batch Search
12. In-App Notification System
13. Bigship Integration
14. Payments (Razorpay + COD)
15. Folder Structure
16. API Surface
17. Backend Phase Plan (B0–B13)
18. Frontend Phase Plan (F0–F11)
19. Testing Strategy
20. Security Checklist
21. Deployment & Environments
22. Git Workflow, Commit & Tag Convention
23. Risks & Mitigations
24. Deferred Features / Roadmap
25. Decision Log & Open Questions
26. Appendix: Permissions, Enums, Sign-off Template

---

## 0. Phase Progress Tracker
*(The agent updates `docs/phases/PROGRESS.md` after every phase; this table is the master copy.)*

| Phase | Name | Status | Tag |
|---|---|---|---|
| B0 | Foundation | ✅ Done | v0.0.0 |
| B1 | Auth, Users, Roles | 🟡 In progress — Slice 1 done, **resume at Slice 2** | v0.1.0 |
| B2–B13 | see §17 | ⬜ Not started | — |
| F0–F11 | see §18 | ⬜ Not started | — |

---

## 1. Overview, Goals, Roles

### 1.1 Background
The owner sold garments on Meesho and suffered from unjustified returns. He now wants **his own platform** under the brand **Younora Luxury Fashion** with control over catalog, batches, orders, pricing, and a **Meesho-style reselling programme** (a reseller adds a margin at checkout for their own customer and earns it on COD orders). Returns are handled **manually** (phone/WhatsApp), not through the app.

### 1.2 Business goals
| # | Goal | How the platform supports it |
|---|---|---|
| G1 | Full catalog control | Variant products (color × size), per-variant price/stock, bulk import |
| G2 | Traceability | Unique **batch number** per lot, on invoice, **searchable in CRM and by customers** |
| G3 | Reliable fulfilment | Bigship integration with retry, label, tracking sync |
| G4 | Flexible payments | Razorpay + COD with admin toggle and rules |
| G5 | **Meesho-style reselling** | Reseller adds a margin at checkout; final price is printed on the customer's invoice; COD margin is paid to a wallet after delivery + hold; separate Reselling Invoice section in CRM |
| G6 | Return control without a return module | Manual Returns Register keeps stock, refunds, batch data and reseller earnings consistent |
| G7 | Trust | Verified-buyer reviews with admin moderation |
| G8 | Engagement | In-app notifications (bell + real-time), no SMS/WhatsApp cost |
| G9 | Premium brand | Luxury design system from the Younora logo |

### 1.3 Roles
| Role | Surface | Capabilities |
|---|---|---|
| Guest | Storefront | Browse, cart, batch search, checkout `[CONFIRM guest checkout]` |
| Customer | Storefront | Shop, orders, wishlist, reviews, addresses |
| **Reseller** | Storefront "Reselling" area | A logged-in customer who activated reseller mode (`resellerStatus = APPROVED`). Places orders **for their own customers** with a margin added at checkout; sees own orders, margin status, wallet, payouts |
| Super Admin | CRM | Everything |
| Staff | CRM | Permission-based (see §26.1) |

### 1.4 Out of scope for v1
Native app, multi-vendor, multi-warehouse, multi-language, loyalty points, ERP sync, in-app return requests/exchange, risk scoring, Web Push (optional later phase), automatic payouts.

---

## 2. Agent Operating Protocol (MANDATORY)

> **The Antigravity agent must follow this section exactly, every phase, without being re-prompted.** If this file and a chat message conflict, stop and ask the owner. `PROJECT_RULES.md` must contain a copy of §2 and §3.

### 2.1 Trigger
The owner starts work by saying **"Start Phase <ID>"** (for example "Start Phase B2"). The agent then works only on that phase, using the phase's section in §17 or §18 as the full specification.

### 2.2 The six-step loop (never skip, never reorder)

**STEP 1 — Read.** Read `docs/PLAN.md` (this file), `PROJECT_RULES.md`, `docs/phases/PROGRESS.md` and the previous phase's sign-off. Confirm the previous phase is signed off. If not, say so and stop.

**STEP 2 — Phase Briefing (NO CODE).** Reply with a briefing in this exact structure:
1. **Phase goal** (2–3 sentences, plain language)
2. **What will be built** (modules, models, endpoints/screens)
3. **File list** (every file to create or change, by path)
4. **New packages** (name, version, reason; "none" if none)
5. **Environment variables** added
6. **Test plan** (the specific tests, mapped to the phase's test checklist)
7. **Manual checks** the owner should do (Postman or UI steps)
8. **Risks / assumptions / open questions** (anything unclear in the plan)
9. **Explicitly out of scope** for this phase
10. **Slices** (the internal build order, 3–6 slices)

**STEP 3 — Ask permission.** End the briefing with exactly: **"Shall I start writing code for Phase <ID>? (yes / change plan)"** and **STOP**. Write no code until the owner answers yes.

**STEP 4 — Implement.** After "yes", build the **entire phase** slice by slice without asking again, unless blocked by a genuine ambiguity or a missing credential. After each slice, run `npm run lint` and `npm test`, fix failures, then continue. Rules during implementation:
- Follow §3 Engineering Rules strictly. Touch only files that belong to this phase.
- Do not add libraries beyond the briefing without asking.
- Never run git commands, never commit, never tag, never push. The owner does that.
- If the plan needs a deviation, stop, explain, and wait for the owner's answer.
- Reference code from the old Green Tree backend (folder `reference/`) is **read-only**. Read it for ideas; rewrite to our rules. Never copy `.env` values.

**STEP 5 — Verify and sign off.** When all slices are done:
1. Run the full lint and test suites and show the real output summary.
2. Create `docs/phases/<ID>-signoff.md` using the template in §26.3, filled in honestly (tests run, manual checks for the owner, known issues, deferred items).
3. Update `docs/phases/PROGRESS.md`, the module README files, and the Postman/OpenAPI files for new endpoints.
4. Update this plan's Decision Log (§25) if any decision changed.

**STEP 6 — Hand over, then STOP.** Final message must contain, in this order:
1. **Summary** (what was built, test counts, anything deferred)
2. **Owner manual checklist** (short list)
3. **Commit message** and **tag command**, together, in one copy-paste block (format in §22.3)
4. The line: **"Phase <ID> is complete. Waiting for your 'Start Phase <next ID>'."**

Then do nothing further. The agent never starts the next phase on its own.

### 2.3 Hard guardrails
- One phase per session. Never begin work for a later phase "while here".
- Never invent third-party API details (Bigship, Razorpay). Read their official docs at the start of the relevant phase, save sample payloads under `docs/api/samples/`, and mark anything unverified `[VERIFY]` in the briefing.
- Never trust client input for price, margin, total, stock, discount, role or user id.
- Never print secrets. Never log tokens, OTPs, passwords or payout details.
- If tests fail and cannot be fixed within the phase, report plainly. Do not mark the phase done.

---

## 3. Engineering Rules
*(Copy into `PROJECT_RULES.md`.)*

1. **Modular monolith**, modules under `src/modules/<name>/`, talking through service functions or the event bus, never through each other's models (read-only populate is allowed).
2. **Layering:** route → Zod validation → controller (thin) → service (all business logic) → model.
3. **CommonJS** (`require`/`module.exports`). Node 20, Express 5 (async errors forwarded natively).
4. **Validation:** Zod schemas live in each module's `<name>.validation.js`. Never trust client prices, margins, totals, stock, discounts, roles or user ids.
5. **Money:** integer **paise** everywhere. No floating-point money math. Convert only at UI edges.
6. **Response format** (always):
   ```json
   { "success": true, "message": "…", "data": {}, "meta": { "page": 1, "limit": 20, "total": 100 } }
   { "success": false, "message": "…", "code": "STOCK_UNAVAILABLE", "errors": [ { "field": "…", "message": "…" } ] }
   ```
7. **Errors:** `AppError(statusCode, code, message)` + one global error middleware. 401 = not authenticated, 403 = not permitted, 404, 409, 422 as appropriate. No stack traces to clients.
8. **Config:** all config via `config/env.js` (Zod-validated, fail fast). No `process.env` elsewhere.
9. **Logging:** `pino` only. No `console.log`. Never log secrets, tokens, OTPs, passwords, payout details.
10. **Transactions** for order placement, stock changes, refunds, wallet changes. **Idempotency** for payments, webhooks, shipment creation, refunds, wallet credits.
11. **Snapshots:** order lines store product name, SKU, color, size, base price, margin, final price, GST, batch number, image at purchase time.
12. **Soft delete** for catalog and customers. Ledgers (stock, wallet, audit) are **immutable**: corrections are new rows.
13. **Naming:** files `camelCase.js` with module suffixes (`order.service.js`), collections plural, constants `UPPER_SNAKE`, enums in `packages/shared-constants`.
14. **Tests:** every phase ships automated tests for its critical logic. A phase without passing tests is not done.
15. **Docs:** each module has a short `README.md` (purpose, endpoints, events). New endpoints go into the Postman/OpenAPI files.
16. No dead code, no commented-out blocks, no `console.log`, no secrets in git.
17. **Small, conventional commits** (see §22). The owner commits; the agent only proposes the message.

---

## 4. Brand & Design System (updated for the new navy + gold logo)

### 4.1 Logo analysis
Circular emblem on white: a **deep-navy high-contrast serif "Y"** crossed by a **gold ribbon swoosh** that ends in a **gold four-point sparkle**, the **YOUNORA** wordmark in navy flared serif capitals with a thin **gold wave underline**, all inside a **thin gold ring**. Mood: trustworthy, elegant, modern luxury. (Replaces the earlier black/orange logo and its palette.)

### 4.2 Colour tokens (sampled from the logo file; contrast checked)
| Token | Hex | Usage |
|---|---|---|
| `--ynr-navy-950` | `#020B24` | Deepest background: footer, hero overlays |
| `--ynr-navy-900` | `#011748` | **Logo navy. Primary brand colour**: headings, header, CRM sidebar/topbar, primary buttons |
| `--ynr-navy-800` | `#0C2B66` | Elevated navy surfaces, hover on dark |
| `--ynr-navy-700` | `#1B3F8A` | Links on light, focus rings, info |
| `--ynr-navy-500` | `#3A62B3` | Secondary UI, chart series |
| `--ynr-navy-100` | `#E6ECF7` | Selected rows, soft badges |
| `--ynr-navy-50` | `#F3F6FB` | Subtle tinted backgrounds |
| `--ynr-gold-300` | `#FFE7A8` | Highlights, gradient light end, text on navy |
| `--ynr-gold-500` | `#E3A41F` | **Primary accent**: key CTAs, icons, underlines, active indicators |
| `--ynr-gold-600` | `#C98A0F` | Gold hover/pressed |
| `--ynr-gold-700` | `#9A6700` | **Gold text on light backgrounds** (passes AA) |
| `--ynr-white` | `#FFFFFF` | Cards |
| `--ynr-pearl` | `#F9F9F8` | Page background (matches the logo's off-white) |
| `--ynr-mist` | `#EEF1F6` | Alternating sections (navy-tinted neutral) |
| `--ynr-line` | `#E2E6EE` | Borders and dividers |
| `--text-on-light` / `--text-muted-on-light` | `#011748` / `#5B6478` | Text on light |
| `--text-on-dark` / `--text-muted-on-dark` | `#F9F9F8` / `#B9C3DA` | Text on navy |
| `--sale` | `#C2273D` | Sale/discount badges (white text) |
| `--success` `--warning` `--danger` `--info` | `#2E7D4F` `#D98E04` `#B3261E` `#1B3F8A` | Semantic states |

Gradients: gold `135deg #FFE7A8 → #E3A41F 50% → #A66F08`; navy `180deg #0C2B66 → #011748 → #020B24`.

### 4.3 Where each colour goes
| Surface | Theme |
|---|---|
| Storefront | Pearl/white content, **navy** header/footer/hero bands, gold accents, ruby sale badges; **Place Order / Buy** buttons use the gold gradient with navy text |
| CRM | **Navy-900** sidebar and topbar, pearl content, white cards, gold active-item indicator, navy-100 selected rows |
| Reseller area | Storefront account style; earnings/margin figures highlighted in gold-700 on light |
| Invoices, packing slips, emails | Navy headings, gold hairline rules, white background (print-friendly) |

### 4.4 Accessibility (verified contrast ratios)
| Pair | Ratio | Use |
|---|---|---|
| Navy `#011748` on white | 17.3 | Body/headings ✔ |
| Gold `#E3A41F` on navy `#011748` | 7.9 | Gold text/icons on dark ✔ |
| Navy on gold `#E3A41F` | 7.9 | Gold buttons with navy text ✔ |
| Gold-700 `#9A6700` on white | 4.9 | Gold text on light ✔ |
| Gold `#E3A41F` on white | 2.2 | **Never for text on light** ✖ (decoration only) |
| Muted `#5B6478` on white | 5.9 | Secondary text ✔ |
| Muted-on-dark `#B9C3DA` on navy | 9.8 | ✔ |
| White on sale `#C2273D` | 5.8 | ✔ |
Rule: WCAG AA (4.5:1) for body text; never use plain gold as text on white or pearl.

### 4.5 Typography and UI tokens
- **Headings (storefront):** Cormorant Garamond (closest free match to the logo's elegant serif; Marcellus is an alternative for uppercase headings). **Body/UI:** Inter or Jost. **CRM:** Inter. Tabular numerals for prices.
- Type scale (rem): 0.75 / 0.875 / 1 / 1.125 / 1.25 / 1.5 / 2 / 2.5 / 3.25. Radius 4px inputs/buttons, 8px cards, 999px pills. Spacing grid 4px. Shadow `0 8px 30px rgba(1,23,72,0.12)`. Motion 200–300ms ease-out, respect `prefers-reduced-motion`.
- **Buttons:** primary CTA = gold gradient + navy text; standard = solid navy + white text; secondary = navy outline; danger; ghost. **Badges:** sale = ruby, new = gold outline, low stock = warning, out of stock = muted grey, prepaid saving = gold-700 text on gold-100 `#FFF4D6`.
- Thin gold hairlines (1px) as the luxury accent, echoing the logo ring and underline.

### 4.6 Logo usage
- The supplied file is a raster image with a white background. Get the **SVG** (or a transparent PNG at 2000px+) from the designer.
- Needed variants: full-colour on light (this logo), **reversed** for navy backgrounds (white/gold-300 wordmark, gold swoosh), mono navy, **icon-only** (Y with ribbon and star, no ring) for favicon/app icon/avatar, OG image.
- Keep clear space equal to the height of the "Y". Do not recolour the gold or navy; do not place on busy photos.
- Where the logo appears: storefront header (compact horizontal or icon + wordmark), footer (reversed), CRM sidebar (reversed), invoice/packing-slip header, emails, favicon set (32/180/512).

---

## 5. System Architecture

### 5.1 High-level diagram
```mermaid
flowchart TB
  subgraph Clients
    SF["Storefront - Next.js incl. Reseller panel"]
    CRM["CRM Admin - React + Vite"]
  end

  subgraph Backend["Backend API - Node + Express 5 modular monolith"]
    API["API layer: routes, auth, validation, rate limit"]
    MOD["Modules: auth, users, catalog, inventory, cart, pricing, coupons, checkout, orders, payments, shipping, reselling, manual-returns, reviews, notifications, cms, reports, settings, audit"]
    BUS["Internal event bus"]
    JOBS["Job runner: jobs collection + node-cron"]
    RT["Socket.IO realtime"]
  end

  subgraph Data
    DB[("MongoDB Atlas replica set")]
    CDN[("Cloudinary media")]
  end

  subgraph External
    RZP["Razorpay"]
    BIG["Bigship"]
    MAIL["Email SMTP via Nodemailer"]
  end

  SF --> API
  CRM --> API
  API --> MOD
  MOD <--> BUS
  BUS --> JOBS
  BUS --> RT
  MOD --> DB
  JOBS --> DB
  MOD --> CDN
  MOD <--> RZP
  JOBS <--> BIG
  JOBS --> MAIL
  RT --> SF
  RT --> CRM
  RZP -- webhook --> API
  BIG -- webhook or poll --> API
```

### 5.2 Technology decisions
| Layer | Choice | Reason |
|---|---|---|
| Runtime / framework | Node 20, Express 5, CommonJS | Matches old code, native async errors |
| Database | MongoDB Atlas + Mongoose 8 | Transactions need replica set |
| Validation | Zod per module | Fail-fast input checking |
| Auth | JWT access (15 min) + rotating refresh token (httpOnly cookie, hashed in DB) | Secure SPA auth |
| Passwords | bcryptjs, cost ≥ 12 | No native build on Windows |
| Background work | `jobs` collection + `node-cron` (1-minute poll) | No Redis in v1; interface allows BullMQ later |
| Realtime | Socket.IO | In-app bell, no paid service |
| Media | Cloudinary | Existing, transformations |
| Payments | Razorpay | Required |
| Shipping | Bigship through provider adapter | Required |
| Email | Nodemailer (SMTP) | Password reset, verification, invoices only |
| PDF | pdfkit | Invoices, packing slips |
| Excel | exceljs | Product import/export, stock receive |
| Logging | pino + pino-http | Structured |
| Security | helmet, cors whitelist, express-rate-limit, express-mongo-sanitize, hpp | Hardening |
| Tests | Jest, Supertest, mongodb-memory-server (replica set) | Fast isolated |
| CRM | React 18, Vite, React Router, TanStack Query, React Hook Form + Zod, TanStack Table, Tailwind, Recharts | Data-heavy admin |
| Storefront | Next.js App Router, TanStack Query, Tailwind | SEO + speed |
| API docs | OpenAPI + Postman | Frontend contract |

### 5.3 Environments
`local` → `staging` (client UAT; Razorpay test, Bigship sandbox) → `production`.

---

## 6. Data Flow Diagrams

### 6.1 Level 0 — Context
```mermaid
flowchart LR
  CUST(["Customer / Buyer"])
  RES(["Reseller"])
  ADM(["Admin / Staff"])
  RZP(["Razorpay"])
  BIG(["Bigship"])
  MAIL(["Email service"])

  SYS(("Younora System"))

  CUST -- "browse, batch search, order, review" --> SYS
  RES -- "orders for own customers with margin, wallet, payout requests" --> SYS
  SYS -- "catalog, order status, invoices, notifications" --> CUST
  SYS -- "my reseller orders, margin status, wallet, payout status" --> RES
  ADM -- "products, batches, orders, manual returns, resellers, settings" --> SYS
  SYS -- "reports, alerts" --> ADM
  SYS -- "create payment, refund" --> RZP
  RZP -- "payment status, webhooks" --> SYS
  SYS -- "create shipment, label" --> BIG
  BIG -- "AWB, tracking" --> SYS
  SYS -- "reset, verify, invoice emails" --> MAIL
```

### 6.2 Level 1 — Main processes
```mermaid
flowchart TB
  P1["1 Auth and Accounts"]
  P2["2 Catalog"]
  P3["3 Inventory and Batches"]
  P4["4 Browse, Search, Batch Search"]
  P5["5 Cart and Pricing"]
  P6["6 Checkout and Payment"]
  P7["7 Orders and Invoices"]
  P8["8 Shipping"]
  P9["9 Manual Returns Register"]
  P10["10 Reselling: margin, wallet, payouts"]
  P11["11 Reviews"]
  P12["12 Notifications"]
  P13["13 CMS, Reports, Settings"]

  D1[("Users, Addresses")]
  D2[("Catalog")]
  D3[("Batches, Stock ledger")]
  D4[("Carts, Wishlists")]
  D5[("Orders, Payments, Invoices")]
  D6[("Shipments")]
  D7[("Manual returns")]
  D8[("Reseller profile, Wallet, Payouts")]
  D9[("Reviews")]
  D10[("Notifications")]
  D11[("Settings, Coupons, CMS")]

  P1 --> D1
  P2 --> D2
  P3 --> D3
  P3 --> D2
  D2 --> P4
  D3 --> P4
  P4 --> P5
  P5 <--> D4
  D11 --> P5
  P5 --> P6
  P6 --> D5
  P6 --> D3
  P6 --> P7
  P7 <--> D5
  P7 --> P8 --> D6
  P8 --> P7
  P9 <--> D7
  P9 --> D3
  P9 --> D5
  P9 --> P10
  P7 --> P10
  P10 <--> D8
  P11 <--> D9
  P7 --> P12
  P10 --> P12
  P3 --> P12
  P12 --> D10
  P13 --> D11
  D5 --> P13
```

### 6.3 Level 2 — Checkout and payment (with prepaid discount and reselling)
```mermaid
sequenceDiagram
  autonumber
  participant U as Buyer or Reseller
  participant API as Backend
  participant PR as Pricing
  participant INV as Inventory
  participant PAY as Payments
  participant RZP as Razorpay
  participant ORD as Orders
  participant JOB as Job runner
  participant BIG as Bigship

  U->>API: POST /checkout/preview items, address, coupon, paymentMethod, reseller enabled and finalPrice
  API->>PR: orderTotal (prepaid discount only if ONLINE), then validate margin if reselling
  PR-->>U: breakup productPrice, discounts, orderTotal, margin, finalPrice, payableNow, codCollectAmount

  U->>API: POST /checkout/place with idempotencyKey
  API->>PR: recalculate on server, never trust client amounts
  API->>INV: reserve stock atomically, allocate batches FIFO
  alt stock unavailable
    API-->>U: 409 STOCK_UNAVAILABLE
  else reserved
    alt ONLINE
      API->>ORD: create order PENDING_PAYMENT with expiresAt
      API->>PAY: create Razorpay order for orderTotal ONLY
      U->>RZP: pay orderTotal
      RZP-->>API: webhook payment.captured SOURCE OF TRUTH
      API->>ORD: PAID and CONFIRMED
    else COD
      API->>API: check COD toggle, rules, max order value
      API->>ORD: create order CONFIRMED, COD_PENDING, codCollectAmount = finalPrice or orderTotal
    end
    ORD->>ORD: generate invoices: STANDARD, or RESELLING plus INTERNAL for reseller orders
    ORD->>JOB: enqueue create-shipment job
    JOB->>BIG: create shipment, order value and COD amount taken from the order
    BIG-->>JOB: AWB and label
    JOB->>ORD: READY_TO_SHIP
  end
```

### 6.4 Reselling flow (Meesho-style)
```mermaid
sequenceDiagram
  autonumber
  participant R as Reseller
  participant C as End customer
  participant API as Backend
  participant COU as Courier via Bigship
  participant JOB as Job runner
  participant A as Admin

  R->>API: POST /reseller/activate (auto-approve or admin approval)
  R->>C: shares product links on WhatsApp, outside the app
  C-->>R: agrees to buy and gives delivery address
  R->>API: checkout with customer's address, Reselling = YES, final price
  API->>API: validate margin min, max, MRP cap and store order.reselling
  alt Prepaid
    R->>API: pays orderTotal online
    Note over R,C: Reseller collects final price from customer outside the platform
    API->>API: marginStatus = OFFLINE, no wallet entry
  else COD
    COU->>C: delivers parcel and collects FINAL price
    COU-->>API: delivered and COD collected
    API->>API: EARNING row PENDING, availableOn = delivered + holdDays
    JOB->>API: after hold period PENDING becomes AVAILABLE
  end
  R->>API: POST /reseller/payouts
  A->>API: pays outside app and marks PAID with UTR
  Note over API: manual return after credit creates a REVERSAL row
```

**Who pays what (example from the screenshots: product 378, prepaid discount 33, order total 345, final price 400, margin 55)**
```mermaid
flowchart LR
  subgraph PREPAID["Prepaid order"]
    P1["Reseller pays 345 online"] --> P2["Younora receives 345"]
    P3["Customer pays 400 to reseller offline"] --> P4["Reseller keeps 55 outside platform"]
  end
  subgraph COD["COD order"]
    C1["Courier collects 400 from customer"] --> C2["Courier remits 400 to Younora"]
    C2 --> C3["Younora keeps 345 as revenue"]
    C2 --> C4["Younora owes reseller 55 after delivery and hold"]
    C4 --> C5["Payout to reseller UPI or bank"]
  end
```

### 6.5 Manual return flow
```mermaid
flowchart TD
  A["Customer contacts owner by phone or WhatsApp"] --> B["Owner agrees return or refund offline"]
  B --> C["Staff opens CRM Manual Returns and records order, items, reason, condition"]
  C --> D{"Restock?"}
  D -- Yes --> E["Qty returned to ORIGINAL batch, ledger RETURN_RESTOCK"]
  D -- No, damaged --> F["Batch damaged count increased, ledger DAMAGE"]
  E --> G{"Refund?"}
  F --> G
  G -- "Razorpay" --> H["Refund API call, idempotent, stored on return"]
  G -- "UPI or Bank" --> I["Staff pays outside app, records reference"]
  G -- None --> J["No refund"]
  H --> K["If reseller order: wallet REVERSAL for returned items"]
  I --> K
  J --> K
  K --> L["Audit log + order item status RETURNED"]
```

### 6.6 Order state machine
```mermaid
stateDiagram-v2
  [*] --> PENDING_PAYMENT
  PENDING_PAYMENT --> CONFIRMED : payment captured or COD
  PENDING_PAYMENT --> CANCELLED : expired or failed
  CONFIRMED --> PACKED
  CONFIRMED --> CANCELLED
  PACKED --> READY_TO_SHIP
  PACKED --> CANCELLED
  READY_TO_SHIP --> SHIPPED
  READY_TO_SHIP --> CANCELLED
  SHIPPED --> OUT_FOR_DELIVERY
  SHIPPED --> RTO
  OUT_FOR_DELIVERY --> DELIVERED
  OUT_FOR_DELIVERY --> RTO
  DELIVERED --> COMPLETED
  RTO --> [*]
  CANCELLED --> [*]
  COMPLETED --> [*]
```

### 6.7 Stock and batch flow
```mermaid
flowchart LR
  RCV["Receive stock into batch"] --> STK["Variant stock + batch item qtyAvailable"]
  STK --> RSV["Checkout reserves stock FIFO by batch"]
  RSV --> SOLD["Order confirmed: reserved becomes sold, batchNo snapshotted on order line"]
  RSV --> REL["Cancel or expiry: release back to batch"]
  SOLD --> RET["Manual return: restock to original batch"]
  SOLD --> DMG["Manual return damaged: batch damaged count"]
  STK --> LOW["Low or out of stock event"]
  LOW --> NOTI["Admin notification"]
```

### 6.8 Notification flow
```mermaid
flowchart LR
  EV["Domain event: order.placed, stock.low, review.created, reseller.applied, payout.requested ..."] --> BUS["Event bus"]
  BUS --> RULES["Templates and recipient rules"]
  RULES --> DBN[("notifications collection")]
  RULES --> SIO["Socket.IO room: customer id, admin id, permission"]
  SIO --> UI["Bell and toast"]
  UI --> READ["Mark read and deep link"]
```

---

## 7. Database Design

> All money = **integer paise**. All collections have `createdAt`/`updatedAt`. Indexes listed are required.

### 7.1 ER overview
```mermaid
erDiagram
  CUSTOMER ||--o{ ADDRESS : has
  CUSTOMER ||--o{ ORDER : places
  CUSTOMER ||--o{ REVIEW : writes
  CUSTOMER ||--o{ WALLET_TRANSACTION : earns
  CUSTOMER ||--o{ PAYOUT_REQUEST : requests
  CUSTOMER ||--o{ REFRESH_TOKEN : owns
  ADMIN_USER ||--o{ AUDIT_LOG : performs
  AUDIENCE ||--o{ CATEGORY : contains
  CATEGORY ||--o{ SUBCATEGORY : contains
  SUBCATEGORY ||--o{ PRODUCT : classifies
  PRODUCT ||--o{ VARIANT : has
  PRODUCT ||--o{ BATCH : stocked_in
  PRODUCT ||--o{ REVIEW : receives
  BATCH ||--o{ STOCK_MOVEMENT : logs
  ORDER ||--|{ ORDER_ITEM : contains
  ORDER ||--o| SHIPMENT : fulfilled_by
  ORDER ||--o{ PAYMENT : paid_by
  ORDER ||--o{ INVOICE : has
  ORDER ||--o{ MANUAL_RETURN : may_have
  ORDER }o--o| CUSTOMER : resold_by
  ORDER_ITEM }o--|| VARIANT : snapshot_of
  ORDER_ITEM }o--|| BATCH : allocated_from
  WALLET_TRANSACTION }o--|| ORDER : from
  PAYOUT_REQUEST ||--o{ WALLET_TRANSACTION : settles
```

### 7.2 Collections

#### `admin_users`
```
name, email (unique, lowercase), passwordHash (select:false), role: SUPER_ADMIN|STAFF,
permissions[] (from shared-constants), isActive, lastLoginAt, passwordChangedAt,
failedAttempts, lockUntil
```
#### `customers`
```
name, email (unique sparse, lowercase), phone (unique sparse), passwordHash (select:false),
gender?, dob?, isBlocked, blockReason?, codRestricted,
emailVerified, phoneVerified, emailVerifyTokenHash?, resetTokenHash?, resetTokenExpiresAt?,
failedAttempts, lockUntil, lastLoginAt, passwordChangedAt,
stats { totalOrders, deliveredOrders, cancelledOrders },
notificationPrefs { orders, offers },
// reselling (single source of truth = resellerStatus; isReseller is a virtual = status === APPROVED)
// auto-approve mode sets APPROVED directly; PENDING/REJECTED are used only when admin approval is on
resellerStatus: NONE|PENDING|APPROVED|REJECTED|SUSPENDED (default NONE),
resellerCode (unique sparse), resellerBusinessName?, senderName? (optional, for parcel label),
payoutDetails (ENCRYPTED: method BANK|UPI, upiId, bank{accountName,accountNo,ifsc}),
kyc { pan (ENCRYPTED), panName, status: NOT_SUBMITTED|PENDING|VERIFIED|REJECTED, verifiedAt?, rejectReason? },
resellerStats { totalOrders, deliveredOrders, returnedOrders, rtoOrders, marginEarned, marginReversed },
isDeleted, deletedAt
```
#### `refresh_tokens`
```
userType: ADMIN|CUSTOMER, user, tokenHash (SHA-256, never the raw token), family,
replacedByTokenHash?, replacedAt?, revokedAt?, expiresAt (TTL index), userAgent, ip
```
Rules: rotate on every refresh; reuse of a rotated token outside the 10-second grace window revokes the whole family; max 10 active sessions per user.
#### `addresses`
```
customer, name, phone, line1, line2, landmark, city, state, pincode (6 digits), country="IN",
type: HOME|WORK|OTHER, isDefault        // max 10 per customer
```
#### `audiences` / `categories` / `subcategories`
```
audience:    name (Men|Women|Kids), slug, image, sortOrder, isActive
category:    audience, name, slug, image, sortOrder, isActive, defaultSizeChart?
subcategory: category, name, slug, image, sortOrder, isActive
```
#### `attributes`, `size_charts`
```
attribute: type (COLOR|FABRIC|FIT|PATTERN|OCCASION|SLEEVE|NECK), name, value, sortOrder
size_chart: name, category?, unit: INCH|CM, columns[], rows[{ size, values{} }]
```
#### `products`
```
name, slug (unique), description, highlights[], audience, category, subcategory, brand="Younora",
fabric, fit, pattern, occasion, careInstructions, countryOfOrigin,
hsnCode, gstPercent, sizeChart, tags[], seo{title,description,keywords},
returnPolicyText?   // display only; returns are manual
colors[{ name, hex, images[{url,publicId,alt,sortOrder}], video? }],
priceRange{minSelling,maxSelling,minMrp,maxMrp}, rating{avg,count,breakdown}, totalStock,
status: DRAFT|ACTIVE|HIDDEN, isFeatured, isNewArrival, isBestSeller,
resellingEnabled (bool, default true), isDeleted
```
Indexes: `slug`, `{audience,category,subcategory,status}`, text(`name,tags,description`), `{status,createdAt}`.
#### `variants`
```
product, sku (unique), barcode?, color{name,hex}, size,
mrp, sellingPrice (BASE price), costPrice, stock, reservedStock, lowStockThreshold,
weightGrams, lengthCm, breadthCm, heightCm, isActive
```
Unique `{product,color.name,size}`. `sellingPrice ≤ mrp`.
#### `batches`
```
batchNo (unique), product, receivedOn, supplier{name,ref}, costPerUnit?,
items[{ variant, qtyReceived, qtyAvailable, qtyReserved, qtySold, qtyReturned, qtyDamaged }],
status: ACTIVE|EXHAUSTED|QUARANTINED, notes
```
#### `stock_movements` (immutable)
```
variant, batch, type: RECEIVE|RESERVE|RELEASE|SALE|RETURN_RESTOCK|DAMAGE|ADJUST|CANCEL,
qty (+/-), balanceAfter, refType: ORDER|MANUAL_RETURN|MANUAL, refId, actor, note
```
#### `carts`, `wishlists`
```
cart: customer, items[{ variant, qty, addedAt }], couponCode?   // prices never stored
wishlist: customer, product, addedAt   // unique {customer, product}
```
#### `orders`
```
orderNo, customer?, guest{name,email,phone}?, 
items[{ product, variant, name, sku, color, size, image, hsnCode, gstPercent,
        batchNo, batch, mrp,
        sellingPrice (Younora price per unit), resalePrice? (per-unit price printed on the customer invoice for reseller orders = price + allocated margin),
        qty, discount, taxableValue, gstAmount, lineTotal,
        itemStatus: ACTIVE|CANCELLED|RETURNED }],
shippingAddress{snapshot}, billingAddress{snapshot},
pricing{ itemsTotal, discount, couponCode, couponDiscount, prepaidDiscount, taxableAmount, gstTotal{cgst,sgst,igst}, shippingFee, codFee, roundOff,
         grandTotal (= orderTotal, what Younora is owed), finalPrice (= grandTotal for normal orders), payableNow (online amount), codCollectAmount },
payment{ method: ONLINE|COD, status: PENDING|PAID|FAILED|REFUNDED|PARTIAL_REFUND|COD_PENDING|COD_COLLECTED, paidAt },
status, statusHistory[{status,at,by,note}],
codConfirmation{required,status,at}, packingProof[{url,type,at,by}],
reselling{ isResellerOrder, reseller, orderTotal, finalPrice, margin, endCustomer{name,phone}, settlementMode: PREPAID_OFFLINE|COD_WALLET,
           marginStatus: NONE|EXPECTED|OFFLINE|PENDING|AVAILABLE|PAID|CANCELLED|REVERSED, eligibleAt?, creditedAt? },
invoices[ref], shipment (ref), expiresAt, idempotencyKey (unique), source: WEB|ADMIN, notes[]
```
Indexes: `orderNo`, `customer+createdAt`, `status+createdAt`, `idempotencyKey`, `reselling.reseller+createdAt`.
#### `payments`
```
order, method, provider: RAZORPAY|COD, amount, currency,
razorpayOrderId, razorpayPaymentId, status: CREATED|AUTHORIZED|CAPTURED|FAILED|REFUNDED|PARTIAL_REFUND,
refunds[{ razorpayRefundId, amount, status, reason, at, manualReturn? }], webhookEvents[{ eventId, type, receivedAt }]
```
#### `invoices`
```
order, type: STANDARD|RESELLING|INTERNAL, number, financialYear, pdfUrl,
issuedTo: { name, address, gstin? }, totals{...}, generatedAt
```
- **STANDARD** — normal order, customer-facing, batch per line.
- **RESELLING** — reseller order, customer-facing, shows the **final price** (price + allocated margin) and **no margin, no base price, no batch** (default). This is what goes with the parcel. Series `RINV/2627/00001`.
- **INTERNAL** — reseller order only, Younora's own record (order total, margin, reseller, batch). CRM only. Uses the `INV` series.
Series and tax treatment are configurable `[CONFIRM with CA]` (see `settings.reselling.invoiceMode`).

#### `shipments`
```
order, type: FORWARD, provider: BIGSHIP, bigshipOrderId, awb, courier, labelUrl, manifestUrl, trackingUrl,
status: CREATED|PICKUP_SCHEDULED|PICKED_UP|IN_TRANSIT|OUT_FOR_DELIVERY|DELIVERED|NDR|RTO_INITIATED|RTO_DELIVERED|CANCELLED|FAILED,
rawStatus, trackingEvents[], weight, dimensions, charges, attempts, lastError, lastSyncedAt
```
#### `manual_returns`
```
returnNo, order, items[{ orderItem, qty, reason, condition: RESELLABLE|DAMAGED }],
restock (bool), refund{ amount, mode: RAZORPAY|UPI|BANK|NONE, status, razorpayRefundId?, reference?, note },
resellerReversalDone (bool), handledBy, notes, status: OPEN|CLOSED
```
#### `wallet_transactions` (immutable ledger)
```
reseller, type: EARNING|REVERSAL|PAYOUT|ADJUSTMENT, amount (+/-),
status: PENDING|AVAILABLE|PAID|REVERSED, order, orderItem, availableOn, payoutRequest?, note, idempotencyKey (unique)
```
Wallet balances are **always computed** from this ledger.
#### `payout_requests`
```
reseller, amount, methodSnapshot, status: REQUESTED|APPROVED|PAID|REJECTED, utr?, paidAt?, rejectReason?, handledBy?, note
```
#### `reviews`
```
product, variant?, customer, order, rating, title, comment, photos[], fitFeedback?,
status: VISIBLE|HIDDEN|PENDING, hiddenReason?, isVerifiedPurchase, adminReply{text,by,at}, reportedCount, helpfulCount
```
Unique `{customer, product, order}`.
#### `coupons`
```
code (unique), type: PERCENT|FLAT, value, maxDiscount?, minCartValue, scope: ALL|CATEGORY|PRODUCT, scopeIds[],
usageLimit, perUserLimit, usedCount, startsAt, expiresAt, isActive, firstOrderOnly?, paymentMethodRestriction?
```
#### CMS and misc
```
banners: image(desktop,mobile), title, link, position, sortOrder, startsAt, endsAt, isActive
cms_pages: slug, title, content, isActive
home_sections: type, title, config, sortOrder, isActive
enquiries: name, email, phone, message, status: NEW|REPLIED|CLOSED, reply
```
#### `settings` (single document)
```
store{name,email,phone,address,gstin,stateCode,logo},
payments{ onlineEnabled, codEnabled, codMinOrder, codMaxOrder (e.g. 499900 like Meesho's under-₹4,999 rule), codFee, codBlockedPincodes[],
          prepaidDiscount{ enabled, type: FLAT|PERCENT, value, maxAmount, minOrder } },
shipping{ freeShippingAbove, flatFee, pickupAddress, defaultPackaging },
returns{ policyText, windowDays },                 // display only
tax{ pricesInclusiveOfTax },
invoice{ prefix, footerNote, termsText },
reselling{ enabled, autoApprove, minMargin, maxMarginPercent, maxMarginAmount, enforceMrpCap=true, allowOnCOD=true, allowOnPrepaid=true,
           allowWithCoupon=false, holdDays=10 (return window + 2-3 days), minPayout, payoutRequiresKyc=true,
           invoiceMode: FINAL_PRICE|BASE_PRICE (default FINAL_PRICE), senderBranding=false },
notifications{ adminEvents{} }, reviews{ moderationMode: AUTO|HOLD }
```
#### `notifications`, `jobs`, `audit_logs`, `counters`
```
notifications: recipientType: CUSTOMER|ADMIN, recipient, type, title, body, deepLink, data, readAt?   (TTL 90 days)
jobs: type, payload, status: PENDING|RUNNING|DONE|FAILED, attempts, maxAttempts, runAt, lockedAt, lastError, idempotencyKey (unique)
audit_logs (immutable): actor, action, entity, entityId, before (redacted), after (redacted), ip, at
counters: key ("order-2611","invoice-2627","rinvoice-2627","batch-2611","return-2611"), seq   // atomic $inc
```

---

## 8. Core Business Logic Specs

### 8.1 Pricing engine (`modules/pricing`) — single source of truth
Signature: `calculate({ items, coupon, address, paymentMethod, reseller?, settings })`. Inputs come from the client but **every amount is recomputed on the server**.
1. Load current variant prices from DB; line total = `sellingPrice × qty`.
2. Coupon (scope, min cart, limits, expiry). Not allowed with reselling unless `allowWithCoupon`.
3. **Prepaid discount** — only when `paymentMethod = ONLINE` and the rule matches (flat or %, `maxAmount`, `minOrder`). COD gets none (screenshot: COD ₹378, online ₹345, "Save ₹33").
4. GST per line (inclusive or exclusive per setting; intra-state CGST+SGST, else IGST).
5. Shipping fee, COD fee (COD only), round-off.
6. = **`orderTotal`** (stored as `pricing.grandTotal`): the amount Younora is owed for this order.
7. **Reseller margin** (only if `reseller.enabled` and feature allowed): the user's single input is `finalPrice`. `margin = finalPrice − orderTotal`.
   - Validate: integer; `margin ≥ minMargin`; `margin ≤ maxMarginAmount` and `≤ maxMarginPercent × orderTotal`; reseller active; product `resellingEnabled`; payment method allowed.
   - **MRP cap** (`enforceMrpCap`): `margin ≤ Σ(MRP × qty) − Σ(discounted line totals)`, so no unit's customer price exceeds its printed MRP (tax-inclusive). Legal basis `[CONFIRM with CA/lawyer]`: the Packaged Commodities Rules prohibit retail sale above printed MRP and consumer forums treat it as an unfair trade practice.
   - **Allocation:** margin is spread across lines proportionally to line value (rounding remainder to the largest line) and stored as `resalePrice` per unit so the invoice can be reproduced.
8. Output: `{ productPrice, totalDiscounts, prepaidDiscount, orderTotal, margin, finalPrice, payableNow, codCollectAmount, lines[], warnings[] }`.

| Payment | `payableNow` (charged online) | `codCollectAmount` |
|---|---|---|
| ONLINE (any) | `orderTotal` — **never** the final price | 0 |
| COD, normal order | 0 | `orderTotal` |
| COD, reseller order | 0 | `finalPrice` |

**Method switch:** if the payment method changes after the margin was entered, `orderTotal` changes (prepaid discount), so the margin is **recomputed** (`finalPrice − newOrderTotal`), re-validated and the new value is shown to the user. Never silently accept a negative or oversized margin.
**Worked example (golden test):** product 378, prepaid discount 33 → orderTotal 345; reseller enters 400 → margin 55; online payable 345; COD collects 400; customer invoice shows 400.
The commission is computed **from** this breakup and never changes it. **≥ 25 golden unit cases.**

### 8.2 Stock reservation
Atomic `updateOne({_id, stock:{$gte:qty}}, {$inc:{stock:-qty, reservedStock:qty}})` inside a transaction with batch allocation (FIFO). Online unpaid orders hold stock until `expiresAt` (15 min); a job releases expired reservations. Every change writes `stock_movements`.

### 8.3 Order status
State machine in §6.6. Cancellation allowed only before SHIPPED. Illegal transitions rejected; every change appends `statusHistory`, writes an audit entry and emits an event.

### 8.4 Invoices
- Financial-year numbering from `counters`: `INV/2627/00001` (STANDARD, INTERNAL) and `RINV/2627/00001` (RESELLING).
- **Normal order:** one STANDARD invoice (GSTIN, HSN, tax breakup, **batch per line**).
- **Reseller order:** two documents at confirmation — **RESELLING** (customer-facing, final price per item, no margin/base/batch) and **INTERNAL** (CRM only: order total, margin, reseller, batch). Packing slip and courier label for reseller orders show the final price only (COD label shows "Collect ₹final").
- `settings.reselling.invoiceMode`: `FINAL_PRICE` (default, Meesho-like; the customer invoice and GST value use the final price) or `BASE_PRICE` (tax invoice at base price; margin billed separately by the reseller). **Open tax point `[CONFIRM with CA — highest priority]`:** for prepaid reseller orders Younora receives only the order total but the invoice shows the final price, so GST value, input credit and the reseller's own tax status must be decided by the CA before launch.
- PDF via pdfkit, stored privately; downloadable by the right audience only (the reseller can download the customer-facing invoice to forward).

### 8.5 COD rules
Global toggle AND order value within min/max AND pincode serviceable and not blocked AND customer not `codRestricted` (set manually by admin). Optional COD fee. COD reseller orders earn only after COD is marked collected.

### 8.6 Reviews
Only customers with a DELIVERED order containing the product may review (verified). Moderation mode AUTO or HOLD. Admin: hide/show with reason, delete, reply, banned-word auto-hold. Aggregates count VISIBLE only and are recalculated on every change.

---

## 9. Reselling Module (Full Spec, Meesho-Style)

### 9.1 What the research found (and what is inferred)
Meesho's internal CRM is not public. The behaviour below comes from Meesho's own help/academy articles, reseller guides and a community description of the same architecture; the CRM design in §9.8 is **inferred** from these flows.

| Step | Meesho behaviour (public sources) | Younora equivalent |
|---|---|---|
| Sourcing | Reseller shares catalog on WhatsApp/social, collects an order from their own customer | Plain product sharing; no special link in v1 |
| Ordering | Reseller places the order themselves with the **customer's address**; asks "Reselling the order?" and enters a final price | Same: checkout sheet, `finalPrice` input |
| Prepaid | Reseller pays only the listed price online; collecting from the customer is outside the platform | `payableNow = orderTotal`; margin `OFFLINE`, no wallet |
| COD | Reseller enters the final customer amount; the delivery partner collects it | `codCollectAmount = finalPrice` |
| Margin payout | Credited to the reseller after delivery (sources say about 7 business days to 10 days) to bank/wallet | Wallet ledger; `holdDays` default 10; payout request + manual transfer |
| Returns/cancels | Margin is lost when the order is cancelled/returned (complaints from resellers confirm this happens in practice) | Not credited / reversed |
| Invoice | The customer invoice carries the display (final) amount; parcel looks like it came from the reseller | RESELLING invoice at final price; optional sender name on label |
| COD limits | COD only under about ₹4,999 and only on serviceable pincodes; COD restricted for repeat offenders | `codMaxOrder`, pincode block-list, `codRestricted` |
| Prepaid push | Prepaid discounts to reduce COD/RTO | `prepaidDiscount` setting |
| Tax | Earnings are taxable; TDS may apply | CA decision before payouts go live |

### 9.2 Settlement model (decided: hybrid, as Meesho)
- **Prepaid reseller order:** reseller pays `orderTotal` via Razorpay. The reseller collects `finalPrice` from their customer themselves. Younora records the margin on the order (`marginStatus = OFFLINE`) for the reseller's own records but creates **no wallet entry and holds no margin money**.
- **COD reseller order:** the courier collects `finalPrice` from the end customer and remits it to Younora. Younora keeps `orderTotal` and owes the reseller `margin`. A wallet earning is created only after **delivery + COD collected**, then held for `holdDays`.
- Alternative "platform collects final price online too" is **not** v1 (more money handling and compliance).

### 9.3 Onboarding
Logged-in customer taps "Reselling the order?" the first time → `POST /reseller/activate` creates the profile (`resellerStatus = APPROVED` when `autoApprove`, else `PENDING` until admin approves). PAN/bank-or-UPI details and KYC are required **before the first payout**, not before ordering. Admin can suspend or freeze a reseller. `[CONFIRM open vs approval mode]`

### 9.4 Margin rules
| Rule | Detail |
|---|---|
| Single user input | `finalPrice` (rupees in the UI, paise in the API); margin is derived |
| Limits | `minMargin`, `maxMarginAmount`, `maxMarginPercent` (admin settings), per-product `resellingEnabled` |
| MRP cap | `margin ≤ Σ(MRP×qty) − Σ(discounted line totals)`; **the spread between your MRP and selling price is the reseller's maximum room — set MRPs accordingly** |
| Coupons | Blocked on reseller orders by default (`allowWithCoupon`) |
| Payment methods | `allowOnCOD`, `allowOnPrepaid` flags |
| Locking | Margin, final price and per-line `resalePrice` are snapshotted on the order; later settings changes never alter old orders |
| Not in margin | Shipping fee and COD fee belong to `orderTotal`, not to the reseller |

### 9.5 Margin lifecycle (COD)
```mermaid
stateDiagram-v2
  [*] --> EXPECTED : COD reseller order placed
  EXPECTED --> CANCELLED : cancelled or RTO
  EXPECTED --> PENDING : delivered and COD collected, hold starts
  PENDING --> AVAILABLE : hold days passed, job releases
  PENDING --> REVERSED : manual return during hold
  AVAILABLE --> REVERSED : manual return after release
  AVAILABLE --> PAID : payout marked paid
  CANCELLED --> [*]
  REVERSED --> [*]
  PAID --> [*]
```
Ledger rows (`wallet_transactions`) are created from `PENDING` onward; `EXPECTED` lives only on the order. Reversals are **new negative rows**, proportional for partial returns. If a reversal arrives after payout, the balance may go negative: it is offset against future margin and payouts are blocked while negative; admin can write off with an audited ADJUSTMENT `[CONFIRM policy]`. All steps idempotent via `idempotencyKey = <type>:<orderId>[:<returnId>]`.

### 9.6 Payouts
Request rules: KYC verified (if required), amount ≥ `minPayout`, ≤ available balance, one open request, checked inside a transaction. Admin approves/rejects (reason) and **marks PAID with the bank UTR** after paying outside the app; CSV export for bulk bank transfers. Automatic payouts are deferred. TDS/PAN/GST on payouts `[CONFIRM with CA before launch]`.

### 9.7 Privacy matrix (server-side `resellingView` serializer)
| Detail | End customer (parcel, invoice, tracking, notifications) | Reseller (own orders) | Staff without `resellers.view-sensitive` | Staff with it |
|---|---|---|---|---|
| Final price | Shown | Shown | Shown | Shown |
| Order total (base) | **Hidden** | Shown | Hidden on reseller orders | Shown |
| Margin | **Hidden** | Own only | Hidden | Shown |
| Reseller identity / payout details | **Hidden** | Own only | Hidden | Shown (payout details masked) |
| Cost price / supplier | Hidden | Hidden | Hidden (`inventory.view-cost`) | Per permission |
| Batch number | Public batch search only | Hidden | Inventory screens only | Shown |
| End-customer phone/address | Own | Shown (they supplied it) | Full (needed to ship) | Full |
`resellers.view-sensitive` (already in the permission list) controls margin, base total and reseller identity. **Automated leak tests** assert forbidden keys never appear in customer-facing PDFs, labels, courier payloads, tracking responses and notifications.

### 9.8 What the CRM must handle
1. **Resellers:** `GET /admin/resellers`, `GET /:id`, `PATCH /:id/status` (approve/reject/suspend/reactivate/freeze), `PATCH /:id/kyc` (verify/reject), `GET /:id/wallet`, `POST /:id/wallet/adjust`, `GET /admin/wallet-transactions`, `GET /admin/payouts`, `POST /admin/payouts/:id/approve · /reject · /mark-paid` (UTR), `GET /admin/payouts/export`, `GET /admin/reselling/orders`, `GET /admin/reselling/invoices`, `GET /admin/reselling/invoices/:id/pdf`, `GET /admin/reports/reseller-margins`, `GET /admin/reports/reseller-liability`, `PATCH /admin/products/:id/resell`.
2. **Orders:** "Reseller order" badge; columns order total, final price, margin, settlement mode, margin status (sensitive columns permission-gated); margin never on printables.
3. **Margin ledger:** per-reseller ledger, balances computed from the ledger, reconciliation report (ledger sum = balance).
4. **Payout queue:** requested/approved/paid/rejected, UTR entry, CSV export, guards (KYC, min payout, negative balance).
5. **COD liability and reconciliation (finance):** per period — COD collected at final price, of which Younora revenue (order total), margin owed to resellers (pending / available), margin paid, outstanding liability. Courier COD remittance should match collected final prices.
6. **Reselling Invoices section:** RESELLING and INTERNAL invoices, filter by reseller/date/order, download PDF.
7. **Settings:** everything under `settings.reselling` plus `payments.prepaidDiscount` and COD max; **product toggle** `resellingEnabled`.
8. **Reports:** margins by period, top resellers, return/RTO rate reseller vs normal orders, liability report.
9. **Audit:** every settings change, KYC decision, payout decision, wallet adjustment.

### 9.9 Abuse controls
Margin caps and MRP cap; hold period; reversal on cancel/RTO/return; new-reseller daily order cap; flags for many orders to one address or phone; `codRestricted` for repeat offenders (manual, set by admin); wallet freeze and suspension; immutable idempotent ledger; payout details encrypted; permissioned and audited payout actions.

### 9.10 Optional (default off): sender branding
Meesho asks for a sender name/address on reseller orders so the parcel looks reseller-shipped. Optional `senderName` on the reseller profile, printed on the label if Bigship supports it `[VERIFY]` and `settings.reselling.senderBranding` is on.

---

## 10. Manual Returns Register
There is **no customer-facing return flow**. The storefront shows a Return Policy page and a "Need to return? Contact us" block. Staff record the outcome in CRM → Manual Returns:
- Select order + items + qty, reason, condition (RESELLABLE / DAMAGED).
- **Restock** → quantity returns to the ORIGINAL batch (`RETURN_RESTOCK` ledger row). Damaged → `DAMAGE` row and batch `qtyDamaged`.
- **Refund** → Razorpay refund (idempotent, partial allowed) or manual UPI/bank with a recorded reference, or none. Refund amount proration (coupon/GST) is calculated by the pricing helper.
- **Reseller order** → automatic wallet `REVERSAL` for the returned items' margin.
- Order item status → `RETURNED`; everything audited.
Flow diagram: §6.5.

---

## 11. Batch System & Batch Search

- **A batch = one received lot of one product**, holding quantities per variant (§7.2).
- **Number format:** `YNR-<YYMM>-<AUD>-<SEQ4>`, e.g. `YNR-2611-WMN-0042`, generated atomically from `counters`. Admin may enter a custom unique value `[CONFIRM]`.
- **Allocation:** FIFO. If an order line spans two batches, split into two allocation entries. `batchNo` is snapshotted on the order line.
- **Receiving:** creates/updates a batch, raises variant stock, writes `RECEIVE` ledger rows.
- **Low stock:** emits `stock.low` / `stock.out` once per threshold crossing.

| Side | Endpoint | Input | Result |
|---|---|---|---|
| CRM | `GET /admin/batches/search?q=` | partial batch no., product name, SKU | Batch card: product, variants and remaining qty, received date, supplier, cost (needs `inventory.view-cost`), **orders sold from it**, manual returns/damages, product link |
| Customer | `GET /store/batch/:batchNo` | exact batch no. (on tag/invoice) | **Public-safe only:** product name, image, color/size in that batch, "Authentic Younora batch", product link. No cost, supplier, stock counts, buyers. Rate-limited, whitelist serializer |

---

## 12. In-App Notification System (v1)
- Persistent `notifications` collection + REST + **Socket.IO** rooms: `customer:<id>`, `admin:<id>`, `admin:perm:<permission>`. Socket auth uses the same JWT (audience checked).
- Templates in code (`templates.js`). Customers can toggle offers; transactional always on.
- Web Push is an **optional later phase** (§24).

| Event | Customer | Admin / Staff |
|---|---|---|
| `order.placed` | ✅ | ✅ new order |
| `payment.failed` | ✅ | ✅ |
| `order.shipped/out_for_delivery/delivered` | ✅ | — |
| `order.cancelled` | ✅ | ✅ |
| `shipment.failed` | — | ✅ retry needed |
| `stock.low` / `stock.out` | — | ✅ |
| `review.created` | — | ✅ |
| `reseller.applied` | — | ✅ |
| `reseller.approved` | ✅ reseller | — |
| `reseller.margin.pending` / `available` / `reversed` | ✅ reseller | — |
| `payout.requested` | — | ✅ |
| `payout.paid` | ✅ reseller | — |
| `manual_return.recorded` | — | (audit only) |

Endpoints: `GET /notifications`, `PATCH /notifications/:id/read`, `PATCH /notifications/read-all`, `GET /notifications/unread-count`.

---

## 13. Bigship Integration `[VERIFY everything against official docs and sandbox before coding]`
Capabilities: auth/token cache, serviceability and rates, pickup warehouse setup, create forward shipment, AWB/courier selection, label/manifest, pickup request, tracking (webhook if available + cron sync), cancel, NDR/RTO visibility. **No reverse pickup** (returns are manual). Courier **order value and COD amount come from the order** (`codCollectAmount`: `finalPrice` for reseller COD orders, otherwise `orderTotal`); label/slip never show margin. Optional reseller sender name on the label `[VERIFY]`.

Adapter interface (`shipping/providers/provider.interface.js`): `checkServiceability`, `getRates`, `createShipment`, `generateLabel`, `schedulePickup`, `track`, `cancel`, `parseWebhook`.

Reliability: shipment creation is a **job** with retry/backoff (5 attempts), stores `lastError`, emits `shipment.failed`; CRM shows **Retry** and **manual AWB entry**. Idempotent (skip if `bigshipOrderId` stored). Status mapping table in `bigship/mapper.js`; unknown statuses keep `rawStatus` without crashing. Webhook secured by secret/IP allowlist; cron fallback every N minutes.

---

## 14. Payments (Razorpay + COD)
- Amount always computed server-side, sent in paise. Razorpay order `receipt = orderNo`, `notes.orderId`.
- **Webhook is the source of truth** (`payment.captured`, `payment.failed`, `refund.processed`, `refund.failed`, `order.paid` `[VERIFY]`). Verify `X-Razorpay-Signature` on the **raw body**; store event ids; ignore duplicates.
- Client `/payments/razorpay/verify` is for instant UI only.
- Handle tab-closed-after-pay, failed-then-retry, amount mismatch (flag), expired pending orders (release stock).
- Refunds via Razorpay refund API (partial allowed), idempotent, stored on `payments.refunds[]`.
- COD: `COD_PENDING` → `COD_COLLECTED` on delivery or manual mark. COD refunds are manual (UPI/bank reference).
- Admin controls: COD toggle (audited, permission `payments.settings`), limits, fee, blocked pincodes, online ON/OFF.

---

## 15. Folder Structure

### 15.1 Monorepo
```
younora/
├─ apps/
│  ├─ backend/       # Node + Express API   (built first)
│  ├─ crm/           # React + Vite admin   (built second)
│  └─ storefront/    # Next.js customer site + reseller panel (built third)
├─ packages/
│  └─ shared-constants/   # roles, permissions, statuses, enums
├─ docs/
│  ├─ PLAN.md  ·  phases/ (PROGRESS.md, B*-signoff.md, F*-signoff.md)  ·  api/ (OpenAPI, Postman, samples/)  ·  decisions/
├─ reference/        # old Green Tree code, read-only, git-ignored
├─ PROJECT_RULES.md  # copy of §2 and §3
├─ .github/workflows/ · .editorconfig · .prettierrc · eslint.config.js · package.json (workspaces)
```
### 15.2 Backend
```
apps/backend/src/
├─ server.js  app.js
├─ config/    env.js db.js cloudinary.js razorpay.js mail.js
├─ core/
│  ├─ errors/  http/  events/ (eventBus, events.js)  jobs/ (runner, registry)  logger.js
│  ├─ middleware/ authenticate authorize rateLimit validate upload idempotency
│  ├─ mail/ mailer.js        └─ utils/ money.js slug.js counters.js crypto.js cookies.js dates.js
├─ modules/
│  ├─ auth/  users/ (adminUser, customer, address, refreshToken models)  audit/
│  ├─ notifications/  catalog/ (audience category subcategory attribute sizeChart product variant)
│  ├─ inventory/ (batch, movements, allocation, batchSearch)  storefront/ (public read)
│  ├─ wishlist/  cart/  pricing/  coupons/  settings/
│  ├─ checkout/  orders/ (+invoices)  payments/
│  ├─ shipping/ (providers/bigship, jobs)  reselling/ (profile, margin, wallet, payouts, resellingView)
│  ├─ manualReturns/  reviews/  cms/  enquiry/  reports/
├─ jobs/    # cron registrations: release reselling holds, expire unpaid orders, tracking sync
├─ seed/    # admin.seed.js, taxonomy seed, demo data
└─ tests/   # unit/ integration/ e2e/ helpers/
```
Each module: `<name>.model.js · .validation.js · .routes.js · .controller.js · .service.js · .events.js · README.md`.

### 15.3 CRM and storefront
```
apps/crm/src/        app/ (router, providers, guards)  components/ (ui, layout, data, form)
                     features/ (auth dashboard catalog inventory orders shipping manualReturns reviews customers
                                resellers coupons cms settings staff notifications reports)
                     lib/ (axios, socket, formatters)  store/  styles/
apps/storefront/src/ app/ (shop, checkout, account, reseller, auth, content, batch)
                     components/ (ui, layout, product, cart, checkout, review, reseller, notification)
                     features/  lib/  styles/   public/ (manifest, icons)
```

---

## 16. API Surface
Base `/api/v1`. **Pub** = public, **C** = customer, **R** = approved reseller, **A** = admin/staff with permission.

### 16.1 Auth and profile
| Endpoint | Access |
|---|---|
| `POST /auth/admin/login · /logout · /refresh` | Pub / A (cookie `ynr_admin_rt`, path `/api/v1/auth/admin`) |
| `GET/PATCH /admin/me`, `POST /admin/me/change-password` | A |
| `POST /auth/customer/register · /login · /logout · /refresh · /forgot-password · /reset-password · /verify-email · /resend-verification` | Pub / C (cookie `ynr_cust_rt`, path `/api/v1/auth/customer`) |
| `GET/PATCH /me`, `POST /me/change-password` | C |
| `/addresses` CRUD, `PATCH /addresses/:id/default` | C |
| `/admin/staff` CRUD + deactivate/reactivate | A (`staff.manage`) |
| `GET /admin/audit-logs` | A (`audit.read`) |

### 16.2 Catalog, inventory (admin)
`CRUD /admin/audiences · categories · subcategories · attributes · size-charts`; `CRUD /admin/products` (+ `/variants` upsert, `/duplicate`, `/status`); `POST /admin/products/import · GET /export · GET /import/template`; `POST /admin/uploads`, `DELETE /admin/uploads/:publicId`;
`CRUD /admin/batches`, `POST /admin/batches/:id/receive`, `GET /admin/batches/search`, `POST /admin/inventory/adjust`, `GET /admin/inventory/movements · /low-stock`, `GET /admin/reports/batch-wise`.

### 16.3 Storefront public
`GET /store/home · /menu · /products · /products/:slug · /products/:slug/similar · /search · /search/suggest · /filters · /pincode/:pin · /pages/:slug · /banners`, **`GET /store/batch/:batchNo`**, `POST /store/enquiry`.

### 16.4 Customer actions
`/cart` (GET, add, qty, remove, apply/remove coupon, merge-guest), `/wishlist`, `POST /checkout/preview`, `POST /checkout/place` (both accept `paymentMethod` and optional `reseller: { enabled, finalPrice }`), `POST /payments/razorpay/verify`, `POST /payments/razorpay/retry/:orderId`, `GET /orders`, `GET /orders/:id`, `POST /orders/:id/cancel`, `GET /orders/:id/invoice`, `GET /orders/:id/track`, `POST /reviews`, `GET /me/reviews`, `PATCH/DELETE /reviews/:id`, `POST /reviews/:id/report`, `POST /reviews/:id/helpful`, notifications (§12).

### 16.5 Reseller (R)
`GET /reseller/settings` (public limits for the UI), `POST /reseller/activate` (C), `GET/PATCH /reseller/profile` (business name, sender name, payout details, KYC submit), `GET /reseller/orders`, `GET /reseller/summary` (expected / pending / available / paid / reversed), `GET /reseller/wallet` (balances + ledger), `POST /reseller/payouts`, `GET /reseller/payouts`, `GET /reseller/orders/:id/invoice` (customer-facing invoice).

### 16.6 Webhooks
`POST /webhooks/razorpay`, `POST /webhooks/bigship` `[VERIFY]`.

### 16.7 Admin operations
Orders: `/admin/orders` (list/filter/search/export), `/:id`, `PATCH /:id/status`, `POST /:id/cancel`, `/packing-proof`, `/notes`, `/shipment/retry`, `/shipment/manual-awb`, `GET /label · /invoice · /packing-slip`, `POST /admin/orders/manual`, `/mark-cod-collected`, `/refund`.
Shipments: `/admin/shipments` (list, sync, pickup).
**Manual returns:** `POST/GET /admin/manual-returns`, `GET/PATCH /:id`, `POST /:id/refund`.
**Resellers:** `GET /admin/resellers`, `PATCH /:id/approve · /reject · /suspend · /reactivate`, `GET /:id/wallet`, `POST /:id/wallet/adjust`, `GET /admin/payouts`, `POST /admin/payouts/:id/mark-paid · /reject`, `GET /admin/reselling/orders`, `GET /admin/reselling/invoices`, `GET /admin/reselling/invoices/:id/pdf`.
Reviews: `/admin/reviews` (list, hide, show, reply, delete, bulk). Customers: `/admin/customers` (list, `/:id`, `/block`, `/cod-restrict`, `/notes`). `/admin/coupons`, `/banners`, `/home-sections`, `/pages`, `/enquiries` CRUD. `/admin/settings` (GET/PATCH by section incl. `reselling`, `payments`), `/admin/dashboard/*`, `/admin/reports/*`.

---

## 17. Backend Phase Plan (B0–B13)

> **Each phase is a complete specification.** The agent follows §2 for every phase: briefing → permission → code → sign-off → commit + tag → stop. "Tag" below is the tag proposed in the final hand-over.
> Estimates assume one developer with AI help.

### Phase B0 — Foundation ✅ *(done, tag v0.0.0)*
Monorepo, lint/format, Express 5 app, env validation, pino, helmet/CORS/rate-limit, error + response format, health endpoints, Jest setup, CI.

---

### Phase B1 — Auth, Users, Roles & Permissions *(4–5 d, tag v0.1.0)*
**Status:** Slice 1 (models + constants) done. **Resume at Slice 2.** Locked decisions below must not change without the owner's approval.

**Goal:** Secure authentication for admins (CRM) and customers (storefront), staff permissions, addresses, and the audit trail.

**Locked decisions**
1. Only `packages/shared-constants` is shared. Zod schemas live in each module's `<name>.validation.js`.
2. Tokens: access JWT 15 min (`aud` = `younora:admin` or `younora:customer`); refresh token random, stored **hashed** in `refresh_tokens`, rotated on every use, family revoked on reuse (10-second grace window for parallel calls), max 10 sessions/user.
3. Cookies: `ynr_admin_rt` (path `/api/v1/auth/admin`) and `ynr_cust_rt` (path `/api/v1/auth/customer`), httpOnly, SameSite=Lax, Secure outside local.
4. `authenticate` loads the user from the **database**; role and permissions come from the DB, not the token. `SUPER_ADMIN` bypasses permission checks. Inactive/blocked users get 401/403 even with a valid token. Access tokens issued before `passwordChangedAt` are rejected.
5. Lockout: 5 failed logins → locked 15 minutes (admins and customers), plus IP rate limit. Generic error "Invalid email or password". Emails lowercased.
6. `forgot-password` always returns the same 200. Reset/verify tokens are hashed, expiring, single use. Password change/reset revokes other sessions.
7. Customer login is **email + password** with email verification (no SMS). Mailer via Nodemailer (`jsonTransport` in tests); never log tokens.
8. A Super Admin cannot deactivate themselves or the last active Super Admin.
9. Addresses: max 10, hard delete (orders keep snapshots), promote another default when the default is deleted, pincode 6 digits, phone 10-digit Indian.
10. Seed script is idempotent and refuses the placeholder password in production.
11. Audit log is immutable (no update/delete routes) and redacts password hashes, tokens and payout details.
12. `resellerStatus` is the single source of truth; `isReseller` is a virtual.

**Slices**
1. Models and constants ✅ (adminUser, customer, address, refreshToken, permissions).
2. Admin auth: token utils, cookies helper, `authenticate`, `authorizeRole`, `requirePermission`, admin login/logout/refresh/me, seed script.
3. Staff CRUD (`/admin/staff`, create, list, get, update, deactivate, reactivate).
4. Customer auth: register, login, logout, refresh, forgot/reset, verify-email, resend-verification, mailer.
5. Profiles and addresses: `/me`, `/admin/me`, change-password, address CRUD with atomic default switching.
6. Audit module (`logAction`, `GET /admin/audit-logs`) wired into staff changes, permission changes, password changes, admin login; final hardening and Postman collection.

**Tests:** wrong password, lockout and unlock, expired/invalid token, refresh rotation, reuse detection, grace window, customer token rejected on admin routes (and vice versa), staff without permission gets 403, permission change effective on next request, deactivated/blocked user rejected, reset-token expiry and single use, password change revokes sessions, cookie flags, last-Super-Admin protection, address default switching and ownership isolation, audit redaction.
**Gate:** security review of the whole auth diff by the owner.

---

### Phase B2 — In-App Notifications *(2–3 d, v0.2.0)*
**Goal:** Event bus and in-app notifications so every later phase only emits events.
**Build:** `core/events/eventBus.js` + `events.js`; `notifications` model with TTL; service (create, list paginated, unread count, mark read/all, delete); Socket.IO server with JWT auth and rooms (`customer:<id>`, `admin:<id>`, `admin:perm:<perm>`); template registry; preference check; dev-only test emitter.
**Endpoints:** §12.
**Tests:** notification saved; delivery only to the right room; unauthenticated socket rejected; read/unread counts; preferences respected; admin permission room routing.
**Gate:** test emitter shows a live toast in a simple dev HTML page.
**Out of scope:** Web Push, email notifications, business events.

---

### Phase B3 — Catalog Taxonomy, Attributes, Size Charts, Media *(3 d, v0.3.0)*
**Build:** audience (seed Men/Women/Kids), category, subcategory with ObjectId refs, slug generation, sort, active flags, soft delete; attributes; size charts; Cloudinary upload service (folder per entity, type/size limits, delete by publicId); `/store/menu` tree (public).
**Reuse:** `reference/` cloudinary config and upload ideas.
**Tests:** unique slugs, cannot delete category with active products, tree ordering, upload rejects wrong type/size, permission checks (`categories.manage`).
**Gate:** manage tree and size charts end-to-end in Postman.

---

### Phase B4 — Products & Variants *(6–8 d, v0.4.0)* — *heart of the catalog*
**Build:** `products` + `variants`; create/update product with **color-wise images** and a **variant matrix** in one transaction; per-variant MRP/base price/cost/stock/SKU (auto `YNR-<CAT>-<PROD>-<COLOR>-<SIZE>`), barcode optional; validations (price ≤ MRP, unique SKU, unique product+color+size, ≥1 image per color, HSN/GST); denormalised `priceRange`/`totalStock`; status workflow; flags incl. `resellingEnabled`; duplicate; soft delete; admin list with search/filter/sort/pagination/low-stock; **Excel/CSV import/export** with template, dry-run and row-error report; audit on price/stock edits. Cost price visible only with `inventory.view-cost`.
**Tests:** matrix create/edit (add/remove size/color), per-size price, duplicate SKU rejected, rollback on failure, import bad rows report, denormalised fields correct, permissions.
**Gate:** create 10 realistic Younora products via API (men/women/kids, multi colour/size) and review the data shape.

---

### Phase B5 — Inventory & Batches *(4–5 d, v0.5.0)*
**Build:** `batches`, `stock_movements`, `counters`; batch number generator (atomic); receive stock; manual adjust (mandatory reason), damage write-off, quarantine; **FIFO allocation service** `allocate(variantId, qty)` returning batch splits; low-stock events; batch reports (stock/sold/damaged by batch); stock-receive Excel import; **CRM batch search** (§11).
**Tests:** batch number uniqueness under parallel requests; FIFO across batches; stock never negative; ledger sums equal stock; low-stock event emitted once per crossing; search by partial batch/product/SKU; cost hidden without permission.
**Gate:** 50 parallel reserve attempts on stock 10 → exactly 10 succeed.

---

### Phase B6 — Storefront Read APIs *(4–5 d, v0.6.0)*
**Build:** listing with filters (size, color, price, fabric, rating, discount, in-stock), sort, pagination, facets; product detail by slug (variants grouped by colour, size availability, size chart, rating placeholder); search + suggestions; similar products; home/banners/sections read; wishlist; **public batch lookup** (§11); ETag/cache headers.
**Tests:** every filter combo; pagination edges; draft/hidden never exposed; price filter uses variant prices; batch lookup returns only whitelisted fields and is rate-limited; typical response < 300 ms on dev data.
**Gate:** listing and detail contracts frozen in OpenAPI (frontend depends on them).

---

### Phase B7 — Cart, Pricing Engine, Coupons, Settings *(5–6 d, v0.7.0)*
**Build:** pricing module per §8.1 (pure functions + service), signature `calculate({ items, coupon, address, paymentMethod, reseller?, settings })`: **prepaid discount (online only)**, coupons, GST, shipping, COD fee, and the **reseller margin step** (`finalPrice` input → margin, min/max/MRP-cap validation, proportional line allocation, `payableNow` and `codCollectAmount` outputs, recompute on payment-method switch); coupons CRUD + validation engine; cart (variant-aware, max qty, stock checks, guest merge, price/stock change warnings); settings module (store, GST, shipping, payments incl. prepaid discount and COD max, `reselling` limits, reviews mode) with audit; pincode serviceability stub (local table until B9).
**Tests:** **≥ 25 golden pricing cases** (coupon types, GST modes, intra/inter-state, rounding, COD fee, free shipping, **prepaid discount on online only, reseller margin min/max/MRP cap, margin recompute when payment method switches, multi-line margin allocation with rounding remainder, coupon blocked on reseller order, feature flag OFF = unchanged results, and the worked example 378 → 345 → 400 (margin 55)**); coupon abuse; qty > stock; removed variant; guest merge.
**Gate:** pricing tests reviewed and approved by the owner (+ CA review of GST logic).

---

### Phase B8 — Checkout, Orders, Payments, Invoices *(8–10 d, v0.8.0)* — *highest risk*
**Build:** `orders`, `payments`, `invoices`; numbering; `checkout/preview` and `checkout/place` (idempotency key, transactional): recalc → COD rules → reserve + allocate batches → order snapshot incl. `batchNo`, base price, margin; Razorpay create (**amount = `payableNow` = order total, never the final price**)/verify/**webhook** (raw body, signature, event log), retry, expiry job; COD flow + mark collected; order lifecycle service (§6.6), cancel rules, admin status updates, **manual (phone) order**, packing proof; **INTERNAL invoice PDF** (batch per line, GST breakup) and **RESELLING invoice PDF** (hidden fields stripped), packing slip; refund service (cancel before ship); events to notifications; customer/admin order APIs and export. Reseller orders persist `order.reselling` (order total, final price, margin, end customer, settlement mode, `marginStatus`) and per-line `resalePrice`; RESELLING + INTERNAL invoices generated; packing slip shows final price only (earnings logic comes in B10).
**Tests:** tampered price/margin ignored; duplicate submit → one order; two buyers last item → one wins; webhook replay idempotent; webhook before/after client verify; pay fail then retry; expiry releases stock; COD disabled/rules; invoice batch and totals correct; reselling invoice contains no margin/batch; illegal transitions rejected; refund idempotent.
**Gate:** full e2e (browse → cart → checkout → Razorpay test pay → order → invoice) green, plus manual test with Razorpay test cards/UPI.

---

### Phase B9 — Shipping with Bigship *(6–8 d, v0.9.0)*
**Build:** read Bigship docs and sandbox first; save samples to `docs/api/samples/`; client (token cache, retry, timeout, error normalisation); provider interface + mapper + status table; serviceability/rates wired to `/store/pincode/:pin` and checkout; **shipment job** (queue, retry, backoff, idempotency, weight/dimensions); label/manifest, pickup, cancel; tracking webhook + cron fallback updating order status and emitting events; admin retry, force-sync, manual AWB, shipments list; COD reconciliation (delivered → COD collected); **courier order value and COD amount come from the order (`codCollectAmount`, i.e. final price for reseller COD orders)**; label/slip never show margin; optional reseller sender name on label `[VERIFY Bigship support]`.
**Tests:** sandbox e2e; API down → order still created, job retries, admin alerted; duplicate job → one shipment; unknown status handled; cancel after AWB; webhook auth.
**Gate:** 3 real sandbox shipments (prepaid, COD, cancelled) reflected correctly in CRM data.

---

### Phase B10 — Reselling: Activation, Margin Lifecycle, Wallet & Payouts *(6–8 d, v0.10.0)*
**Context:** margin pricing, validation and order storage were built in B7/B8. B10 builds everything that happens **after** the order (spec §9).
**Build:** reseller activate/profile (auto-approve or admin approval; encrypted payout details and KYC fields); `GET /reseller/settings`; `marginStatus` transitions; **earning creation when a COD reseller order is DELIVERED and COD collected** (idempotent EARNING row `PENDING`, `availableOn = delivered + holdDays`); **hold-release job** (`PENDING → AVAILABLE`); cancel/RTO → `CANCELLED` (never credited); prepaid reseller orders → `OFFLINE` (no ledger rows); `reverseMargin(order, items)` service (proportional, new negative rows, negative-balance policy) used by B11; payout request rules (KYC, min payout, balance, one open request, transaction) with admin approve/reject/mark-paid (UTR) and CSV export; admin wallet adjust (audited); reseller orders/summary/wallet/payouts endpoints; customer-facing invoice download for the reseller; `resellingView` serializer (§9.7); admin reselling orders/invoices (+PDF); reseller margin and **COD liability** reports; abuse flags (daily cap for new resellers, many orders to one address/phone); notifications.
**Tests:** earning created exactly once on delivery (idempotent, concurrent-safe); hold release; prepaid creates no ledger row; COD earning only after collection; cancel/RTO never credited; partial and full reversal math; reversal after payout → negative balance blocks payout; balance equals ledger sum (reconcile script); payout cannot exceed available or run twice; KYC gate; encrypted fields never returned in plain text; permission checks; **leak tests** (margin/base/reseller never in customer-facing invoice data, label, slip, courier payload, tracking, notifications).
**Gate:** scenarios pass end to end: (1) COD reseller order → delivered → hold → available → payout paid; (2) prepaid reseller order → no wallet entry; (3) COD order RTO → nothing credited; (4) return after credit → reversal; (5) screenshot example 378/345/400/55.

---

### Phase B11 — Manual Returns & Reviews *(4–5 d, v0.11.0)*
**Build:** manual returns register (§10): create/list/get/update, restock to original batch, damage write-off, Razorpay refund (idempotent, partial) or manual refund record, reseller wallet reversal, item status RETURNED, audit; reviews (verified purchase, one per product per order, photos, fit feedback, public list/helpful/report, admin list/filter/hide/show/reply/delete/bulk, banned-word hold, moderation mode, aggregate recalculation, `review.created` event).
**Tests:** return updates stock, batch, ledger, refund and wallet consistently; refund idempotency; partial refund proration; unverified/duplicate review blocked; hidden review excluded from public + aggregates; aggregate math; permissions.
**Gate:** 4 scenarios walked through (resellable restock, damaged, partial refund, reseller-order return) with correct stock/ledger/refund/wallet results; product API returns real rating summary.

---

### Phase B12 — CMS, Enquiry, Dashboard, Reports *(4–5 d, v0.12.0)*
**Build:** banners, home sections, static pages, announcement bar (admin CRUD + public read); enquiries with status/reply; dashboard KPIs (sales 1/7/30d, orders by status, AOV, top products/categories, low stock, pending reviews, COD vs prepaid, reselling sales and payouts due); reports (sales, GST invoice-wise, batch-wise, manual returns, reseller margins and COD liability, customers) with Excel/CSV export; audit viewer filters; scheduled jobs registry.
**Tests:** aggregations vs seeded data; date boundaries in IST; export content; jobs idempotent.
**Gate:** dashboard reconciles with raw orders on a seeded dataset.

---

### Phase B13 — Hardening, Docs & Backend Release *(4–6 d, v1.0.0-rc.1)*
**Build:** security pass (§20), dependency audit, CORS whitelist, per-route rate limits, payload limits; indexes review, slow queries, pagination everywhere, compression; request ids, error tracking `[CONFIRM Sentry]`; full OpenAPI + Postman, env docs, runbooks (webhook failures, stuck shipments, stock mismatch repair); backup/restore drill; demo seed; load test (k6/Artillery); deploy to staging with Razorpay test + Bigship sandbox.
**Gate (BACKEND RELEASE CANDIDATE):** CI green, load test acceptable, docs complete, staging stable 3 days → frontend may start. **Backend total ≈ 10–13 weeks.**

---

## 18. Frontend Phase Plan (F0–F11)

> Starts only after the Backend RC (B13). Same protocol as §2: briefing → permission → code → sign-off → commit + tag → stop. Frontend consumes the OpenAPI contract and never recalculates prices, margins or totals itself.
> Common rules: Tailwind with tokens from §4; TanStack Query for server state; React Hook Form + Zod for forms; one axios client with auth refresh and normalised errors; every list has loading, empty and error states; money formatted from paise; responsive; WCAG AA basics. Tags: `fe-v0.<N>.0`.

### Phase F0 — Design System & Setup *(3–4 d, fe-v0.0.0)*
Create `apps/crm` (Vite) and `apps/storefront` (Next.js). Tailwind config with Younora tokens, fonts, logo SVG/favicons, Lucide icons. Base components: Button, Input, Select, Checkbox, Radio, Switch, Modal, Drawer, Tabs, Badge, Toast, Tooltip, Skeleton, EmptyState, Pagination, Breadcrumb, DataTable shell. API client (interceptors, refresh with cookies, error normalisation). `/design` showcase page.
**Tests:** component render tests (Vitest + Testing Library). **Gate:** owner approves the visual language.

### Phase F1 — CRM Shell, Auth & Permissions *(3 d, fe-v0.1.0)*
Login, session handling, protected routes, permission guards (menu items and routes hidden by permission), layout (sidebar, topbar, breadcrumbs), profile + change password, staff management UI (create, permissions, deactivate), global error/empty states, 401 handling.
**Tests:** login/logout/refresh, route guard by permission, session-expiry UX.

### Phase F2 — CRM Catalog *(8–10 d, fe-v0.2.0)*
Audience/category/subcategory/attribute/size-chart screens; **Product form** (steps: basics → media per colour → **variant matrix editor** → pricing/stock → SEO/flags incl. reselling toggle → review); product list (filters, bulk status/price); import/export UI with error report; image upload with reorder/preview; cost price shown only with permission.
**Tests:** create/edit with matrix, validation messages, large-image handling, bulk import error display.

### Phase F3 — CRM Inventory & Batches *(4 d, fe-v0.3.0)*
Batch list/detail, **receive-stock form** (auto batch number, per-variant quantities), adjust stock, movement ledger, low-stock page, batch reports, **global batch search box** in the topbar (batch card with orders sold, damages, product link).

### Phase F4 — CRM Orders, Shipping & Payments *(7–8 d, fe-v0.4.0)*
Orders table (filters, search, export); order detail (timeline, items with **batch no.**, payment, shipment, notes, packing-proof upload, reselling info for reseller orders); status actions with confirmation; internal invoice / packing slip / label buttons; retry shipment + manual AWB; manual (phone) order creation; COD toggle and rules UI; refund UI.

### Phase F5 — CRM Manual Returns, Reviews, Customers *(4–5 d, fe-v0.5.0)*
**Manual Returns Register**: create from an order (items, qty, reason, condition, restock toggle, refund mode/amount/reference), list/detail, refund trigger. Reviews moderation (hide/show/reply/bulk, filters). Customers (list, order history, block/unblock, COD restrict, notes).

### Phase F6 — CRM Reselling *(5–6 d, fe-v0.6.0)*
Resellers list/detail (status, KYC, masked payout details, stats, margin by status); approve/reject/suspend/freeze; KYC verify/reject; **reseller orders** (badge, order total, final price, margin, settlement mode, margin status; sensitive columns need `resellers.view-sensitive`); wallet ledger + reconcile view; **payout queue** (approve/reject/mark paid with UTR, CSV export); **Reselling Invoices section** (RESELLING and INTERNAL, filter, preview, PDF); **reseller settings page** (enable, auto-approve, min/max margin, MRP cap, COD/prepaid allowed, coupons, hold days, min payout, KYC requirement, invoice mode, sender branding) plus **prepaid discount** and COD max in payment settings; product reselling toggle; reports (margins by period, **COD liability**, top resellers, return/RTO of reseller vs normal orders).

### Phase F7 — CRM Marketing, Settings, Dashboard, Notifications *(6–8 d, fe-v0.7.0)*
Coupons, banners, home sections, static pages, enquiries inbox, settings pages (store, GST, shipping, payments, reviews, invoice), dashboard charts (Recharts) incl. reselling widgets, reports with Excel export, audit log viewer, **notification bell + live toasts** (Socket.IO).
**CRM Release gate:** owner UAT on staging — full cycle catalog → batch → order → ship → manual return → reseller payout.

### Phase F8 — Storefront Core *(9–11 d, fe-v0.8.0)*
Header, mega menu, mobile nav, footer; home sections; category listing with filters/sort (URL-synced, SSR/ISR); search with suggestions; **product page** (gallery by colour, swatches, size selector with availability, size chart modal, pincode check, reviews summary, similar products, WhatsApp/native share button for plain product links); **batch search page/box**; SEO (metadata, JSON-LD, sitemap, robots); image optimisation; skeletons.
**Tests:** Lighthouse mobile ≥ 90 (performance/SEO) on key pages; filter URL sharing; a11y basics.

### Phase F9 — Cart, Checkout, Reselling Sheet & Payments *(7–9 d, fe-v0.9.0)*
Mini-cart/cart, coupon apply, address select/add. **Payment step mirrors the Meesho flow (in Younora styling):**
- **Cash on Delivery** and **Pay Online** cards. Online shows the struck-through price, the discounted amount and a gold **"Save ₹X"** prepaid badge; COD is shown only when allowed (with the reason when not).
- **"Reselling the order?" row** (logged-in customers, when enabled) opens a bottom sheet (mobile) / modal (desktop): **NO / YES** pill (NO default); YES shows "Order Total (₹X) + Your Margin" with a numeric ₹ input, live **"Your Margin: ₹Y"** from `/checkout/preview` (green when valid; red with the API message when below minimum, above cap or MRP), the note **"Final Price will be printed on the invoice"**, and Continue.
- **Price details accordion:** Product Price, Total Discounts, Order Total, **Margin Earned** (reselling only), Final Price, savings banner.
- **Sticky footer:** payable now (order total for online; for a reseller COD order show "Collect on delivery ₹Final").
- Changing payment method re-calls preview, updates the margin and shows a toast if it changed.
- Success/failure pages, retry payment, guest → login merge (resellers must be logged in).
No client-side money math beyond formatting; every amount comes from the API.
**Tests:** all Razorpay test-mode paths; online charge = order total (never final price); reseller COD order shows final price to collect; method-switch recompute; margin errors displayed; double-submit protection; COD-disabled behaviour; Playwright journey for reseller COD, reseller prepaid and normal orders.

### Phase F10 — Account, Reseller Panel, Reviews *(8–10 d, fe-v0.10.0)*
Auth pages (register, login, verify email, forgot/reset), profile/addresses, orders list/detail with tracking and invoice download, cancel, review form (verified), wishlist, contact form, **Return Policy page + "Contact us to return" block**, policy pages, notification center and bell. **Reseller panel:** activation, business name and payout/KYC details, my orders with margin-status chips (expected / pending / available / paid / reversed / offline), earnings summary, wallet ledger, payout request and history, rules FAQ (hold period, reversals), download the customer-facing invoice to forward to the end customer.

### Phase F11 — QA, Performance, Accessibility, SEO & Launch *(6–8 d, v1.0.0)*
Cross-browser/device QA, WCAG AA review, analytics `[CONFIRM GA4/Meta pixel]`, error tracking, legal pages (Terms, Privacy, Return, Shipping), domain/SSL, production env, Razorpay live keys, Bigship production, backups and monitoring, soft launch with real test orders, go-live checklist, owner handover and training.
**Frontend total ≈ 11–14 weeks.** Optional later phase: PWA + Web Push (§24).

---

## 19. Testing Strategy
| Level | Tool | Scope | When |
|---|---|---|---|
| Unit | Jest | pricing, money, allocation, state machines, margin and earning math, mappers | Every phase |
| Integration | Jest + Supertest + memory Mongo (replica set) | each module's endpoints incl. auth and permissions | Every phase |
| E2E (API) | Supertest | checkout, reselling lifecycle, manual return with mocked Razorpay/Bigship | B8–B11 |
| Concurrency | custom scripts | stock reservation, batch numbers, coupon limits, wallet idempotency | B5, B8, B10 |
| Leak tests | Supertest | reseller/buyer/staff responses never contain forbidden fields; batch lookup whitelist | B6, B10 |
| Contract | OpenAPI validation | response shapes | B6, B13 |
| Load | k6/Artillery | browse + checkout | B13 |
| Frontend | Vitest + Testing Library, Playwright | forms, price display; CRM product create, storefront purchase, reseller COD and prepaid orders | F-phases, F7, F11 |
| Manual | checklist in each sign-off | owner executes before the tag | Every phase |
| UAT | owner on staging | end of CRM and storefront | F7, F11 |

---

## 20. Security Checklist
**Auth:** short-lived access token + rotating hashed refresh token; reuse detection; lockout; generic errors; separate admin/customer audiences; permissions enforced server-side on every admin route; sessions revoked on password change.
**Input/data:** Zod everywhere; `express-mongo-sanitize`; `hpp`; payload limits; strict upload validation (mime + size); never trust client price, margin, total, stock, role, user id; **payout details encrypted at rest**; PII masked in logs.
**Reselling:** server-side margin/MRP validation (client sends only `finalPrice`); server-side field hiding with leak tests; hold period and reversal; new-reseller velocity limits; immutable idempotent wallet ledger; encrypted payout/KYC data; payout actions permissioned and audited.
**Payments:** webhook signature on raw body; idempotent handlers; amount/currency match; secrets server-side only.
**Public endpoints:** batch lookup and reseller endpoints rate-limited with whitelist serializers.
**Infra:** helmet (CSP for Razorpay/Cloudinary), HTTPS only, CORS whitelist (storefront + CRM), cookies on same registrable domain (e.g. `api.younora.com`), secrets in env/secret manager, `.env` ignored, `npm audit`, lockfiles, backups with restore drill.
**Old repo:** check git history for committed keys and **rotate** any Razorpay, Cloudinary, Shiprocket, SMTP, JWT secrets. Never reuse the old `.env`.
**Compliance:** privacy policy, cookie consent if analytics, GST invoice rules and reseller payout tax treatment **`[CONFIRM with CA]`**.

---

## 21. Deployment & Environments
| Component | Suggested hosting `[CONFIRM budget]` |
|---|---|
| Backend API + job runner | VPS (DigitalOcean/Hetzner/Lightsail) with Docker + Nginx + PM2, or Render/Railway. API and cron runner as separate processes when traffic grows |
| MongoDB | Atlas M10+ in production (backups) |
| Storefront | Vercel or the same VPS |
| CRM | Vercel/Netlify/Nginx static |
| Media | Cloudinary |
| DNS/SSL | Cloudflare |
| Monitoring | UptimeRobot/BetterStack, Sentry |
CI/CD: GitHub Actions lint → test → build → deploy staging on `develop`, production on tagged release from `main`. Separate `.env` per environment; Razorpay test/live and Bigship sandbox/production keys isolated.

---

## 22. Git Workflow, Commit & Tag Convention
### 22.1 Branches
`main` (production) ← `develop` (staging) ← `phase/B4-products`, `phase/F2-crm-catalog`. The owner creates the phase branch, commits, merges and tags. **The agent never runs git commands.**

### 22.2 Tag scheme
| Phases | Tag |
|---|---|
| B0–B12 | `v0.<N>.0` (B1 → `v0.1.0`, B10 → `v0.10.0`) |
| B13 | `v1.0.0-rc.1` |
| F0–F10 | `fe-v0.<N>.0` |
| F11 / launch | `v1.0.0` |

### 22.3 Hand-over block (agent prints this at the end of every phase)
```bash
# 1) Review: git status && git diff
# 2) Commit
git add -A
git commit -m "feat(<scope>): complete phase <ID> - <short title>" \
  -m "<3-6 bullet lines of what was built>" \
  -m "Tests: <n> passing. Sign-off: docs/phases/<ID>-signoff.md"
# 3) Tag
git tag -a <tag> -m "Phase <ID>: <short title>"
# 4) Push (optional)
git push origin HEAD && git push origin <tag>
```
Commit types: `feat`, `fix`, `refactor`, `test`, `docs`, `chore`. One phase = one squash-merged PR (or one commit) plus the tag.

### 22.4 Definition of Done (every phase)
Acceptance criteria met · §3 rules followed · inputs validated and errors handled · unit + integration tests added and passing · lint clean · no `console.log`, dead code or secrets · module README, OpenAPI/Postman and PROGRESS.md updated · sign-off file written · owner has reviewed the diff and done the manual checks.

---

## 23. Risks & Mitigations
| Risk | Mitigation |
|---|---|
| Invoice shows final price but prepaid margin never reaches Younora (GST value mismatch); payout TDS | CA decision on `invoiceMode` and payouts before B8 release; settings-driven; invoices isolated in one service |
| Selling above printed MRP | MRP cap enforced server-side; set MRPs with enough spread for reseller room; legal check |
| High COD RTO on reseller orders | COD max value and pincode rules, `codRestricted`, prepaid discount, nothing credited on RTO |
| Sensitive data leaking to resellers/buyers/staff | Server-side serializer + automated leak tests + `resellers.view-sensitive` |
| Reselling abuse (inflated margins, fake COD orders, wallet double-credit) | Margin/MRP caps, hold period, reversal on return, new-reseller daily cap, address/phone flags, idempotent immutable ledger, admin audit |
| Manual returns drift from system | One register entry updates stock, batch, refund and wallet together; audit |
| Bigship API differences / outages | Sandbox spike at B9 start, adapter, retry job, manual AWB fallback |
| Overselling, webhook duplicates | Atomic reservation, idempotency keys, concurrency tests |
| GST miscalculation | Golden tests + CA review before B8 release |
| Scope creep | §24 deferred list, phase gating, decision log |
| AI code quality drift | Briefing-first protocol, tests, owner reviews every diff, rules file |
| Single-developer bottleneck | Phase gates, sign-off docs, MVP cut-line |

**MVP cut-line (if time shrinks):** B0–B9 + B11 (returns register + basic reviews) + B10 reselling, CRM F0–F6, storefront F8–F10. Defer dashboard polish, advanced reports, Web Push.

---

## 24. Deferred Features / Roadmap
In-app return requests with photo proof and exchange flow · customer risk score and COD automation · Web Push/PWA · broadcast offers and abandoned-cart nudges · automatic reseller payouts, reseller tiers, multi-level reselling, per-variant margins · size recommendation from fit feedback · bundles, loyalty/store credit · barcode scanning at packing · multi-warehouse and purchase orders · accounting export (Tally/Zoho) · Instagram/WhatsApp catalog, Google Merchant feed · native app (React Native, same API) · multi-language.

---

## 25. Decision Log & Open Questions
### 25.1 Decisions
| # | Decision |
|---|---|
| D1 | Modular monolith, Node/Express 5/Mongo, **CommonJS** |
| D2 | Backend → CRM → Storefront; one phase at a time with briefing, approval, sign-off, commit + tag |
| D3 | Bigship via adapter; Razorpay + COD toggle |
| D4 | In-app notifications (Socket.IO); no SMS/WhatsApp; Web Push later |
| D5 | Variants (colour × size) + batches; money in paise |
| D6 | **No in-app returns**; Manual Returns Register only |
| D7 | **Meesho-style reselling:** reseller (the buyer) adds a margin at checkout for their own customer; hybrid settlement — prepaid: reseller pays order total online, margin handled offline; COD: courier collects final price, margin paid to wallet after delivery + hold |
| D8 | Customer-facing **RESELLING invoice** shows the final price only; **INTERNAL invoice** (order total, margin, batch) stays in CRM; mode configurable pending CA |
| D9 | Hidden fields enforced server-side, settings-driven, with leak tests |
| D10 | Batch searchable in CRM and publicly (whitelisted fields) |
| D11 | No Redis/BullMQ, no risk scoring, no Web Push in v1; jobs via `jobs` collection + node-cron |
| D12 | Only `shared-constants` is a shared package; Zod per module |
| D13 | Customer login = email + password + email verification |
| D14 | Auth: DB-loaded permissions, rotating hashed refresh tokens, separate admin/customer cookies |
| D15 | Prepaid discount is part of the pricing engine (online only) |
| D16 | No share links/tokens in v1; the reseller shares plain product links and places the order themselves |
| D17 | MRP cap enforced by default; margin cannot make the customer price exceed MRP |
| D18 | Reseller activation is automatic by default (`autoApprove`); KYC/payout details required before the first payout |
| D19 | `holdDays` default 10 (return window + 2–3 days); payouts manual with UTR |
| D20 | **Brand palette changed to navy + gold** to match the new logo (§4); old onyx/espresso/amber palette retired |

### 25.2 Open questions (answer before the phase that needs them)
| # | Question | Needed by |
|---|---|---|
| Q1 | Margin limits (min, max %, max ₹) and confirm the MRP cap; MRP vs selling-price spread for each product | B7 |
| Q2 | **CA:** invoice at final price vs base price (`invoiceMode`), GST on margin, invoice series | B8 |
| Q3 | Reseller activation: automatic or admin approval; KYC (PAN/bank/UPI) rules; negative-balance policy | B10 |
| Q4 | Hold days (default 10), minimum payout, payout schedule, TDS on payouts (CA); sender-name-on-label wanted? | B10 |
| Q5 | Guest checkout allowed for normal buyers? (Resellers must be logged in) | B7 |
| Q6 | COD limits (Meesho uses under ₹4,999), fee, prepaid discount type and amount, COD on reseller orders | B8 |
| Q7 | Batch definition and format; what customers see on public batch search | B5 |
| Q8 | GSTIN, state, HSN codes, inclusive vs exclusive pricing | B7 |
| Q9 | Bigship account, sandbox, pickup address, packaging sizes | B9 |
| Q10 | Return policy text for the policy page; refund timing/modes | B11 |
| Q11 | Review moderation mode | B11 |
| Q12 | Hosting budget and account ownership; data to migrate | B13 |

---

## 26. Appendix

### 26.1 Permission list (`shared-constants`)
```
products.read, products.write, categories.manage,
inventory.read, inventory.write, inventory.view-cost, batches.search,
orders.read, orders.write, orders.refund, shipping.manage,
payments.settings, manual-returns.manage,
reviews.manage, customers.read, customers.manage,
coupons.manage, cms.manage, settings.manage,
resellers.manage, resellers.view-sensitive, reselling-invoices.read, payouts.manage,
reports.read, audit.read, staff.manage
```
`SUPER_ADMIN` has all. `STAFF` gets only assigned permissions.

### 26.2 Key enums
- Order status: `PENDING_PAYMENT, CONFIRMED, PACKED, READY_TO_SHIP, SHIPPED, OUT_FOR_DELIVERY, DELIVERED, CANCELLED, RTO, COMPLETED`
- Payment: `PENDING, PAID, FAILED, REFUNDED, PARTIAL_REFUND, COD_PENDING, COD_COLLECTED`
- Reseller status: `NONE, PENDING, APPROVED, REJECTED, SUSPENDED`
- Wallet type / status: `EARNING, REVERSAL, PAYOUT, ADJUSTMENT` / `PENDING, AVAILABLE, PAID, REVERSED`
- Payout: `REQUESTED, PAID, REJECTED`
- Invoice type: `STANDARD, RESELLING, INTERNAL`
- Order `reselling.marginStatus`: `NONE, EXPECTED, OFFLINE, PENDING, AVAILABLE, PAID, CANCELLED, REVERSED`
- Reseller settlement mode: `PREPAID_OFFLINE, COD_WALLET`
- Stock movement: `RECEIVE, RESERVE, RELEASE, SALE, RETURN_RESTOCK, DAMAGE, ADJUST, CANCEL`

### 26.3 Phase sign-off template (`docs/phases/<ID>-signoff.md`)
```
# Phase <ID> — <Name> — Sign-off
Date: __        Tag: __        Branch: __

## 1. Summary
What was built (modules, endpoints/screens, models).

## 2. Files
Created / changed (grouped by module).

## 3. Automated checks (real output)
- Lint: pass/fail
- Tests: <passed>/<total> (unit __, integration __, e2e __)
- Phase test checklist from PLAN.md: each item → test name

## 4. Manual checks for the owner
[ ] step 1 (Postman/UI) …   [ ] step 2 …

## 5. Decisions made / deviations from plan
(with owner approval reference)

## 6. Known issues and deferred items
(with reason)

## 7. Docs updated
[ ] module README  [ ] OpenAPI/Postman  [ ] PROGRESS.md  [ ] PLAN.md decision log

## 8. Owner approval
[ ] Diff reviewed   [ ] Manual checks done   [ ] Approved to start next phase
```

### 26.4 `PROJECT_RULES.md` (what to put in it)
Paste §2 (Agent Operating Protocol) and §3 (Engineering Rules) verbatim, plus one line: *"The single source of truth is docs/PLAN.md. Work only on the phase the owner names."*

### 26.5 First command after adding this file
Owner types in Antigravity: **"Start Phase B1"** — the agent reads this file and, per §2, shows the briefing for the remaining B1 slices (2–6) and asks for permission to write code.

*End of document — Younora Luxury Fashion Master Plan v3.2*
