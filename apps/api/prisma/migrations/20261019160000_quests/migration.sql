-- CreateEnum
CREATE TYPE "QuestPeriod" AS ENUM ('daily', 'weekly', 'seasonal');

-- AlterEnum
ALTER TYPE "CoinReason" ADD VALUE 'login_reward';

-- CreateTable
CREATE TABLE "daily_logins" (
    "account_id" UUID NOT NULL,
    "day" DATE NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "daily_logins_pkey" PRIMARY KEY ("account_id","day")
);

-- CreateTable
CREATE TABLE "quests" (
    "id" UUID NOT NULL,
    "character_id" UUID NOT NULL,
    "period" "QuestPeriod" NOT NULL,
    "period_key" TEXT NOT NULL,
    "slot" INTEGER NOT NULL,
    "template_id" TEXT NOT NULL,
    "target" INTEGER NOT NULL,
    "coins" INTEGER NOT NULL,
    "progress" INTEGER NOT NULL DEFAULT 0,
    "state" JSONB NOT NULL DEFAULT '{}',
    "completed_at" TIMESTAMPTZ(3),
    "seen_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "quests_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "quests_character_id_period_period_key_slot_key" ON "quests"("character_id", "period", "period_key", "slot");

-- AddForeignKey
ALTER TABLE "daily_logins" ADD CONSTRAINT "daily_logins_account_id_fkey" FOREIGN KEY ("account_id") REFERENCES "accounts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "quests" ADD CONSTRAINT "quests_character_id_fkey" FOREIGN KEY ("character_id") REFERENCES "characters"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Görev kuralları: sayaç 0 ile hedef arasında; hedefe ulaşan görev tamamlanmıştır; yalnızca tamamlanan
-- görev "görüldü" olabilir.
ALTER TABLE "quests" ADD CONSTRAINT "quests_values_check" CHECK (
  "target" > 0 AND "coins" > 0 AND "slot" >= 0 AND "progress" BETWEEN 0 AND "target"
);
ALTER TABLE "quests" ADD CONSTRAINT "quests_completed_check" CHECK (
  ("completed_at" IS NOT NULL) = ("progress" = "target")
  AND ("seen_at" IS NULL OR "completed_at" IS NOT NULL)
);
