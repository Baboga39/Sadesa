# REST API Specification

All endpoints return a consistent JSON envelope:
- **Success**: `{ "success": true, "data": ..., "meta": { "page", "limit", "total", "totalPages" } }`
- **Error**: `{ "success": false, "error": { "code": "...", "message": "...", "details": ... } }`

---

## Public Endpoints (No Authentication)

| Method | Path | Description |
| :--- | :--- | :--- |
| `GET` | `/api/health` | Service health check |
| `GET` | `/api/public/chemicals?q=&page=1&limit=24` | List/search active chemicals with available current languages |
| `GET` | `/api/public/chemicals/:id` | Active chemical details and current active documents |
| `GET` | `/api/public/chemicals/:id/documents` | Current active documents for an active chemical |
| `GET` | `/api/public/documents/:id` | Public metadata for a current active document |
| `GET` | `/api/public/documents/:id/file?download=1` | Stream PDF inline or as attachment (`download=1`) |

---

## Admin Authentication

| Method | Path | Description |
| :--- | :--- | :--- |
| `POST` | `/api/admin/auth/login` | Authenticate with `identifier` (username/email) + `password` |
| `POST` | `/api/admin/auth/logout` | Record logout audit event (requires Bearer JWT) |
| `GET` | `/api/admin/auth/me` | Return current authenticated admin profile |

---

## Admin Management (Requires `Authorization: Bearer <token>`)

| Method | Path | Description |
| :--- | :--- | :--- |
| `GET` | `/api/admin/dashboard` | KPIs, recently updated documents, recent chemicals, and recent activity |
| `GET` | `/api/admin/chemicals?q=&status=&page=&limit=` | Paginated chemical list |
| `POST` | `/api/admin/chemicals` | Create new chemical (enforces unique `chemicalCode`) |
| `GET` | `/api/admin/chemicals/:id` | Chemical detail with full document history |
| `PUT` | `/api/admin/chemicals/:id` | Update chemical metadata |
| `PATCH` | `/api/admin/chemicals/:id/status` | Activate or deactivate chemical |
| `GET` | `/api/admin/documents?chemicalId=&language=&status=&q=` | List all documents (current & archived) |
| `POST` | `/api/admin/documents/upload` | Upload PDF (`file`, `chemicalId`, `language`, `version`, `revisionDate`, `notes`) |
| `GET` | `/api/admin/documents/chemical/:chemicalId` | Version history for a chemical |
| `GET` | `/api/admin/documents/:id` | Document metadata |
| `PATCH` | `/api/admin/documents/:id/current` | Promote an archived version to current |
| `GET` | `/api/admin/documents/:id/download` | Download any version (current or archived) |
| `GET` | `/api/admin/qr-code` | Get `publicUrl` and SVG preview of the global QR code |
| `GET` | `/api/admin/qr-code/download?format=png\|svg` | Download global QR code as PNG or SVG |
| `GET` | `/api/admin/settings/public-url` | Get configured public portal URL |
| `PUT` | `/api/admin/settings/public-url` | Update configured public portal URL |
| `GET` | `/api/admin/audit-logs?page=1&limit=20` | Paginated administrative audit logs |
