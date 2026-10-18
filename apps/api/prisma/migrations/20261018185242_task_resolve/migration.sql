-- AlterEnum
ALTER TYPE "PointKind" ADD VALUE 'happiness';

-- AlterEnum
ALTER TYPE "PointReason" ADD VALUE 'task_loss';

-- AlterTable
ALTER TABLE "task_runs" ADD COLUMN     "outcome" JSONB,
ADD COLUMN     "roll" INTEGER;

-- Zar 0–9999; biten taskta zar ve sonuç birlikte bulunur.
ALTER TABLE "task_runs" ADD CONSTRAINT "task_runs_roll_check" CHECK ("roll" BETWEEN 0 AND 9999);
ALTER TABLE "task_runs" ADD CONSTRAINT "task_runs_resolved_check" CHECK (("status" = 'RUNNING') = ("roll" IS NULL AND "outcome" IS NULL AND "resolved_at" IS NULL));
