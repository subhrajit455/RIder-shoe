# Younora — Project-Wide Engineering & Architecture Instructions

> Permanent engineering rules, architecture conventions, and quality standards for all AI agents and engineers working on the **Younora** luxury fashion e-commerce platform.

---

## 1. Project Overview & Repository Architecture

Younora is an npm monorepo providing a high-end luxury Indian ethnic and contemporary fashion commerce ecosystem.

### Workspace Structure
```
Younora/
├── apps/
│   ├── backend/             # Node.js + Express 5 + MongoDB Core API (@younora/backend)
│   ├── storefront/          # Next.js customer-facing luxury e-commerce portal (Phase F)
│   └── crm/                 # Vite + React administrative and reseller management portal (Phase F)
├── packages/
│   └── shared-constants/    # Core enums, roles, permissions, order states (@younora/shared-constants)
├── docs/
│   ├── openapi.json         # Master OpenAPI 3.0.3 specification
│   ├── runbooks/            # Operational, recovery, and drill procedures
│   ├── phases/              # Phase sign-off documents and progress tracker
│   └── PLAN.md              # Complete technical master architecture and roadmap
└── reference/               # Legacy reference codebase (READ-ONLY)
```

### Workspace Commands
- Run backend tests: `npm test --workspace=@younora/backend`
- Run linting: `npm run lint`
- Start backend dev server: `npm run dev:backend`
- Add package to specific workspace: `npm install <package> --workspace=@younora/<app>`

---

## 2. Core Engineering Principles (Karpathy Guidelines)

All development must adhere to the four mandatory Karpathy principles:

### Principle 1: Think Before Coding
- **Never guess or assume:** If a requirement is ambiguous, explicitly surface the trade-offs and clarify before writing code.
- **Inspect existing patterns:** Examine adjacent modules, schemas, controllers, and tests before introducing new patterns.
- **Surface trade-offs:** Present clear architectural options with pros and cons when multiple solutions exist.

### Principle 2: Simplicity First
- **Minimum viable code:** Implement only what the task requires. Avoid speculative features, premature abstractions, or unused configuration hooks.
- **Prefer existing utilities:** Reuse project utilities (`core/http/response`, `core/utils/money`, `core/errors/appError`, `@younora/shared-constants`) rather than creating ad-hoc helpers.
- **Keep functions focused:** Write concise, readable, and well-typed functions. If a function exceeds 50 lines, evaluate if it can be simplified.

### Principle 3: Surgical Changes
- **Tight blast radius:** Touch only the files strictly required by the current task or phase.
- **Never refactor unrelated code:** Do not modify unrelated formatting, rename existing models, or delete comments.
- **Preserve API contracts:** Never break or alter existing request/response shapes without explicit approval.
- **Clean up your own orphans:** If your change makes an import or variable unused, clean it up immediately.

### Principle 4: Goal-Driven Execution
- **Establish verifiable criteria:** Every feature or fix must have defined verification steps and automated tests.
- **Loop until verified:** Run tests, linter (`npm run lint`), and builds to verify that all checks pass before declaring work complete.

---

## 3. UI/UX Pro Max Design Standard (Frontend Applications)

For any task involving user interfaces, styling, or frontend components (`apps/storefront` or `apps/crm`):

1. **Activate UI/UX Pro Max:** Reference the installed `.agents/skills/ui-ux-pro-max` guidelines.
2. **Luxury Brand Identity:** Younora represents luxury Indian haute couture. Design choices must reflect understated elegance, editorial layouts, generous whitespace, refined typography, and high-contrast accessibility.
3. **Design System First:** Before building screens, query the design system tools (`scripts/design_system.py`) to align on color tokens, typography pairings, and layout structures.
4. **Responsive & Accessible:** All interfaces must maintain seamless mobile, tablet, and desktop responsiveness and WCAG AA contrast compliance.
5. **No Visual Fluff:** Avoid generic AI-styled gradients, excessive floating animations, or cluttered widgets. Usability and performance always supersede superficial effects.
6. **Consistent Component States:** Every data component must implement dedicated Loading (Skeleton), Empty, Error, and Success states.

---

## 4. Backend Architecture & Standards (`@younora/backend`)

### Technology Stack
- **Runtime & Framework:** Node.js, Express 5
- **Database & ODM:** MongoDB (Replica Set required for transactions), Mongoose 8
- **Validation:** Zod schemas
- **Logging & Monitoring:** Pino, Pino-HTTP, unique `X-Request-Id` tracing
- **Security:** Helmet CSP, CORS origin whitelisting, Express Rate Limit, HPP, Mongo Sanitize

### Golden Backend Rules
1. **Rule 7 (Paise for Money):**
   - **All monetary values must be stored, computed, and transmitted as integer paise** ($1\text{ Rupee} = 100\text{ paise}$).
   - Never use floating-point numbers for currency.
   - Use `paiseToRupees` and `rupeesToPaise` from `src/core/utils/money.js`.
2. **Standard HTTP Response Contract:**
   - Success responses must use `sendSuccess(res, { statusCode, message, data, meta })`:
     ```json
     {
       "success": true,
       "message": "Operation description",
       "data": { ... },
       "meta": { "page": 1, "limit": 20, "total": 100 }
     }
     ```
   - Error responses must use `AppError` and the global error middleware:
     ```json
     {
       "success": false,
       "message": "Error description",
       "code": "ERROR_CODE_STRING",
       "errors": [ ... ]
     }
     ```
3. **Database Transactions:**
   - Multi-document state changes (Order placement, FIFO stock allocation, manual returns restocking, reseller payouts) must execute inside a Mongoose database transaction session with automatic rollback on error.
4. **FIFO Inventory Accounting:**
   - Stock allocations and restocking must strictly track batch lineage. Sum of available batch units must always equal Variant stock.
5. **Timezone Integrity:**
   - All operational boundaries, daily KPI resets, and business reports evaluate Indian Standard Time (IST, UTC+05:30).

---

## 5. Security & Protection Guidelines

- **Authentication:**
  - Short-lived JWT access tokens (`15m`) passed via `Authorization: Bearer <token>`.
  - Hashed rotating refresh tokens (`7d`) stored in HTTP-only cookies (`ynr_admin_rt`, `ynr_cust_rt`).
  - Strict audience validation: `TOKEN_AUDIENCE.ADMIN` vs `TOKEN_AUDIENCE.CUSTOMER`.
- **Authorization (RBAC):**
  - Admin endpoints must enforce role and permission checks (`requirePermission(...)`, `requireAnyPermission(...)`).
  - `SUPER_ADMIN` role bypasses fine-grained permission checks.
- **Sensitive Data Isolation:**
  - Supplier cost prices (`costPrice`, `costPerUnit`) and supplier names are strictly redacted unless the user possesses the `inventory.view-cost` permission or `SUPER_ADMIN` role.
  - Customer passwords, refresh token hashes, and private payment secrets must never appear in API responses or logs.

---

## 6. Swagger & OpenAPI Documentation Standards

- **Specification:** OpenAPI 3.0.3.
- **Swagger UI Endpoint:** Accessible at `/api-docs` (and `/docs`).
- **OpenAPI JSON Spec:** Accessible at `/api-docs.json` (and `/api-docs/openapi.json`).
- **Endpoint Documentation Checklist:**
  - Clear summary and detailed description.
  - Path and query parameters with types and constraints.
  - Request body schemas with field requirements and realistic examples.
  - Standard response schemas (200, 201).
  - Accurate error status codes (400, 401, 403, 404, 409, 429).
  - Explicit security requirements (`BearerAuth`, `CookieAuth`).
- **Zero Secret Exposure:** Never document real credentials, private keys, or internal webhook secrets in OpenAPI specs.

---

## 7. Change Management & Verification Protocol

- **Never execute destructive Git commands:** Do not run `git commit`, `git tag`, or `git push` directly. Always propose the commit message and tag for manual execution by the project owner.
- **Pre-Merge Validation Loop:**
  1. `npm run lint` (Must pass with 0 errors, 0 warnings).
  2. `npm test --prefix apps/backend` (All integration and unit test suites must pass).
  3. Verify OpenAPI documentation matches actual implementation.

