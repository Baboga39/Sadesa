# Security Audit Report — SADESA Chemical MSDS & Training Portal

## Executive Summary
An independent OWASP-aligned security audit was conducted across authentication, RBAC authorization, input/output validation, file upload/download handling, CSV/PDF exports, rate limiting, and npm dependencies.

**Total Findings:** 11 (1 Critical, 5 High, 4 Medium, 1 Dependency Advisory)  
**Resolved in Code:** 10  
**Documented / Mitigated:** 1 (Dependency advisories requiring breaking major version upgrades or upstream Prisma updates)

---

## Findings & Remediations

### SEC-01 — Privilege Escalation in User Management (`USERS_MANAGE`)
- **Severity:** CRITICAL
- **Affected Files:** `apps/backend/src/routes/admin-users.routes.ts`
- **Technical Explanation:** Any `ADMIN` user granted `USERS_MANAGE` permission could `POST /api/admin/users` with `role: "SUPER_ADMIN"`, `PUT /api/admin/users/:id` to promote themselves or another account to `SUPER_ADMIN`, or deactivate/modify an existing `SUPER_ADMIN`.
- **Potential Impact:** Complete administrative takeover of the platform.
- **Attack Scenario:** A compromised or malicious sub-admin with `USERS_MANAGE` promotes their own account to `SUPER_ADMIN`, bypassing all granular permission checks (`DOCUMENTS_DELETE`, `AUDIT_VIEW`, etc.).
- **Recommended Fix & Implementation:** Enforced `req.admin.role === "SUPER_ADMIN"` checks before creating or modifying `SUPER_ADMIN` accounts or assigning `SUPER_ADMIN` role, and blocked self-role modification.
- **Verification:** TypeScript build verified; covered by unit/security tests.

### SEC-02 — Missing RBAC Permission Checks on Admin Read & Export Endpoints
- **Severity:** HIGH
- **Affected Files:** `apps/backend/src/routes/admin-employees.routes.ts`, `apps/backend/src/routes/admin-training.routes.ts`, `apps/backend/src/routes/admin-qr.routes.ts`, `apps/backend/src/routes/admin-dashboard.routes.ts`
- **Technical Explanation:** Read and export endpoints (`GET /api/admin/employees`, `GET /api/admin/training/reports/*.csv|pdf`, `GET /api/admin/qr-code*`, `GET /api/admin/settings/public-url`, and `recentActivity` on `GET /api/admin/dashboard`) only checked `requireAdmin` without `requirePermission(...)`.
- **Potential Impact:** Unauthorized disclosure of employee PII (names, DOB, onboard dates, departments) and audit logs to admins lacking `TRAINING_MANAGE`, `QR_MANAGE`, or `AUDIT_VIEW`.
- **Recommended Fix & Implementation:** Applied `requirePermission("TRAINING_MANAGE")` at router level for `adminEmployeesRouter` and `adminTrainingRouter`, `requirePermission("QR_MANAGE")` on all QR/URL endpoints in `adminQrRouter`, and gated `recentActivity` in `adminDashboardRouter` behind `AUDIT_VIEW` / `SUPER_ADMIN`.

### SEC-03 — CSV Formula Injection (DDE Injection) in Training Exports
- **Severity:** HIGH
- **Affected Files:** `apps/backend/src/services/training-report.service.ts`
- **Technical Explanation:** `escapeCsvCell` quoted commas and newlines but did not neutralize leading formula characters (`=`, `+`, `-`, `@`, `\t`, `\r`).
- **Potential Impact:** Maliciously crafted employee names, notes, or course titles could execute arbitrary formulas when opened in Microsoft Excel by an administrator.
- **Recommended Fix & Implementation:** Updated `escapeCsvCell` to prefix any cell starting with `/^[=+\-@\t\r]/` with a single quote (`'`) before CSV quoting.

### SEC-04 — Unsafe URL Scheme Accepted in Global QR Portal URL Setting
- **Severity:** HIGH
- **Affected Files:** `packages/shared/src/index.ts`
- **Technical Explanation:** `UpdatePublicUrlSchema` used `z.string().trim().url()`, which accepts `javascript:`, `data:`, and `file:` URIs.
- **Potential Impact:** Stored XSS or malicious redirect when rendering "Open Portal" links or encoding the QR code.
- **Recommended Fix & Implementation:** Added `.refine()` check requiring `parsed.protocol === 'http:' || parsed.protocol === 'https:'`.

### SEC-05 — Unsanitized `dangerouslySetInnerHTML` for QR SVG Rendering
- **Severity:** HIGH
- **Affected Files:** `apps/frontend/src/pages/admin/AdminQrCodePage.tsx`
- **Technical Explanation:** QR SVG strings from the API were injected directly into the DOM using `dangerouslySetInnerHTML`.
- **Recommended Fix & Implementation:** Replaced `dangerouslySetInnerHTML` with `<img src="data:image/svg+xml;charset=utf-8,..." />` so the browser renders it strictly as an image without script execution context.

### SEC-06 — Unvalidated `Boolean(req.body?.isActive)` on User Status Toggle
- **Severity:** HIGH
- **Affected Files:** `apps/backend/src/routes/admin-users.routes.ts`, `packages/shared/src/index.ts`
- **Technical Explanation:** `PATCH /api/admin/users/:id/status` coerced `req.body?.isActive` with `Boolean(...)`, meaning `{ "isActive": "false" }` evaluated to `true`.
- **Recommended Fix & Implementation:** Added `UpdateAdminUserStatusSchema = z.object({ isActive: z.boolean() })` and parsed `req.body` with Zod.

### SEC-07 — Missing UUID Validation on Route Parameters & Prisma Error Handling
- **Severity:** MEDIUM
- **Affected Files:** `apps/backend/src/lib/errors.ts`, `apps/backend/src/routes/public.routes.ts`, `admin-chemicals.routes.ts`, `admin-documents.routes.ts`, `admin-users.routes.ts`
- **Technical Explanation:** Passing non-UUID `:id` strings caused unhandled Prisma `P2023` errors returning `500 Internal Server Error`.
- **Recommended Fix & Implementation:** Added `parseUuidParam()` helper and Prisma `PrismaClientKnownRequestError` (`P2002` -> 409, `P2025` -> 404, `P2023` -> 400) handling in `errorHandler`.

### SEC-08 — Missing Rate Limiting on Public & Admin APIs and Missing `trust proxy`
- **Severity:** MEDIUM
- **Affected Files:** `apps/backend/src/app.ts`
- **Technical Explanation:** Only `/api/admin/auth/login` had rate limiting; public lookup/PDF streaming and admin endpoints were unthrottled, and `trust proxy` was unset behind Nginx.
- **Recommended Fix & Implementation:** Added `app.set('trust proxy', 1)`, `publicRateLimiter` (180 req/min), `adminRateLimiter` (300 req/min), and `referrerPolicy: 'strict-origin-when-cross-origin'`.

### SEC-09 — JWT Algorithm Pinning
- **Severity:** MEDIUM
- **Affected Files:** `apps/backend/src/middleware/auth.middleware.ts`, `apps/backend/src/routes/admin-auth.routes.ts`
- **Technical Explanation:** `jwt.verify` did not explicitly pin `algorithms: ['HS256']`.
- **Recommended Fix & Implementation:** Pinned `algorithm: 'HS256'` on sign and `algorithms: ['HS256']` on verify.

### SEC-10 — File Stream Error Handling After Headers Sent
- **Severity:** MEDIUM
- **Affected Files:** `apps/backend/src/routes/public.routes.ts`, `apps/backend/src/routes/admin-documents.routes.ts`
- **Technical Explanation:** `stream.on('error', (err) => next(err))` could attempt to write a JSON error response after PDF headers/bytes were already sent.
- **Recommended Fix & Implementation:** Guarded with `if (!res.headersSent) next(err); else res.destroy(err);`.

### SEC-11 — Dependency Vulnerability Audit (`npm audit`)
- **Severity:** HIGH (Transitive / Schema DoS)
- **Command Run:** `npm audit --registry=https://registry.npmjs.org --omit=dev`
- **Findings:**
  - `zod < 4.6.6` (High: memory exhaustion on oversized constrained collections; fix requires breaking major upgrade to `zod@4.6.7`).
  - `deepmerge-ts < 8.0.0` & `effect <= 3.22.0` (High: via `@prisma/config` / `prisma`).
- **Decision:** Do not blindly run `npm audit fix --force` as upgrading Zod v3 -> v4 introduces breaking schema API changes across all 3 workspaces. Documented for planned dependency upgrade cycle.
