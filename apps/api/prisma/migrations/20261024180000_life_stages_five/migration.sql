-- 5 yaşam dönemi: Gençlik ve Orta yaş eklenir. Katalog satırlarındaki dönem listeleri bir sonraki
-- `pnpm db:seed` ile yeniden yazılır.
ALTER TYPE "LifeStage" ADD VALUE 'youth' BEFORE 'adulthood';
ALTER TYPE "LifeStage" ADD VALUE 'middleAge' BEFORE 'oldAge';

-- Task kartında ve çalışan taskta gösterilen "Kazanılan yetenekler" metni.
ALTER TABLE "task_templates" ADD COLUMN "skills" JSONB;
ALTER TABLE "task_runs" ADD COLUMN "skills" JSONB;
