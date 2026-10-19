-- T20: seçimin değişimi "Topla" ile uygulanır; günün ilk gösterimi kaydedilir.
ALTER TABLE "personal_event_days"
  ADD COLUMN "change" JSONB,
  ADD COLUMN "collected_at" TIMESTAMPTZ(3),
  ADD COLUMN "seen_at" TIMESTAMPTZ(3);

-- Eski kuralla seçilmiş günlerin puanı zaten uygulandı: toplanmış sayılır.
UPDATE "personal_event_days"
SET "change" = "outcome", "collected_at" = "chosen_at", "seen_at" = "created_at"
WHERE "choice" IS NOT NULL;

ALTER TABLE "personal_event_days"
  DROP CONSTRAINT "personal_event_days_chosen_check",
  ADD CONSTRAINT "personal_event_days_chosen_check" CHECK (
    ("choice" IS NULL) = ("chosen_at" IS NULL)
    AND ("choice" IS NULL) = ("change" IS NULL)
    AND ("roll" IS NULL) = ("succeeded" IS NULL)
    AND ("choice" IS NOT NULL OR "roll" IS NULL)
  ),
  ADD CONSTRAINT "personal_event_days_collected_check" CHECK (
    ("collected_at" IS NULL) = ("outcome" IS NULL)
    AND ("collected_at" IS NULL OR "choice" IS NOT NULL)
  );
