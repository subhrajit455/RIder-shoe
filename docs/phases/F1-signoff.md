# Phase F1 Sign-Off: CRM Shell, Auth & Permissions

**Target Version:** `fe-v0.1.0`  
**Status:** Completed & Fully Verified  
**Date:** 2026-11-11  

---

## 1. Scope & Deliverables Completed

### A. Authentication & Session Management
- **Admin Login Screen (`apps/crm/src/pages/Login.jsx`):**
  - Form validation with structured error handling for administrator email and password.
  - Styled with the official **Imperial Midnight Navy (`#001244`) & Royal Polished Gold (`#D4AF37`)** brand identity and emblem.
  - Communicates directly with `POST /api/v1/auth/admin/login`, storing the short-lived access token in memory/localStorage while the backend issues the rotating HTTP-only refresh cookie (`ynr_admin_rt`).
  - Session expiration warning banner displayed when redirected with `?expired=1`.
  - Development quick-preset button for convenient Super Admin credentials autofill.
- **Session Hydration & Refresh Mutex Integration (`src/context/AuthContext.jsx`):**
  - Automatically hydrates admin profile (`GET /api/v1/admin/me`) on mount if a token exists.
  - Coordinates with `@younora/shared-ui`'s resilient API client to handle `401 Unauthorized` responses via deduplicated silent token refresh (`POST /api/v1/auth/admin/refresh`).
  - Seamlessly redirects to `/login?expired=1` if the refresh session has been revoked or expired.
- **Logout Flow:**
  - Calls `POST /api/v1/auth/admin/logout`, clears tokens and user state, and routes to `/login`.

---

### B. Protected CRM Shell Layout
- **Collapsible Luxury Sidebar (`apps/crm/src/components/layout/Sidebar.jsx`):**
  - Displays Younora official logo emblem, title, and portal status.
  - Organized by domain sections:
    - **Overview:** Dashboard (`/`)
    - **Catalog:** Products & Matrix (`/catalog/products`), Taxonomy & Sizes (`/catalog/categories`)
    - **Inventory & FIFO:** Batch Lineage (`/inventory/batches`)
    - **Sales & Fulfilment:** Orders & Payments (`/orders`), Bigship Shipping (`/shipments`), Manual Returns (`/returns`)
    - **Reselling Programme:** Reseller Accounts (`/resellers`), Payout Requests (`/payouts`)
    - **Administration:** Staff Management (`/staff`), Platform Settings (`/settings`), Audit Ledger (`/audit`), Design Showcase (`/design`)
  - **Dynamic RBAC Menu Visibility:** Non-superadmin staff only see navigation links corresponding to their explicitly granted permissions. `SUPER_ADMIN` automatically sees all navigation items.
- **Header Topbar (`apps/crm/src/components/layout/Topbar.jsx`):**
  - Mobile hamburger toggle for sidebar drawer.
  - **Global Batch Search Box (§11):** Instant lookup by batch number with Enter shortcut leading to `/inventory/batches?search=...`.
  - Operational time display in Indian Standard Time (`IST UTC+05:30`).
  - User profile menu: Staff initials avatar, name, role badge, quick links to Account Profile (`/profile`), Security & Password, and Sign Out.
- **Dynamic Breadcrumbs (`apps/crm/src/components/layout/Breadcrumbs.jsx`):**
  - Contextual route breadcrumbs indicating current section hierarchy.

---

### C. RBAC Route Guards & Error States
- **`<ProtectedRoute>`:** Blocks unauthenticated access and preserves destination location for seamless post-login redirection.
- **`<PermissionGuard>`:** Enforces required granular permission or role. If access is denied, renders a luxury **403 Access Denied** (`AccessDenied.jsx`) screen with the required capability label and "Back to Dashboard" action.
- **`<PublicOnlyRoute>`:** Prevents already authenticated staff from seeing the `/login` screen, redirecting them straight to the dashboard.
- **`<NotFound>`:** Editorial 404 screen for missing CRM routes.

---

### D. Staff Management Screen (`apps/crm/src/pages/StaffManagement.jsx`)
- Strictly restricted to `ROLES.SUPER_ADMIN`.
- **Staff Data Table:**
  - Lists staff members with name, email, role badge (`SUPER_ADMIN` vs `STAFF`), status pill (`ACTIVE` vs `DEACTIVATED`), capability count, and creation timestamp formatted in IST.
  - Search filtering by name/email, role dropdown, and status dropdown.
- **Provision Staff Account Drawer:**
  - Form capturing full name, business email, temporary password, phone number, and role.
  - Granular permissions checklist grouped into 5 categories (Catalog, Inventory, Orders, Reselling, System).
  - Super Admin toggle auto-grants and locks all permissions with explicit note.
  - Calls `POST /api/v1/admin/staff`.
- **Edit Capabilities Drawer:**
  - Allows Super Admin to reconfigure staff permissions on the fly via `PATCH /api/v1/admin/staff/:id`.
- **Deactivate / Reactivate Confirmation Modal:**
  - Calls `PATCH /api/v1/admin/staff/:id/deactivate` and `reactivate`.
  - **Self-Deactivation Guard:** Prevents the logged-in Super Admin from deactivating their own account.

---

### E. Account Profile & Security Screen (`apps/crm/src/pages/Profile.jsx`)
- Overview card showing admin initials, name, email, role, and assigned RBAC permissions pills.
- **Personal Information Form:** Updates administrator name and phone number via `PATCH /api/v1/admin/me`.
- **Change Password Form:** Validates current password, new password length (minimum 8 characters), and confirmation match via `POST /api/v1/admin/me/change-password`.

---

### F. Dual CJS/ESM Monorepo Support for `@younora/shared-constants`
- Authored native ESM module `packages/shared-constants/src/index.mjs` and `src/permissions.mjs`.
- Configured package exports in `packages/shared-constants/package.json` ensuring both backend Node.js (`require`) and frontend Vite/Rollup (`import`) resolve native named exports with zero bundler friction.

---

## 2. Verification & Test Results

| Suite / Check | Command | Result |
|---|---|---|
| Monorepo Lint | `npm run lint` | ✅ **0 errors, 0 warnings** |
| CRM Tests | `npm run test:crm` | ✅ **19 / 19 passed** |
| Storefront Tests | `npm run test:storefront` | ✅ **3 / 3 passed** |
| CRM Production Build | `npm run build:crm` | ✅ **Success (`dist/` generated, 8.80s)** |
| Storefront Production Build | `npm run build:storefront` | ✅ **Success (`dist/` generated, 8.30s)** |

---

## 3. Architecture Commitments Verified
1. **RBAC Isolation:** All staff actions, routes, and menu links strictly honor user roles and permissions with `SUPER_ADMIN` bypass.
2. **Session Resilience:** Refresh mutex deduplicates concurrent refresh calls and prevents race conditions.
3. **Paise for Money (Rule 7):** All executive KPIs format values using integer paise (`formatPaise`).
4. **Zero AI Clutter:** Clean, professional haute couture styling with official Younora emblem and functional Lucide icons.

