# Rider Shoe and Fashion — Phase Progress Tracker

| Phase | Title | Status | Notes |
|---|---|---|---|
| **P0** | Backend Adaptation & `updateProduct` Fix | `DONE` | BigShip & Reselling gated off; pure COD + Razorpay; `FREE SIZE`, `specifications`, auto-batch, in-place variant updates, `seed:accessories` |
| **P1** | Docs Cleanup & Master Documentation | `DONE` | Removed old Younora phase/handover docs; created Rider `PLAN.md` & `PROGRESS.md`; kept `openapi` & `runbooks` |
| **P2** | CRM Cleanup & Accessories Form (`apps/crm`) | `DONE` | Hid Reseller/BigShip nav & routes; adapted `ProductFormPage` (`FREE SIZE`, `specifications`, hid clothing fields, preserved variant IDs); updated Rider branding & COD default |
| **P3** | Storefront Branding & Checkout (`apps/storefront`) | `DONE` | Kept design intact; updated Rider branding, categories, ProductDetailPage (`FREE SIZE` + `specifications`), pure COD CheckoutPage; hid Reseller & BatchLookup routes/links |
| **P4** | Catalog Image Links & Seed Update | `DONE` | Wired verified Unsplash image URLs for all 9 categories & products; seed now soft-removes legacy audiences, categories, subcategories, and products |
| **P5** | Final Build, Lint & Verification | `DONE` | Fixed CRM `Sidebar.jsx` lint error; aligned `openapiPaths.js`, `hardeningAndDocs.test.js`, and synced `openapi.json` (108 paths); `npm run lint` (0 errors), `build:crm`, `build:storefront`, and core backend tests passed |
