-- AlterTable
ALTER TABLE "conversations" ADD COLUMN     "closed_at" TIMESTAMPTZ(3);

-- Yalnızca grup dağılabilir (yönetici ayrılınca, T23).
ALTER TABLE "conversations"
  ADD CONSTRAINT "conversations_closed_check" CHECK ("closed_at" IS NULL OR "kind" = 'GROUP');
