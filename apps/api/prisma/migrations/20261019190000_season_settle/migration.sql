-- Sezon sonu işlemlerinin bittiği an (görev 7.4).
-- AlterTable
ALTER TABLE "seasons" ADD COLUMN     "settled_at" TIMESTAMPTZ(3);

