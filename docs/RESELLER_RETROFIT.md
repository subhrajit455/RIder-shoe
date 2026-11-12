# YOUNORA — Reselling Retrofit Guide (add to the EXISTING backend)
**Version 1.0 · 12 Nov 2026 · companion to `docs/PLAN.md` v3.1**

> The backend is already built. This guide adds the Meesho-style reselling feature **without rewriting anything**. The business rules live in `docs/PLAN.md` (§6.3, §6.4, §8.1, §8.4, §9, §13, §16.5, §26). This file says **how to add them safely** to code that already exists.
> The owner starts each step by saying **"Start Phase R<N>"**.

---

## 1. Non-negotiable rules for every retrofit phase
1. **Additive only.** Add fields, functions, endpoints, jobs. Do not rename, move, delete or reformat existing files or exports. No "cleanup" or refactor unless the owner approves it in the briefing.
2. **Feature flag.** `settings.reselling.enabled` defaults to **false**. With the flag OFF, every existing endpoint, response, price, invoice and shipment must behave **exactly as before**.
3. **Backward-compatible signatures.** New parameters are optional (for example `calculate({..., reseller })`). Existing callers keep working untouched.
4. **New schema fields are optional with safe defaults.** Existing documents stay valid. No data migration unless the audit proves it is needed, and then only an idempotent, reversible script that the owner approves.
5. **Existing tests must pass unchanged** before and after each phase. Add new tests; do not edit old tests to make them pass (if an old test must change, stop and explain).
6. Follow `PROJECT_RULES.md` (paise, Zod, thin controllers, transactions, idempotency, no secrets in logs, no `console.log`).
7. **Same protocol as PLAN.md §2:** briefing (no code) → ask permission → implement → run lint + tests → write `docs/phases/R<N>-signoff.md` → give commit message + tag command together → **STOP**. Never run git. Never start the next phase.
8. If the existing code conflicts with PLAN.md, **do not guess**: describe the conflict in the briefing and wait for the owner's decision.

---

## 2. Phase R0 — Audit (NO CODE) 

**Goal:** Learn exactly what exists today and produce a minimal-change plan.
**Output:** `docs/phases/R0-audit.md`, then the hand-over block (commit the audit doc only).

For each item below report **EXISTS / PARTIAL / MISSING / CONFLICT**, with file paths and function names, and the smallest change needed:

| # | Area | What to check |
|---|---|---|
| 1 | Customer model | `resellerStatus`, `resellerCode`, `payoutDetails`, `kyc`, `resellerStats`; encryption helper for sensitive fields |
| 2 | Settings model/service | `payments.prepaidDiscount`, `payments.codMaxOrder`, `reselling.*` keys, how settings are read/cached/audited |
| 3 | Pricing module | function name and signature, every caller (preview, place, invoice, reports), money in paise?, returned breakup shape, prepaid discount, GST modes |
| 4 | Checkout (preview/place) | request Zod schema, idempotency, where totals are computed, **where the Razorpay amount comes from**, where the COD amount comes from |
| 5 | Order model | `pricing` fields, item snapshot fields, `reselling`, invoices relation, status history, statuses and the place where DELIVERED and COD_COLLECTED are set |
| 6 | Invoice generator | types, numbering counters, template inputs, where batch per line is printed; packing slip generator |
| 7 | Shipping (Bigship) | mapper/payload builder: source of order value and COD amount; label data |
| 8 | Payments | webhook handler, refunds, how amounts are validated against the order |
| 9 | Returns | what exists (manual returns register? a full returns module from the older plan?), how refunds/restock are done, the exact hook point to reverse margin |
| 10 | Events and notifications | event bus names, template registry, how to add events |
| 11 | Jobs/cron | runner used (node-cron / jobs collection / BullMQ), how jobs are registered, idempotency pattern |
| 12 | Permissions | list in shared-constants; is `resellers.view-sensitive` / `payouts.manage` present |
| 13 | Audit service | `logAction` usage and redaction |
| 14 | Admin/storefront routes | route registration pattern; permission middleware usage |
| 15 | Leftovers | any earlier reseller code (share links, `reseller_shares`, margin-per-share): list it; recommend **leave dormant, do not delete** |
| 16 | Tests | structure, helpers, factories, how Razorpay/Bigship are mocked, total test count and current pass status |
| 17 | Data | would any existing document break with the new fields? (expected: no) |

The audit must end with: **(a)** gap table, **(b)** the exact list of existing files that must be modified (target: as few as possible), **(c)** risks, **(d)** any breaking change needing approval (expected: none), **(e)** a recommended R-phase order if different from this guide.

**Gate:** owner reads the audit and approves the change list.

---

## 3. Change map (what gets added, by area)

| Area | Minimal addition |
|---|---|
| Customer | optional `resellerBusinessName`, `senderName`, encrypted `payoutDetails`, `kyc`, `resellerStats` (keep existing `resellerStatus` enum) |
| Settings | `payments.prepaidDiscount`, `payments.codMaxOrder` (if missing), full `reselling` section (PLAN §7.2) + audit on change |
| Product | `resellingEnabled` (default true) |
| Pricing | prepaid discount step; optional `reseller { enabled, finalPrice }` → margin, validation, allocation; new outputs `orderTotal, margin, finalPrice, payableNow, codCollectAmount` (existing outputs unchanged) |
| Checkout | accept optional `reseller` and `paymentMethod` in preview/place; server revalidates; Razorpay amount = `payableNow`; COD amount = `codCollectAmount` |
| Order | optional `reselling{}` object, `pricing.prepaidDiscount/finalPrice/payableNow/codCollectAmount`, per-line `resalePrice`; defaults make old orders identical |
| Invoices | new types `RESELLING` and `INTERNAL` alongside the existing one; new counter `rinvoice-<FY>` |
| Shipping | payload builder reads `order.pricing.codCollectAmount` and `finalPrice` when present, else existing fields |
| Wallet | new collections `wallet_transactions`, `payout_requests` |
| Lifecycle | listener on order DELIVERED / COD collected; hold-release job; cancel/RTO handling; `reverseMargin()` service |
| Returns | one call to `reverseMargin()` from the existing return/refund point |
| API | endpoints in PLAN §16.5 and §16.7 (reseller + admin) |
| Events | `reseller.activated`, `reseller.margin.pending/available/reversed`, `payout.requested/approved/paid/rejected`, `reseller.kyc.verified/rejected` |
| Permissions | reuse `resellers.manage`, `resellers.view-sensitive`, `reselling-invoices.read`, `payouts.manage`; add only what is missing |

---

## 4. Phases

Tags: `reseller-r1` … `reseller-r6` (backend), `reseller-fe-1` … (frontend). Suggested branch: `feature/reselling`.

### Phase R1 — Data model, settings, permissions, flag *(2–3 d, tag `reseller-r1`)*
**Build:** the additive schema changes in §3 (customer, product, settings, order, invoice types, counters), `wallet_transactions` (immutable, unique `idempotencyKey`), `payout_requests`, indexes, encryption helper if missing, seed/default settings, permission additions if missing. Flag defaults to OFF.
**Tests:** schema defaults; old documents load and validate; unique idempotency key; settings audit; **entire existing suite unchanged and green**.
**Gate:** flag OFF = zero behaviour change (owner runs the old checkout in Postman).

### Phase R2 — Pricing engine extension *(3–4 d, tag `reseller-r2`)*
**Build:** PLAN §8.1 exactly: prepaid discount (online only), optional `reseller { enabled, finalPrice }`, margin derivation, min/max/MRP-cap validation, proportional line allocation with rounding remainder to the largest line, `payableNow`/`codCollectAmount`, margin recompute on payment-method switch, warnings. Pure functions + thin service wrapper. Old call shape must return the same values as before.
**Tests (≥ 25 golden):** worked example 378 → discount 33 → 345 → final 400 → margin 55 → online pays 345, COD collects 400; COD vs online; method switch; coupon blocked on reseller orders; multi-line allocation and remainder; MRP cap hit; max % and max ₹ caps; zero/negative margin rejected; reseller inactive/suspended; product not resellable; flag OFF identical to before.
**Gate:** owner reviews golden tests; CA reviews the GST approach (PLAN §8.4 `invoiceMode`).

### Phase R3 — Checkout and order integration *(3–4 d, tag `reseller-r3`)*
**Build:** extend `checkout/preview` and `checkout/place` (optional `reseller`); server revalidation, client sends only `finalPrice`; persist `order.reselling` and per-line `resalePrice`; Razorpay order amount = `payableNow`; COD amount = `codCollectAmount`; end-customer details from the shipping address; `GET /reseller/settings` and `POST /reseller/activate` (auto-approve or pending); idempotency and stock reservation untouched.
**Tests:** tampered margin/finalPrice/amounts rejected; Razorpay amount equals order total (never the final price); COD stores final price to collect; double-submit → one order; ineligible customer/product/method → clear error; non-reseller path unchanged; webhook flow unchanged.
**Gate:** e2e: normal order, reseller prepaid, reseller COD all pass.

### Phase R4 — Invoices, packing slip, shipping payload, privacy *(2–3 d, tag `reseller-r4`)*
**Build:** RESELLING (customer-facing, final price per item, no margin/base/batch) and INTERNAL (CRM only) invoices per PLAN §8.4 with `invoiceMode`; packing slip shows final price only (COD: "Collect ₹final"); shipping payload uses `finalPrice` / `codCollectAmount`; the `resellingView` serializer and privacy matrix (PLAN §9.7); reseller can download the customer-facing invoice.
**Tests:** **leak tests** — margin, base total and reseller identity are absent from invoice data, PDF text, label data, courier payload, tracking response and notification text; normal-order invoices unchanged; invoice numbering series correct.
**Gate:** owner opens sample PDFs and checks them by eye.

### Phase R5 — Margin lifecycle, wallet, payouts *(5–6 d, tag `reseller-r5`)*
**Build (PLAN §9.2, §9.5, §9.6):** earning created when a **COD reseller order is DELIVERED and COD collected** (idempotent `EARNING/PENDING`, `availableOn = delivered + holdDays`); hold-release job (`PENDING → AVAILABLE`); cancel/RTO → `CANCELLED`; prepaid → `OFFLINE`, no ledger; `reverseMargin(order, items)` (proportional, new negative rows, negative-balance policy) and **one call to it from the existing return/refund point**; payout request rules (KYC, min payout, balance, one open request, transaction) + admin approve/reject/mark-paid (UTR) + CSV; admin wallet adjust (audited); reseller orders/summary/wallet/payouts endpoints; notifications; abuse flags (new-reseller daily cap, many orders to one address/phone).
**Tests:** earning exactly once (double-run, concurrent); hold release; prepaid no ledger row; RTO/cancel never credited; partial/full reversal math; reversal after payout → negative balance blocks payout; ledger sum = balance (reconcile script); payout over-balance/duplicate rejected; encrypted fields never returned plain; permissions.
**Gate:** scenarios: COD delivered → hold → available → paid; prepaid → no wallet; COD RTO → nothing; return after credit → reversal.

### Phase R6 — Admin APIs, reports, hardening *(3–4 d, tag `reseller-r6`)*
**Build:** admin reseller list/detail/status/KYC, reselling orders and invoices lists (+PDF), reports (`reseller-margins`, `reseller-liability` = COD collected vs revenue vs margin owed/paid), product `resellingEnabled` toggle endpoint, settings endpoint, audit coverage, rate limits and IDOR checks on wallet/payout endpoints, OpenAPI/Postman update, full regression run.
**Gate:** whole suite green; flag ON and OFF both verified; Postman collection updated.

**Frontend (after R6):** CRM (PLAN F6 + prepaid discount settings) and storefront (PLAN F9 reselling sheet, F10 reseller panel). Plan and build them with the same protocol as `reseller-fe-1`, `reseller-fe-2`, … after the backend retrofit is signed off.

---

## 5. Regression checklist (run at every phase sign-off)
- [ ] Flag OFF: a normal order (prepaid and COD) gives identical totals, invoice, Razorpay amount and Bigship payload as before.
- [ ] Existing test suite passes with **no edits to old tests**.
- [ ] No existing file renamed/moved; list of modified existing files matches the R0 approved list.
- [ ] No `console.log`, no secrets, lint clean.
- [ ] New endpoints in Postman/OpenAPI; module README updated; `PROGRESS.md` updated.

## 6. Hand-over block (agent prints at the end of every phase)
```bash
git add -A
git commit -m "feat(reselling): complete phase R<N> - <short title>" \
  -m "<3-6 bullet lines>" \
  -m "Tests: <n> passing. Sign-off: docs/phases/R<N>-signoff.md"
git tag -a reseller-r<N> -m "Reselling retrofit R<N>: <short title>"
git push origin HEAD && git push origin reseller-r<N>
```
Then: **"Phase R<N> is complete. Waiting for your 'Start Phase R<next>'."**

## 7. Owner setup (once)
1. Copy the new `PLAN.md` (v3.1) and this file into `docs/`. Keep the old plan as `docs/PLAN_v3.0_archive.md` if you like.
2. Update `PROJECT_RULES.md`: add "Reselling retrofit rules: follow docs/RESELLER_RETROFIT.md §1".
3. Tag the current state: `git tag pre-reselling` and create branch `feature/reselling`.
4. Take a database backup (Atlas snapshot) before running anything on staging.
5. In Antigravity say: **"Start Phase R0"**.
