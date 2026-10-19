-- Seçim tutarlılığı: seçilen seçenek 0 ya da 1; seçilince an ve uygulanan değişim birlikte yazılır.
ALTER TABLE "personal_event_days"
  ADD CONSTRAINT "personal_event_days_choice_check" CHECK ("choice" IN (0, 1)),
  ADD CONSTRAINT "personal_event_days_roll_check" CHECK ("roll" BETWEEN 0 AND 9999),
  ADD CONSTRAINT "personal_event_days_chosen_check" CHECK (
    ("choice" IS NULL) = ("chosen_at" IS NULL)
    AND ("choice" IS NULL) = ("outcome" IS NULL)
    AND ("roll" IS NULL) = ("succeeded" IS NULL)
    AND ("choice" IS NOT NULL OR "roll" IS NULL)
  );
