-- AlterTable
ALTER TABLE "training_courses" ADD COLUMN     "target_departments" TEXT[] DEFAULT ARRAY[]::TEXT[];
