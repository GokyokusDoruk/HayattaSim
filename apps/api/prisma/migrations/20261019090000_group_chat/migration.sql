-- AlterTable
ALTER TABLE "conversations" ADD COLUMN     "name" TEXT,
ADD COLUMN     "owner_id" UUID;

-- AddForeignKey
ALTER TABLE "conversations" ADD CONSTRAINT "conversations_owner_id_fkey" FOREIGN KEY ("owner_id") REFERENCES "accounts"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Kurallar: grubun adı var (3–30 karakter, başında ve sonunda boşluk yok), bire bir sohbetin yok.
ALTER TABLE "conversations"
  ADD CONSTRAINT "conversations_name_check" CHECK (
    ("kind" = 'GROUP') = ("name" IS NOT NULL)
    AND ("name" IS NULL OR (char_length("name") BETWEEN 3 AND 30 AND "name" = btrim("name")))
  );
