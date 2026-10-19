-- CreateEnum
CREATE TYPE "CoinReason" AS ENUM ('quest', 'task_slot', 'friend_slot', 'speed_up');

-- AlterTable
ALTER TABLE "accounts" ADD COLUMN     "coins" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "task_slots" INTEGER NOT NULL DEFAULT 3;

-- CreateTable
CREATE TABLE "coin_ledger" (
    "id" UUID NOT NULL,
    "account_id" UUID NOT NULL,
    "delta" INTEGER NOT NULL,
    "reason" "CoinReason" NOT NULL,
    "balance_after" INTEGER NOT NULL,
    "idempotency_key" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "coin_ledger_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "coin_ledger_idempotency_key_key" ON "coin_ledger"("idempotency_key");

-- CreateIndex
CREATE INDEX "coin_ledger_account_id_created_at_idx" ON "coin_ledger"("account_id", "created_at");

-- AddForeignKey
ALTER TABLE "coin_ledger" ADD CONSTRAINT "coin_ledger_account_id_fkey" FOREIGN KEY ("account_id") REFERENCES "accounts"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Coin eksiye inmez; task slotu 3–5 (coinle 4. ve 5.).
ALTER TABLE "accounts" ADD CONSTRAINT "accounts_coins_check" CHECK ("coins" >= 0);
ALTER TABLE "accounts" ADD CONSTRAINT "accounts_task_slots_check" CHECK ("task_slots" BETWEEN 3 AND 5);
-- Defterde sıfır değişim ve eksi bakiye olmaz.
ALTER TABLE "coin_ledger" ADD CONSTRAINT "coin_ledger_delta_check" CHECK ("delta" <> 0 AND "balance_after" >= 0);
