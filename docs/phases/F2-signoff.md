# Phase F2 Sign-Off: CRM Catalog, Variant Matrix & Taxonomy Management

**Target Version:** `fe-v0.2.0`  
**Status:** Completed & Fully Verified  
**Date:** 2026-11-12  

---

## 1. Scope & Deliverables Completed

### A. Multi-Step Product Wizard (`ProductFormPage.jsx`)
- **5-Step Guided Editorial Workflow:**
  1. **Step 1: Basics:**
     - Name with real-time auto-slug generation.
     - Audience hierarchy, Category, and Subcategory dropdown selectors with cascading data.
     - Luxury description editor, statutory HSN Code (`6204` luxury womenswear apparel default), and GST rate (`12%`).
  2. **Step 2: Colors & Media (`ColorMediaManager.jsx`):**
     - Add/remove color options with custom name and hex swatch picker.
     - Image file upload gallery communicating with `POST /api/v1/admin/uploads`.
     - Primary thumbnail selector badge per color option.
  3. **Step 3: Variant Matrix Editor (`VariantMatrixEditor.jsx`):**
     - Dynamic Size $\times$ Color matrix generator supporting standard sizes (`XS`, `S`, `M`, `L`, `XL`, `XXL`, `FREE_SIZE`).
     - Automated unique SKU generator (`SLUG-COLOR-SIZE`).
     - MRP, Selling Price, and Cost Price inputs with batch-fill pricing helpers.
     - **Rule 7 Paise Integrity:** Displays and accepts inputs in ₹ rupees while internally calculating and transmitting in integer paise.
     - Real-time price validation badges: "Price > MRP", "Incomplete", "Ready", and "Below Cost" margin safety alert.
  4. **Step 4: Reselling & SEO:**
     - Toggle reselling enablement per garment.
     - Category-level or product-specific reseller margin caps (`maxResellerMarginPercent`).
     - SEO meta title and meta description inputs.
  5. **Step 5: Review & Publish:**
     - Complete garment specification summary.
     - Total variant count and price range preview.
     - Status selector (`ACTIVE` vs `DRAFT`) before final submission.
- Supports both garment creation (`POST /api/v1/admin/products`) and atomic updates (`PATCH /api/v1/admin/products/:id`).

---

### B. Garment Catalog & Matrix Table (`ProductListPage.jsx`)
- **Filters & Search Toolbar:**
  - Full-text search by garment name or SKU prefix.
  - Hierarchical filters: Audience, Category, Status (`ACTIVE`, `DRAFT`, `HIDDEN`).
  - Low-stock quick-filter toggle (`stock <= lowStockThreshold`).
  - Reset filters shortcut.
- **Data Table Columns:**
  - **Garment:** Primary thumbnail with fallback icon, name, and URL slug.
  - **Category & Audience:** Category name and audience badge.
  - **Price (₹):** Selling price (or price range if variants differ) with strike-through MRP.
  - **Stock:** Total units across all active variants with `LOW` and `OOS` badges.
  - **Reselling Pill:** Reselling status with margin cap percentage.
  - **Status:** Badges for `ACTIVE`, `DRAFT`, and `HIDDEN`.
  - **Cost Price (₹):** Strictly redacted unless authenticated staff has `inventory.view-cost` permission or `SUPER_ADMIN` role.
- **Top Actions & Operations:**
  - `+ New Garment` routing to `/catalog/products/new`.
  - `Export Catalog` downloading `.xlsx` spreadsheet via `GET /api/v1/admin/products/export`.
  - `Template` downloading import specification spreadsheet via `GET /api/v1/admin/products/import/template`.
  - `Bulk Import` opening `BulkImportModal`.
- **Per-Row Actions:**
  - Edit garment (`/catalog/products/:id/edit`).
  - Duplicate garment (creates draft clone).
  - Status toggle (`ACTIVE` $\leftrightarrow$ `HIDDEN`).
  - Delete garment with confirmation modal (soft delete).

---

### C. Taxonomy & Sizing Management (`TaxonomyPage.jsx`)
- **5 Domain Tabs:**
  1. **Audiences:** Manage top-level demographic classification (Men, Women, Kids).
  2. **Categories:** Manage categories associated with audiences, with reseller margin cap configuration.
  3. **Subcategories:** Classify specific garment cuts (Bridal Lehengas, Banarasi Sarees, Anarkalis) linked to parent categories.
  4. **Global Attributes:** Manage attributes filtered by `ATTRIBUTE_TYPE` (`COLOR`, `FABRIC`, `FIT`, `PATTERN`, `OCCASION`, `SLEEVE`, `NECK`).
  5. **Size Charts:** Unit selector (`INCH` vs `CM`), category link, measurement column configuration, and multi-size measurement row matrix.
- Full CRUD workflows with modal forms, validation, and confirmation dialogs.

---

### D. Bulk Import / Export (`BulkImportModal.jsx`)
- Excel/CSV drag-and-drop file dropzone.
- Standardized template download trigger.
- Row-level validation reporting and import execution via `POST /api/v1/admin/products/import`.

---

### E. RBAC & Security Enforcements
- Merchandiser upload permission fix: `apps/backend/src/modules/catalog/upload.routes.js` accepts `requireAnyPermission([CATEGORIES_MANAGE, PRODUCTS_WRITE])`.
- Cost price redaction: Supplier cost price is hidden across catalog table and matrix editor unless staff possesses `inventory.view-cost` or `SUPER_ADMIN`.
- Backend Pagination Capacity: Raised `queryPaginationSchema` max limit to `500` in `catalog.validation.js` to ensure batch taxonomy dropdown requests (`limit: 100`) never trigger 400 Bad Request.
- Proactive JWT Refresh: Added `isTokenExpired` inspection in `AuthContext.jsx` to refresh stale access tokens prior to `/admin/me`, preventing spurious `401 Unauthorized` console logs on page load.
- Luxury CRM Design Alignment: Redesigned `ProductListPage.jsx` and `TaxonomyPage.jsx` with high-contrast `#001244` typography, white cards, subtle slate-200 borders, gold gradient CTAs, and eliminated placeholder duplication in select components.
- Route guards:
  - `/catalog/products` guarded by `PERMISSIONS.PRODUCTS_READ`.
  - `/catalog/products/new` and `/:id/edit` guarded by `PERMISSIONS.PRODUCTS_WRITE`.
  - `/catalog/categories` guarded by `PERMISSIONS.CATEGORIES_MANAGE`.

---

## 2. Test Execution & Verification Summary

| Suite / Gate | Test Scope | Result | Details |
|---|---|---|---|
| **CRM Catalog Tests** | `apps/crm/src/__tests__/catalog.test.jsx` | **7 / 7 PASSED** | Matrix generator, cost price redaction, taxonomy tabs, bulk import modal |
| **CRM Shell & Auth Tests** | `apps/crm/src/__tests__/auth_and_shell.test.jsx` | **6 / 6 PASSED** | Login, route guards, sidebar permissions |
| **CRM UI Component Tests** | `apps/crm/src/__tests__/components.test.jsx` | **13 / 13 PASSED** | Core UI primitives (DataTable, Modal, Drawer, Switch, etc.) |
| **Total CRM Frontend** | `apps/crm` test suite | **26 / 26 PASSED** | All frontend suites passing |
| **ESLint Validation** | `npm run lint` | **0 errors, 0 warnings** | Full monorepo cleanliness |

---

## 3. Git Operations Sign-Off

In compliance with the Golden Engineering Rules, no automated git commits or pushes are executed directly.

### Recommended Commit Message:
```text
feat(crm): complete Phase F2 CRM catalog, variant matrix and taxonomy UI

- Implement 5-step Product Form Wizard with real-time auto-slug and review
- Add VariantMatrixEditor with dynamic Size x Color combinations and auto-SKU
- Add ColorMediaManager with hex swatches and garment photo uploads
- Implement ProductListPage with search, filters, and cost price protection
- Implement TaxonomyPage for Audiences, Categories, Subcategories, Attributes, and Size Charts
- Implement BulkImportModal with spreadsheet upload and template download
- Add RBAC permission guards for PRODUCTS_READ, PRODUCTS_WRITE, CATEGORIES_MANAGE
- Add comprehensive vitest component tests (26/26 passed, 0 lint errors)
```

### Recommended Tag:
```text
git tag fe-v0.2.0
```

