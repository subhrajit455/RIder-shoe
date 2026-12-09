# Rider Shoe and Fashion — Technical Master Plan

> Architecture, product scope, and phasewise roadmap for the **Rider Shoe and Fashion** accessories & footwear e-commerce platform.

---

## 1. Store Scope & Product Categories

**Brand:** Rider Shoe and Fashion  
**Categories (9):**
1. Shoes (`UK 7`–`UK 10`, sized)
2. Watches (`FREE SIZE`, specs: dial size, strap, water resistance)
3. Bags (`FREE SIZE`, specs: capacity, material)
4. Goggles & Sunglasses (`FREE SIZE`, specs: UV protection, frame shape)
5. Crocs & Sliders (`UK 7`–`UK 10`, sized)
6. Belts (`32`, `34`, `36`, `FREE SIZE`)
7. Men's Wallets (`FREE SIZE`, specs: material, card slots)
8. Socks (`FREE SIZE`, specs: pack size, material)
9. Perfumes (`50ML`, `100ML`, specs: concentration, notes)

---

## 2. Monorepo Structure

```
├── apps/
│   ├── backend/         # Node.js + Express 5 + MongoDB API (@younora/backend)
│   ├── crm/             # Vite + React Admin Portal (@younora/crm)
│   └── storefront/      # Vite + React Customer Storefront (@younora/storefront)
├── packages/
│   └── shared-constants/ # Shared enums, permissions, invoice view-model
└── docs/
    ├── PLAN.md          # This master plan
    ├── PROGRESS.md      # Phase execution tracker
    ├── openapi.json     # OpenAPI 3.0.3 contract
    ├── openapi/         # OpenAPI specs
    └── runbooks/        # Operational runbooks
```

---

## 3. Architecture Decisions

- **Payments:** **Razorpay (Online)** + **Pure Cash on Delivery (COD)** (`codAdvanceRequired: false` by default).
- **Shipping:** Flat-rate / pincode shipping (`shipping-prices`) + manual admin tracking (`PATCH /admin/orders/:orderNo/shipping`). Third-party BigShip courier integration is **disabled** (`ENABLE_THIRD_PARTY_SHIPPING=false`, code dormant).
- **Reselling:** **Disabled** (`ENABLE_RESELLING=false`, code dormant).
- **Inventory & Products:**
  - `Batch` + `StockMovement` + `Counter` kept intact for purchase cost & stock tracking; new products auto-initialize batches when `stock > 0`.
  - `Variant.size` defaults to `FREE SIZE` when omitted.
  - `Product.specifications` (`[{ key, value }]`) stores accessory attributes.
  - `updateProduct` updates existing variants in place (preserving `_id`s).
- **Money Rule:** All monetary values stored and transmitted as **integer paise** (`1 INR = 100 paise`).
- **UI Rule:** Keep the existing CRM & Storefront visual design/theme/layout; update branding, categories text, and hide unused Reseller/BigShip/BatchLookup UI.

---

## 4. Phasewise Roadmap (1 Phase Per Prompt)

| Phase | Scope | Verification |
|---|---|---|
| **P0 (Done)** | Backend adaptation (feature flags, accessories catalog, pure COD, Rider branding, `updateProduct` variant ID fix, `seed:accessories`) | `accessoriesStoreAdaptation.test.js`, `productMatrix.test.js` |
| **P1** | Docs cleanup (`docs/`) + `PLAN.md` & `PROGRESS.md` | `docs/` structure check |
| **P2** | CRM (`apps/crm`): hide Reseller/BigShip nav & routes, simplify `ProductFormPage` for accessories (`FREE SIZE`, `specifications`, hide clothing fields), Rider branding | `npm run build --workspace=@younora/crm` |
| **P3** | Storefront (`apps/storefront`): keep design, update branding & categories text, hide Reseller & `BatchLookup`, render `specifications` & `FREE SIZE`, verify pure COD + Razorpay | `npm run build --workspace=@younora/storefront` |
| **P4** | Catalog image links (Unsplash URLs by category & product name) in `accessories.seed.js` | `accessoriesStoreAdaptation.test.js` |
| **P5** | Final OpenAPI alignment, cross-workspace builds, lint & core tests | Full build & test pass |
