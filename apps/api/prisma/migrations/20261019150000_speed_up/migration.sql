-- AlterTable
ALTER TABLE "task_runs" ADD COLUMN     "sped_up_at" TIMESTAMPTZ(3);

-- Coinle hemen bitirilen task zarsız başarılı sayılır (T26): bitmiş task ya zar atılarak ya da
-- hızlandırılarak sonuçlanır; hızlandırılan task başarılıdır ve zarı yoktur.
ALTER TABLE "task_runs" DROP CONSTRAINT "task_runs_resolved_check";
ALTER TABLE "task_runs" ADD CONSTRAINT "task_runs_resolved_check" CHECK (
  ("status" = 'RUNNING') = ("resolved_at" IS NULL)
  AND ("status" <> 'RUNNING' OR ("roll" IS NULL AND "sped_up_at" IS NULL))
  AND ("status" = 'RUNNING' OR ("roll" IS NULL) = ("sped_up_at" IS NOT NULL))
  AND ("sped_up_at" IS NULL OR ("status" = 'SUCCEEDED' AND "group_task_id" IS NULL))
);
