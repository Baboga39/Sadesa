# Performance Audit — SADESA Chemical MSDS & Training Portal

## 1. Frontend Bundle & Code Splitting
- **Baseline Measurement (`vite build`):**
  - Single monolithic JS bundle: `dist/assets/index-DJcgZzQ1.js` = **1,081.41 kB** (gzip: `319.23 kB`), triggering Vite's `> 500 kB` chunk warning.
  - All 9 admin pages, `PublicTrainingLookupPage`, and `PublicPdfViewerPage` (including `pdfjs-dist`) were eagerly loaded even when an employee scanned the QR code just to browse `/`.
- **Optimization Implemented:**
  - Converted heavy/secondary routes in `apps/frontend/src/App.tsx` to `React.lazy` + `Suspense`.
  - Added `build.rollupOptions.output.manualChunks` in `apps/frontend/vite.config.ts` (`vendor-react`, `vendor-query`, `vendor-pdf`).
- **After Measurement (`vite build`):**
  - Main app chunk `dist/assets/index-CkakwOaF.js`: **157.91 kB** (gzip: **42.84 kB**) — **85.4% reduction** from 1,081.41 kB.
  - `vendor-pdf` (`pdfjs-dist`, 364.06 kB / 107.37 kB gzip) and all 9 admin pages + `PublicTrainingLookupPage` are now lazy-loaded on demand.
  - Zero Vite chunk-size (`> 500 kB`) warnings.

## 2. Backend & Database Query Efficiency
- **Bulk Employee Import (`admin-employees.routes.ts`):**
  - **Before:** Fetched all `employeeCode` rows from `employees` table (`findMany` with no `where` clause) and executed N sequential `tx.employee.create()` calls inside a loop.
  - **After:** Queries only `where: { employeeCode: { in: normalizedBatchCodes } }` and inserts in a single `tx.employee.createMany({ data, skipDuplicates: true })` statement.
- **Public Chemical Language Filtering (`public.routes.ts`):**
  - **Before:** Client-side filtering after pagination.
  - **After:** Database-level `documents: { some: { isCurrent: true, status: "ACTIVE", language: lang } }` filter leveraging the existing `@@index([chemicalId, language, isCurrent])` index.
