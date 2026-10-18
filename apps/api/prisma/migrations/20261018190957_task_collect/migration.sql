-- AlterTable
ALTER TABLE "task_runs" ADD COLUMN     "collected_at" TIMESTAMPTZ(3);

-- Önceki sürümde puanı bitişte uygulanmış tasklar toplanmış sayılır.
UPDATE "task_runs" SET "collected_at" = "resolved_at" WHERE "outcome" IS NOT NULL;

-- Bitince zar yazılır; toplanınca toplanma anı ve uygulanan değişim birlikte yazılır.
ALTER TABLE "task_runs" DROP CONSTRAINT "task_runs_resolved_check";
ALTER TABLE "task_runs" ADD CONSTRAINT "task_runs_resolved_check" CHECK (("status" = 'RUNNING') = ("roll" IS NULL AND "resolved_at" IS NULL));
ALTER TABLE "task_runs" ADD CONSTRAINT "task_runs_collected_check" CHECK (("collected_at" IS NULL) = ("outcome" IS NULL) AND ("collected_at" IS NULL OR "status" <> 'RUNNING'));
