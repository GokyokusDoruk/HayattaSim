-- Kayıtlı kombinler (Doruk, 2026-12-15): karakter başına 3 kombin, her biri { slot: aksesuar kimliği }.
ALTER TABLE "characters" ADD COLUMN "outfits" JSONB NOT NULL DEFAULT '[]';
