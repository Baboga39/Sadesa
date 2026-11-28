# System Architecture & Database Design
## Chemical MSDS Management & QR Code Portal

---

## 1. High-Level Architecture

The application is structured as a TypeScript monorepo (`apps/frontend`, `apps/backend`, `packages/shared`) backed by PostgreSQL 16/17 and an abstract `StorageProvider` (`LocalStorageProvider` for development, `S3StorageProvider` for production).

### Single Global QR Code Principle
- The system generates and manages **exactly one** global QR Code.
- It encodes the permanent public origin URL (`PUBLIC_PORTAL_URL`, e.g. `https://msds.company.com`).
- Employees scan the QR code -> land on the mobile-first Chemical Safety Library -> search by name or code -> select English (`EN`) or Vietnamese (`VI`) -> view or download the latest active PDF.
- Updating chemicals or uploading new MSDS revisions **never** requires reprinting QR codes.

---

## 2. Database ERD (PostgreSQL + Prisma)

```mermaid
erDiagram
    AdminUser ||--o{ Chemical : "creates/updates"
    AdminUser ||--o{ ChemicalDocument : "uploads"
    AdminUser ||--o{ AuditLog : "performs"
    Chemical ||--o{ ChemicalDocument : "has versions"

    AdminUser {
        string id PK "uuid"
        string username UK
        string email UK
        string passwordHash
        enum role "SUPER_ADMIN | ADMIN"
        boolean isActive
        datetime createdAt
        datetime updatedAt
    }

    Chemical {
        string id PK "uuid"
        string chemicalCode UK
        string chemicalName
        string description "nullable"
        boolean isActive
        string createdById FK
        string updatedById FK
        datetime createdAt
        datetime updatedAt
    }

    ChemicalDocument {
        string id PK "uuid"
        string chemicalId FK
        enum language "EN | VI"
        string version
        datetime revisionDate
        string originalFileName
        string storageKey UK
        int fileSize
        string mimeType "application/pdf"
        string checksum "sha256"
        boolean isCurrent
        enum status "ACTIVE | ARCHIVED | INACTIVE"
        string notes "nullable"
        string uploadedById FK
        datetime createdAt
    }

    SystemSetting {
        string key PK
        string value
        string updatedById FK "nullable"
        datetime updatedAt
    }

    AuditLog {
        string id PK "uuid"
        string userId FK "nullable"
        string action
        string entityType
        string entityId
        string description
        json metadata "nullable"
        datetime createdAt
    }
```

### Data Integrity Rules
1. **Partial Unique Index**: `CREATE UNIQUE INDEX "uq_chemical_documents_current_per_lang" ON "chemical_documents"("chemical_id", "language") WHERE ("is_current" = true);` guarantees at the database level that only one current document exists per chemical + language.
2. **Transactional Version Replacement**: Uploading a new version uploads the validated PDF to object storage first, then atomically demotes the previous `isCurrent = true` record to `isCurrent = false, status = 'ARCHIVED'` and inserts the new `isCurrent = true, status = 'ACTIVE'` record inside `prisma.$transaction()`.
3. **Failure Safety**: If PDF validation (`%PDF-` magic bytes, MIME, size) or storage fails, the transaction never runs and the existing current document remains active.

---

## 3. Security Controls

- **Authentication**: `bcryptjs` (cost factor 12) password hashing + signed JWT (`HS256`) + `isActive` user verification on every admin request.
- **Rate Limiting**: `express-rate-limit` on `POST /api/admin/auth/login` (20 attempts / 15 min).
- **File Upload Security**: Memory-buffered upload with 20 MB limit, MIME check, `%PDF-` magic-byte verification, SHA-256 checksum, UUID storage keys, and strict path-traversal rejection in `LocalStorageProvider`.
- **Public Data Isolation**: Public endpoints filter strictly by `chemical.isActive = true`, `document.isCurrent = true`, `document.status = 'ACTIVE'` and never expose `storageKey`, `notes`, `AdminUser`, or `AuditLog`.
