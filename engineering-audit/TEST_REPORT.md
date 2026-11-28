# Test Report — SADESA Chemical MSDS & Training Portal

## 1. Build & Type Checking
- **Command:** `npm run build` (`packages/shared`, `apps/backend`, `apps/frontend`)
- **Status:** PASSED (exit code 0, 14.02s)
- **TypeScript:** `tsc` (shared, backend) and `tsc -b` (frontend) passed with 0 errors.
- **Vite Production Bundle:** Built 1,820 modules with code-split chunks (`index`: 157.91 kB / 42.84 kB gzip).

## 2. Automated Unit & Middleware Tests (No DB Required)
- **Command:** `npx --workspace=apps/backend vitest run tests/security-and-utils.test.ts`
- **Status:** PASSED — **13 / 13 tests passed** (122ms)
  - `UpdatePublicUrlSchema`: accepts `http://`/`https://`, rejects `javascript:`, `data:`, `ftp:` (2 tests)
  - `UpdateAdminUserStatusSchema`: rejects string coercion `"false"`, requires boolean (1 test)
  - `parseUuidParam`: accepts UUIDs, rejects malformed IDs with `BadRequestError` (1 test)
  - `buildCsvBuffer`: neutralizes leading `=`, `+`, `-`, `@` formula injection characters + UTF-8 BOM (1 test)
  - `resolveEffectivePermissions`: `SUPER_ADMIN` full access & `ADMIN` filtering (2 tests)
  - `parsePagination` & `buildPaginationMeta`: limit clamping and `limit=all` (1 test)
  - `generateStorageKey` & `computeSha256` (1 test)
  - Express Supertest middleware checks: `/api/health` 200 + `nosniff`, malformed UUID 400 `BAD_REQUEST`, unauthenticated `/api/admin/employees` 401 `UNAUTHORIZED`, unknown `/api/unknown-endpoint` 404 `NOT_FOUND` (4 tests)

## 3. DB-Dependent Integration Tests (`tests/api.test.ts`, `tests/training.test.ts`)
- **Status:** BLOCKED / SKIPPED in this environment (2 test files, 26 tests skipped)
- **Reason:** `.env` targets PostgreSQL on `localhost:5433/chemical_msds` (Docker Compose). Docker Desktop daemon is not running in this non-interactive environment (`open //./pipe/dockerDesktopLinuxEngine: The system cannot find the file specified`), so database-backed integration tests and live browser E2E against a running DB could not be executed.
