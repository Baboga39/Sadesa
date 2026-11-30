-- Enable pg_trgm extension for fast ILIKE / full-text similarity searches
CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- ── chemicals ──────────────────────────────────────────────────────────────
-- Trigram indexes for case-insensitive substring search (ILIKE '%keyword%')
CREATE INDEX IF NOT EXISTS "chemicals_chemical_name_trgm_idx"
  ON "chemicals" USING GIN ("chemical_name" gin_trgm_ops);

CREATE INDEX IF NOT EXISTS "chemicals_chemical_code_trgm_idx"
  ON "chemicals" USING GIN ("chemical_code" gin_trgm_ops);

CREATE INDEX IF NOT EXISTS "chemicals_description_trgm_idx"
  ON "chemicals" USING GIN ("description" gin_trgm_ops);

-- Composite index for status + updatedAt (used in list ordering with filter)
CREATE INDEX IF NOT EXISTS "chemicals_is_active_updated_at_idx"
  ON "chemicals" ("is_active", "updated_at" DESC);

-- ── employees ──────────────────────────────────────────────────────────────
CREATE INDEX IF NOT EXISTS "employees_full_name_trgm_idx"
  ON "employees" USING GIN ("full_name" gin_trgm_ops);

CREATE INDEX IF NOT EXISTS "employees_department_is_active_idx"
  ON "employees" ("department", "is_active");

-- ── training_courses ───────────────────────────────────────────────────────
CREATE INDEX IF NOT EXISTS "training_courses_title_trgm_idx"
  ON "training_courses" USING GIN ("title" gin_trgm_ops);

CREATE INDEX IF NOT EXISTS "training_courses_category_is_active_idx"
  ON "training_courses" ("category", "is_active");

-- ── training_records ───────────────────────────────────────────────────────
-- Composite index for per-employee history lookups ordered by date
CREATE INDEX IF NOT EXISTS "training_records_employee_completed_idx"
  ON "training_records" ("employee_id", "completed_at" DESC);

-- ── chemical_documents ─────────────────────────────────────────────────────
-- Index for the most common query: current active docs per chemical
CREATE INDEX IF NOT EXISTS "chemical_documents_chemical_current_idx"
  ON "chemical_documents" ("chemical_id", "is_current", "status");
