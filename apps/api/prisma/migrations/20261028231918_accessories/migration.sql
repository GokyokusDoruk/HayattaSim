-- AlterTable
ALTER TABLE "characters" ADD COLUMN     "equipped" JSONB NOT NULL DEFAULT '{}';

-- CreateTable
CREATE TABLE "character_accessories" (
    "character_id" UUID NOT NULL,
    "accessory_id" TEXT NOT NULL,
    "source" TEXT NOT NULL,
    "acquired_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "character_accessories_pkey" PRIMARY KEY ("character_id","accessory_id")
);

-- AddForeignKey
ALTER TABLE "character_accessories" ADD CONSTRAINT "character_accessories_character_id_fkey" FOREIGN KEY ("character_id") REFERENCES "characters"("id") ON DELETE CASCADE ON UPDATE CASCADE;
