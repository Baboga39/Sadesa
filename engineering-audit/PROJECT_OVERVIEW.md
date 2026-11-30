# Project Overview — SADESA Chemical MSDS & Training Portal

## 1. Purpose

A full-stack monorepo web application for **SADESA** enabling:

1. **Public Chemical Safety Library (`/`, `/chemicals/:id`, `/chemicals/:id/documents/:docId`)**: Employees scan a single permanent global QR code to search active chemicals and view/download the latest active MSDS PDFs in English (`EN`) or Vietnamese (`VI`) on mobile or desktop.
2. **Public Employee Training Lookup (`/training`)**: Employees scan a permanent QR code to look up their completed and pending safety training courses.
3. **Administrator Portal (`/admin/*`)**: Authenticated, role- and permission-based management of Chemicals (CRUD + CSV bulk import), MSDS Documents (single & batch PDF upload, version history, restore, delete), Employees (CRUD + CSV bulk import), Training Courses & Attendance (department targeting, bulk attendance, CSV/PDF reports via `pdfmake`), Global QR Codes (SVG/PNG download + printable poster), Admin Users & Permissions, and System Settings / Audit Logs.

## 2. Technology Stack

| Layer                   | Technology                                                                                                                                              |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Monorepo                | npm workspaces (`packages/shared`, `apps/backend`, `apps/frontend`)                                                                                     |
| Shared Contracts        | TypeScript, Zod (`@msds/shared`)                                                                                                                        |
| Backend                 | Node.js (ESM), Express 4, TypeScript, Prisma ORM 6, PostgreSQL 16                                                                                       |
| Auth & Security         | JWT (`jsonwebtoken`), `bcryptjs`, `helmet`, `cors`, `express-rate-limit`                                                                                |
| File Handling & Reports | `multer` (memory storage), `@aws-sdk/client-s3`, `qrcode`, `pdfmake`                                                                                    |
| Frontend                | React 18, Vite 6, TypeScript, Tailwind CSS 3, Radix UI, React Router 7, TanStack Query 5, React Hook Form + Zod, `pdfjs-dist`, `lucide-react`, `sonner` |
| Testing                 | Vitest 3, Supertest 7                                                                                                                                   |

## 3. Architecture Diagram

```mermaid
flowchart LR
  User["Employee / Mobile Browser"] -->|HTTPS / HTTP| FE["React SPA (Vite / Nginx)"]
  Admin["HSEAdministrator"] -->|JWT Bearer Auth| FE
  FE -->|"/api/public/*"| API["Express API (apps/backend)"]
  FE -->|"/api/admin/*"| API
  API --> Shared["@msds/shared (Zod & DTOs)"]
  API --> Prisma["Prisma ORM"]
  Prisma --> PG[("PostgreSQL")]
  API --> Storage["StorageService (Local FS / S3)"]
```

## 4. Module Responsibilities

- `packages/shared/src/index.ts`: Single source of truth for Zod validation schemas, permission definitions (`AdminPermissionSchema`), and API DTO interfaces.
- `apps/backend/src/app.ts`: Express app wiring (`helmet`, `cors`, JSON body parser, route mounting, 404/error middleware).
- `apps/backend/src/middleware/auth.middleware.ts`: JWT verification, active user check, `requireRole`, `requirePermission`.
- `apps/backend/src/routes/`:
  - `public.routes.ts`: Unauthenticated chemical library, PDF streaming, and training lookup endpoints.
  - `admin-auth.routes.ts`: Login (rate-limited), logout, and `/me` profile.
  - `admin-dashboard.routes.ts`: Overview KPIs and recent documents/activity.
  - `admin-chemicals.routes.ts`: Chemical CRUD, status toggle, bulk import.
  - `admin-documents.routes.ts`: Single/batch PDF upload, version history, version promotion, download, delete.
  - `admin-employees.routes.ts`: Employee CRUD, department list, bulk import.
  - `admin-training.routes.ts`: Course CRUD, attendance, training records, CSV/PDF reports.
  - `admin-qr.routes.ts`: Global QR generation/download, `PUBLIC_PORTAL_URL` settings, audit logs.
  - `admin-users.routes.ts`: Admin user CRUD and permission management.
- `apps/backend/src/services/`: `storage.service.ts` (Local/S3), `audit.service.ts`, `training-report.service.ts` (CSV/PDF).
- `apps/frontend/src/pages/`: Public pages (`PublicLibraryPage`, `PublicChemicalDetailPage`, `PublicPdfViewerPage`, `PublicTrainingLookupPage`) and Admin pages (`AdminOverviewPage`, `AdminChemicalsPage`, `AdminDocumentsPage`, `AdminEmployeesPage`, `AdminTrainingCoursesPage`, `AdminTrainingHistoryPage`, `AdminQrCodePage`, `AdminUsersPage`, `AdminSettingsPage`).

## 5. Architectural Risks Identified

1. **Authorization gaps on read/export admin routes**: Several GET/export endpoints lack `requirePermission(...)` checks, and `ADMIN` users with `USERS_MANAGE` can elevate roles to `SUPER_ADMIN`.
2. **Route & data-access coupling**: Business logic and Prisma queries live directly inside Express route handlers rather than a service/repository layer, making unit testing without a live DB harder.
3. **Frontend bundle size**: All admin pages and `pdfjs-dist` are eagerly bundled into a single 1.08 MB JS chunk.
4. **Input & output sanitization**: Missing UUID param validation, unvalidated URL schemes in `UpdatePublicUrlSchema`, CSV formula injection in exports, and `dangerouslySetInnerHTML` for QR SVG rendering.
