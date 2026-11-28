# Functional & Business Audit — SADESA Chemical MSDS & Training Portal

| Feature | Status | Issues | Business Impact | Priority | Recommended Action |
|---|---|---|---|---|---|
| Public Chemical Library & Search | COMPLETE (Fixed) | Language filter (`EN`/`VI`) previously filtered only the current page client-side, causing inaccurate counts and missing results across pages | Employees searching for Vietnamese/English MSDS could miss valid chemicals | High | Added server-side `lang` filter in `GET /api/public/chemicals` and wired `PublicLibraryPage.tsx` (Resolved) |
| Public Chemical Detail & PDF Viewer | COMPLETE | None critical; inline `pdfjs-dist` rendering + direct download fallback work cleanly | High | Keep as-is |
| Public Training Lookup (`/training`) | COMPLETE (Fixed) | Missing error state & retry action on API failure; silently showed "not found" | Employees could misinterpret network/rate-limit errors as missing records | Medium | Added `isError` + Retry `EmptyState` in `PublicTrainingLookupPage.tsx` (Resolved) |
| Admin Authentication & RBAC | COMPLETE (Fixed) | Read/export endpoints lacked `requirePermission`; `USERS_MANAGE` allowed `SUPER_ADMIN` escalation; status toggle used `Boolean()` | Critical security & compliance risk | Critical | Enforced router/endpoint permissions, escalation guards, and Zod status schema (Resolved) |
| Admin Chemical Management & Bulk Import | COMPLETE | `bulk-import` works cleanly | High | Keep as-is |
| Admin MSDS Upload & Version History | COMPLETE (Fixed) | Upload modal chemical dropdown was capped at `limit=100`, hiding chemicals beyond 100 | Admins with >100 chemicals could not upload MSDS for newer chemicals | High | Changed dropdown query to `limit: 'all'` in `AdminDocumentsPage.tsx` (Resolved) |
| Admin Employees & Bulk Import | COMPLETE (Fixed) | `bulk-import` loaded all employee codes and inserted row-by-row | Slower imports as headcount grows | Medium | Optimized to targeted `IN` query + `createMany` (Resolved) |
| Admin Training Courses & Attendance | COMPLETE | Department targeting and attendance modal work cleanly | High | Keep as-is |
| Admin Training Reports (CSV & PDF) | COMPLETE (Fixed) | CSV export lacked formula injection sanitization | Security risk in Excel | High | Added formula-prefix neutralization in `escapeCsvCell` (Resolved) |
| Admin Global QR Codes | COMPLETE (Fixed) | Used `dangerouslySetInnerHTML` for SVG and lacked clipboard `try/catch` | XSS sink & unhandled promise rejection on HTTP/denied clipboard | High | Replaced with `<img>` data URI and `try/catch` in `AdminQrCodePage.tsx` (Resolved) |
| Admin Settings & Audit Logs | COMPLETE (Fixed) | `ACTION_META` lacked labels/colors for 14 employee & training audit actions | Raw enum strings shown in Audit Log table & missing filter options | Low | Added all 14 employee/training `ACTION_META` entries in `AdminSettingsPage.tsx` (Resolved) |
