-- AlterTable
ALTER TABLE "admin_users" ADD COLUMN "permissions" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];
