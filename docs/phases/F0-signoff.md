# Phase F0 Sign-Off: Design System & Frontend Monorepo Setup

**Target Version:** `fe-v0.0.0`  
**Status:** Completed & Fully Verified  
**Date:** 2026-11-11  

---

## 1. Scope & Deliverables Completed

### A. Shared UI & Design Tokens Architecture (`packages/shared-ui`)
- **Design Tokens (`src/tokens/index.js`):**
  - **Colors:** Derived directly from the official Younora logo emblem — Imperial Midnight Navy (`#001244`), Navy 950 (`#000D2E`), Navy 800 (`#071B4C`), Royal Polished Gold 500 (`#D4AF37`), Gold 600 (`#B27D31`), Pale Champagne Gold (`#F3E5AB`), Crisp Pearl White (`#FFFFFF`), Porcelain Canvas (`#F8FAFC`), Slate Neutral (`#E2E8F0`).
  - **Typography:** Editorial typography scale mapping **Cinzel** (lapidary uppercase Roman headings matching the logo wordmark) and **Plus Jakarta Sans** (high-legibility contemporary European geometric grotesk for body/UI/pricing).
  - **Tailwind Preset (`tailwind.preset.js`):** Shared across both frontend applications (`apps/crm` and `apps/storefront`).
  - **Zero AI Clutter Policy:** Strictly zero AI decorative tropes (no sparkles, no starburst gimmicks). Only functional, high-clarity Lucide icons.
  - **Official Logo Asset:** Integrated official emblem (`/logo.png`) into navigation headers across both applications.
- **Rule 7 (Paise for Money) Frontend Utilities (`src/utils/money.js`):**
  - `paiseToRupees(paise)`: Safe integer-to-rupee float conversion for display.
  - `rupeesToPaise(rupees)`: Converts user input rupees to integer paise without floating point inaccuracy.
  - `formatPaise(paise, options)`: Formats paise into Indian Rupee locale format (`₹1,499`, `₹1,499.00`).
  - `formatPaiseCompact(paise)`: Compact notation for dashboard KPIs (`₹1.5L`, `₹25K`).
- **Date & Time Utilities (`src/utils/date.js`):**
  - All timestamps formatted in Indian Standard Time (IST, `Asia/Kolkata`).
  - `formatISTDate(date, format)`: Formats dates into `DD MMM YYYY, hh:mm A IST`.
  - `formatRelativeTime(date)`: Humanized relative duration (`5m ago`, `2h ago`).
- **Universal API Client Factory with Token Refresh Mutex (`src/api/client.js`):**
  - Factory function `createApiClient({ baseURL, tokenAudience, ... })`.
  - Automatically attaches `Authorization: Bearer <token>`.
  - Passes `withCredentials: true` so HTTP-only refresh cookies (`ynr_admin_rt`, `ynr_cust_rt`) are securely sent.
  - **Deduplicated Refresh Queue (Mutex):** When multiple concurrent API calls encounter a `401 Unauthorized`, only a single refresh request (`/api/v1/auth/admin/refresh-token` or `/api/v1/auth/customer/refresh-token`) is executed; all pending requests await the new token and retry automatically without race conditions or logouts.
  - `normalizeError(error)`: Extracts standardized backend `AppError` payloads (`message`, `code`, `errors[]`, `statusCode`).
- **17 Accessible Luxury UI Component Primitives:**
  1. `Button`: Primary gold gradient, secondary, dark espresso, amber, ghost, danger, sizes (`sm`, `md`, `lg`, `icon`), loading spinner state.
  2. `Input`: Floating/stacked labels, prefix/suffix icons, Zod error message display.
  3. `Select`: Accessible dropdown select with styling matching luxury inputs.
  4. `Checkbox`: Custom styled luxury checkbox with checkmark and label/description.
  5. `Radio`: Custom luxury radio pill with active dot indicator.
  6. `Switch`: Accessible toggle switch with smooth translation animations.
  7. `Tabs`: Line and pill variant tab navigation with count badges.
  8. `Tooltip`: Lightweight hover/focus tooltip with custom positioning (`top`, `bottom`, `left`, `right`).
  9. `Badge`: Status pills for gold, amber, success, warning, danger, neutral, dark.
  10. `Modal`: Accessible dialog with backdrop blur, escape listener, and click-outside dismissal.
  11. `Drawer`: Slide-over drawer panel from right for carts, side filters, and detail drawers.
  12. `Skeleton` & `CardSkeleton`: Shimmer placeholder states for zero layout shift during loading.
  13. `EmptyState`: Editorial empty state with icon, title, description, and primary action slot.
  14. `Pagination`: Page navigation buttons, current page counter, and page size selector.
  15. `Breadcrumb`: Structured editorial navigation breadcrumbs.
  16. `DataTable`: Sortable columns, skeleton loading rows, empty state fallback, integrated pagination.
  17. `ToastProvider` & `useToast`: Global luxury toast notifications with auto-dismissal.

---

### B. CRM Frontend Application (`apps/crm`)
- **Technology Stack:** React 18, Vite 5, Tailwind CSS, React Router DOM 6, TanStack Query 5.
- **Port:** Dev server configured on port `5173`.
- **API Proxy:** Proxies `/api` to backend `http://localhost:5000`.
- **Design Showcase (`/design`):**
  - Renders all brand tokens, buttons, inputs, dropdowns, switches, badges, modal, drawer, toast trigger, and a live data table simulating inventory batch tracking.
- **Test Suite:** Vitest + React Testing Library verifying money conversion, Button, Input, Badge, Checkbox, Radio, Switch, Tabs, Tooltip, and error normalization.

---

### C. Storefront Application (`apps/storefront`)
- **Technology Stack:** React 18 (SPA with Vite matching CRM per owner specification), Tailwind CSS, React Router DOM 6, TanStack Query 5.
- **Port:** Dev server configured on port `3000`.
- **API Proxy:** Proxies `/api` to backend `http://localhost:5000`.
- **Design Showcase (`/design`):**
  - Luxury customer-facing presentation demonstrating editorial typography, product card mockup with integer paise pricing, shopping bag drawer, and shimmer loading skeletons.
- **Test Suite:** Vitest + React Testing Library verifying Rule 7 monetary display, product card rendering, and customer API client isolation.

---

## 2. Verification & Test Results

| Suite / Check | Command | Result |
|---|---|---|
| Monorepo Lint | `npm run lint` | ✅ **0 errors, 0 warnings** |
| CRM Tests | `npm run test:crm` | ✅ **13 / 13 passed** |
| Storefront Tests | `npm run test:storefront` | ✅ **3 / 3 passed** |
| CRM Production Build | `npm run build:crm` | ✅ **Success (dist generated)** |
| Storefront Production Build | `npm run build:storefront` | ✅ **Success (dist generated)** |

---

## 3. Architecture Commitments Verified
1. **Zero Code Duplication:** All UI components, tokens, date formatters, and the resilient API client are encapsulated in `@younora/shared-ui`.
2. **Rule 7 Strict Compliance:** All money is modeled, handled, and displayed using integer paise and `formatPaise`. No raw float math is executed on either frontend.
3. **Dedicated Endpoints:** CRM client targets `TOKEN_AUDIENCE.ADMIN` and `/api/v1/auth/admin/*`; Storefront client targets `TOKEN_AUDIENCE.CUSTOMER` and `/api/v1/auth/customer/*`.

