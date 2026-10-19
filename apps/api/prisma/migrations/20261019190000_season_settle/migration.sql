-- Sezon kapanışı (görev 7.4): kapanışın bittiği an ve eski karakterin son puanı ve sırası (T32).
-- AlterTable
ALTER TABLE "characters" ADD COLUMN     "final_rank" INTEGER,
ADD COLUMN     "final_score" INTEGER;

-- AlterTable
ALTER TABLE "seasons" ADD COLUMN     "settled_at" TIMESTAMPTZ(3);

