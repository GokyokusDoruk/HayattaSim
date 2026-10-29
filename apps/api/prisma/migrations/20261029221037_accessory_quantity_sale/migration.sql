-- AlterEnum
ALTER TYPE "CoinReason" ADD VALUE 'accessory_sale';

-- AlterTable
ALTER TABLE "character_accessories" ADD COLUMN     "quantity" INTEGER NOT NULL DEFAULT 1;

-- Görünüm sabitlenir (Doruk, 2026-10-30): şimdiye kadar oluşturulmuş (deneme) karakterlere rastgele
-- cinsiyet ve ten rengi verilir.
UPDATE "characters"
SET "gender" = (ARRAY['male', 'female'])[1 + floor(random() * 2)::int],
    "skin_tone" = 'tone' || (1 + floor(random() * 6)::int)::text;
