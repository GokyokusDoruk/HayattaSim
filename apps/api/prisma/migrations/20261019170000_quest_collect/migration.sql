-- Görev coini "Topla" ile alınır (Doruk, T27): "görüldü" yerine "toplandı" zamanı tutulur.
ALTER TABLE "quests" DROP CONSTRAINT "quests_completed_check";
ALTER TABLE "quests" DROP COLUMN "seen_at",
ADD COLUMN     "collected_at" TIMESTAMPTZ(3);

-- Hedefe ulaşan görev tamamlanmıştır; yalnızca tamamlanan görevin coini toplanabilir.
ALTER TABLE "quests" ADD CONSTRAINT "quests_completed_check" CHECK (
  ("completed_at" IS NOT NULL) = ("progress" = "target")
  AND ("collected_at" IS NULL OR "completed_at" IS NOT NULL)
);
