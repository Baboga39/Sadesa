# Chemical MSDS Management & QR Code Portal

A production-ready web application that enables employees to access up-to-date Chemical Safety Data Sheets (MSDS/SDS) on mobile devices by scanning **one permanent global QR Code**.

---

## Architecture Overview

- **Monorepo**: `apps/frontend` (React 18 + Vite + TypeScript + Tailwind CSS + Radix UI), `apps/backend` (Node.js + Express + TypeScript + Prisma), `packages/shared` (Zod schemas & DTOs).
- **Database**: PostgreSQL 16 with Prisma ORM and a partial unique index (`uq_chemical_documents_current_per_lang`) enforcing at most one current document per `(chemical_id, language)`.
- **File Storage**: `StorageService` abstraction supporting local filesystem (`./storage`) for development and S3-compatible object storage (`STORAGE_PROVIDER=s3`) for production.
- **Single Global QR Code**: Always encodes `PUBLIC_PORTAL_URL` (the public Chemical Safety Library homepage). Updating chemicals or replacing MSDS revisions never invalidates printed QR codes.

---

## Quick Start (Local Development)

### 1. Prerequisites
- Node.js 20+ (tested on v24.14.1)
- Docker Desktop (for PostgreSQL)

### 2. Environment Setup
```bash
cp .env.example .env
```

### 3. Start PostgreSQL
```bash
docker compose up -d postgres
```

### 4. Install Dependencies, Migrate & Seed
```bash
npm install
npm run build --workspace=packages/shared
npm run db:generate
npm run db:migrate
npm run db:seed
```

The seed script creates the initial administrator (configured via `ADMIN_SEED_*` in `.env`) and imports `SADE WHITE TP (4436)` English & Vietnamese MSDS PDFs if present.

### 5. Run Development Servers
```bash
npm run dev
```
- **Public Portal**: `http://localhost:5173`
- **Admin Portal**: `http://localhost:5173/admin`
- **Backend API**: `http://localhost:4000/api/health`

---

## Running Tests
```bash
npm test
```

---

## Production Deployment (Docker Compose)
```bash
docker compose up -d --build
```
- Frontend (Nginx + API proxy): `http://localhost:8080`
- Backend API: `http://localhost:4000`
