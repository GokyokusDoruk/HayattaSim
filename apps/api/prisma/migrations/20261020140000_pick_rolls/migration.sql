-- CreateTable
CREATE TABLE "pick_rolls" (
    "character_id" UUID NOT NULL,
    "rarity" TEXT,
    "created_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "pick_rolls_pkey" PRIMARY KEY ("character_id"),
    CONSTRAINT "pick_rolls_rarity_check" CHECK ("rarity" IS NULL OR "rarity" IN ('rare', 'legendary'))
);

-- AddForeignKey
ALTER TABLE "pick_rolls" ADD CONSTRAINT "pick_rolls_character_id_fkey" FOREIGN KEY ("character_id") REFERENCES "characters"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Eski teklifler zardan bağımsız kaydedilmişti; yeni kurala göre baştan seçilsin.
DELETE FROM "task_offers";
