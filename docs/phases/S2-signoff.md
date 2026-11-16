# Younora — Phase S2 Sign-off: CRM Navigation Consolidation & Green-Tree Dashboard
**Date:** 16 Nov 2026 · **Status:** Complete · **Spec:** `docs/YOUNORA_SIMPLIFY_AND_MOBILE_UX_PLAN.md` §3.1, §6.2, §6.9 & §8

---

## 1. Overview & Objectives Achieved

In Phase S2, the administrative CRM was transformed from a complex, 30-item ERP system into a streamlined, plain-English shop manager aligned with Green-Tree operational workflows:

1. **Rebuilt CRM Navigation (30 → 16 Plain-Language Items):**
   - Consolidated `apps/crm/src/components/layout/Sidebar.jsx` to the exact 16 items in Plan §3.1:
     1. **Dashboard** (`/`)
     2. **Products** (`/catalog/products`)
     3. **Categories & Sizes** (`/catalog/categories`)
     4. **Orders** (`/orders`)
     5. **Create Order** (`/orders/new`)
     6. **Customers** (`/customers`)
     7. **Carts** (`/cart-items`)
     8. **Wishlists** (`/wishlist-items`)
     9. **Returns** (`/returns`)
     10. **Reviews** (`/reviews`)
     11. **Resellers** (`/resellers`, flag-gated)
     12. **Coupons** (`/marketing/coupons`)
     13. **Home Page** (`/marketing/home-page`)
     14. **Pages** (`/marketing/pages`)
     15. **Enquiries** (`/marketing/enquiries`)
     16. **Settings** (`/settings`)
   - Removed ERP clutter from the sidebar: `Receive Stock`, `Stock Adjustments`, `Movement Ledger`, and `Batch Lineage` (underlying routes remain accessible for audit).
   - Gated `Resellers` behind `settings?.features?.reseller === true`.
   - Removed `DesignShowcase` from production navigation.

2. **Plain-Words Renaming (§6.9):**
   - Updated `Breadcrumbs.jsx` and `Sidebar.jsx` with shop-friendly labels:
     - *"Products & Matrix"* → **"Products"**
     - *"Taxonomy & Sizes"* → **"Categories & Sizes"**
     - *"Orders & Payments"* → **"Orders"**
     - *"Customer Registry"* → **"Customers"**
     - *"Manual Returns"* → **"Returns"**
     - *"Patron Enquiries"* → **"Enquiries"**
     - *"Platform Settings"* → **"Settings"**
     - *"Business Statements"* → **"Reports"**
     - *"Audit Ledger"* → **"Activity Log"**

3. **Unified Home Page CMS (`HomePageCms.jsx`):**
   - Merged `BannerListPage.jsx` and `HomeSectionsPage.jsx` into [HomePageCms.jsx](file:///c:/D%20Drive/Sakirul/projects/Younora/apps/crm/src/pages/marketing/HomePageCms.jsx).
   - Created clean tabbed navigation (*Hero Slides & Banners* · *Sections & Category Tiles*).
   - Added automatic `<Navigate>` route redirects in `App.jsx` from `/marketing/banners` and `/marketing/home-sections` to `/marketing/home-page`.

4. **Green-Tree Style Dashboard (`Dashboard.jsx`):**
   - Restructured [Dashboard.jsx](file:///c:/D%20Drive/Sakirul/projects/Younora/apps/crm/src/pages/Dashboard.jsx) per Plan §6.2:
     - **4 Top Clickable Metric Cards:** Products → `/catalog/products`, Orders → `/orders`, Customers → `/customers`, Revenue → `/reports`.
     - **Recent Orders Table:** Displays Order No, Customer, Date, Items, Amount, and `<StatusChip />`.
     - **Operational Panels:** Top 5 Low Stock alerts, Pending Reviews count card, and Open Returns count card.

---

## 2. Test & Build Verification Results

| Target / Suite | Command | Result |
|---|---|---|
| **ESLint Monorepo** | `npm run lint` | **PASS (0 errors, 0 warnings)** |
| **CRM Production Build** | `npm run build --workspace=@younora/crm` | **PASS (Built in 9.35s)** |
| **Storefront Production Build** | `npm run build --workspace=@younora/storefront` | **PASS** |
| **CRM Test Suites** | `npm test --workspace=@younora/crm` | **PASS (9/9 suites, 71/71 tests passed)** |
| **Storefront Test Suites** | `npm test --workspace=@younora/storefront` | **PASS (5/5 suites, 42/42 tests passed)** |

---

## 3. Changed Files Inventory

### Created Files
- `apps/crm/src/pages/marketing/HomePageCms.jsx`
- `docs/phases/S2-signoff.md`

### Modified Files
- `apps/crm/src/components/layout/Sidebar.jsx`
- `apps/crm/src/components/layout/Breadcrumbs.jsx`
- `apps/crm/src/App.jsx`
- `apps/crm/src/pages/Dashboard.jsx`
- `apps/crm/src/__tests__/auth_and_shell.test.jsx`

---

## 4. Manual Verification Steps

1. Start CRM server: `npm run dev:crm` (open `http://localhost:5173`).
2. Verify the sidebar navigation displays exactly the 16 clean, plain-language items.
3. On the Dashboard:
   - Click the **Products** card → routes to `/catalog/products`.
   - Click the **Orders** card → routes to `/orders`.
   - Click the **Customers** card → routes to `/customers`.
   - Click the **Revenue** card → routes to `/reports`.
   - Verify Recent Orders list, Low Stock alerts, Pending Reviews, and Open Returns.
4. Click **Home Page** in the sidebar → toggle between *Hero Slides & Banners* and *Sections & Category Tiles* tabs.
