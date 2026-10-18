-- CreateEnum
CREATE TYPE "PointKind" AS ENUM ('physical', 'mental', 'financial', 'religion', 'team', 'ideology');

-- CreateEnum
CREATE TYPE "PointReason" AS ENUM ('starting', 'skill_unlock', 'skill_upgrade', 'identity_investment', 'task_reward');

-- AlterTable
ALTER TABLE "characters" ADD COLUMN     "starting_points_at" TIMESTAMPTZ(3);

-- CreateTable
CREATE TABLE "point_wallets" (
    "character_id" UUID NOT NULL,
    "kind" "PointKind" NOT NULL,
    "balance" INTEGER NOT NULL DEFAULT 0,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "point_wallets_pkey" PRIMARY KEY ("character_id","kind")
);

-- CreateTable
CREATE TABLE "point_ledger" (
    "id" UUID NOT NULL,
    "character_id" UUID NOT NULL,
    "kind" "PointKind" NOT NULL,
    "delta" INTEGER NOT NULL,
    "reason" "PointReason" NOT NULL,
    "idempotency_key" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "point_ledger_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "skill_unlocks" (
    "character_id" UUID NOT NULL,
    "branch" TEXT NOT NULL,
    "level" INTEGER NOT NULL,
    "unlocked_at" TIMESTAMPTZ(3) NOT NULL,
    "upgraded_at" TIMESTAMPTZ(3),

    CONSTRAINT "skill_unlocks_pkey" PRIMARY KEY ("character_id","branch","level")
);

-- CreateTable
CREATE TABLE "identity_investments" (
    "character_id" UUID NOT NULL,
    "group_id" TEXT NOT NULL,
    "amount" INTEGER NOT NULL,
    "reached_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "identity_investments_pkey" PRIMARY KEY ("character_id","group_id")
);

-- CreateIndex
CREATE UNIQUE INDEX "point_ledger_idempotency_key_key" ON "point_ledger"("idempotency_key");

-- CreateIndex
CREATE INDEX "point_ledger_character_id_created_at_idx" ON "point_ledger"("character_id", "created_at");

-- CreateIndex
CREATE INDEX "identity_investments_group_id_idx" ON "identity_investments"("group_id");

-- AddForeignKey
ALTER TABLE "point_wallets" ADD CONSTRAINT "point_wallets_character_id_fkey" FOREIGN KEY ("character_id") REFERENCES "characters"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "point_ledger" ADD CONSTRAINT "point_ledger_character_id_fkey" FOREIGN KEY ("character_id") REFERENCES "characters"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "skill_unlocks" ADD CONSTRAINT "skill_unlocks_character_id_fkey" FOREIGN KEY ("character_id") REFERENCES "characters"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "identity_investments" ADD CONSTRAINT "identity_investments_character_id_fkey" FOREIGN KEY ("character_id") REFERENCES "characters"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "identity_investments" ADD CONSTRAINT "identity_investments_group_id_fkey" FOREIGN KEY ("group_id") REFERENCES "identity_groups"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Bakiye eksiye düşemez; yatırım ve seviye her zaman pozitiftir.
ALTER TABLE "point_wallets" ADD CONSTRAINT "point_wallets_balance_check" CHECK ("balance" >= 0);
ALTER TABLE "identity_investments" ADD CONSTRAINT "identity_investments_amount_check" CHECK ("amount" > 0);
ALTER TABLE "skill_unlocks" ADD CONSTRAINT "skill_unlocks_level_check" CHECK ("level" BETWEEN 1 AND 4);
