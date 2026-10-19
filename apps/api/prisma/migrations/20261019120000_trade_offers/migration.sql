-- CreateEnum
CREATE TYPE "TradeStatus" AS ENUM ('PENDING', 'ACCEPTED', 'DECLINED', 'CANCELLED');

-- AlterEnum
ALTER TYPE "PointReason" ADD VALUE 'trade';

-- CreateTable
CREATE TABLE "trade_offers" (
    "id" UUID NOT NULL,
    "proposer_id" UUID NOT NULL,
    "receiver_id" UUID NOT NULL,
    "day" DATE NOT NULL,
    "give_kind" "PointKind" NOT NULL,
    "give_amount" INTEGER NOT NULL,
    "want_kind" "PointKind" NOT NULL,
    "want_amount" INTEGER NOT NULL,
    "status" "TradeStatus" NOT NULL DEFAULT 'PENDING',
    "created_at" TIMESTAMPTZ(3) NOT NULL,
    "decided_at" TIMESTAMPTZ(3),

    CONSTRAINT "trade_offers_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "trade_offers_proposer_id_day_idx" ON "trade_offers"("proposer_id", "day");

-- CreateIndex
CREATE INDEX "trade_offers_receiver_id_day_idx" ON "trade_offers"("receiver_id", "day");

-- AddForeignKey
ALTER TABLE "trade_offers" ADD CONSTRAINT "trade_offers_proposer_id_fkey" FOREIGN KEY ("proposer_id") REFERENCES "characters"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "trade_offers" ADD CONSTRAINT "trade_offers_receiver_id_fkey" FOREIGN KEY ("receiver_id") REFERENCES "characters"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Takas kuralları (game-rules §10, OD-16): farklı türden puan, Mutluluk Sayısı takas edilmez,
-- karşıya en az 1 puan ulaşsın diye en az 2 puan (vergi yukarı yuvarlanır), kendine teklif yok.
ALTER TABLE "trade_offers" ADD CONSTRAINT "trade_offers_kinds_check"
  CHECK ("give_kind" <> "want_kind" AND "give_kind" <> 'happiness' AND "want_kind" <> 'happiness');
ALTER TABLE "trade_offers" ADD CONSTRAINT "trade_offers_amounts_check"
  CHECK ("give_amount" >= 2 AND "want_amount" >= 2);
ALTER TABLE "trade_offers" ADD CONSTRAINT "trade_offers_parties_check"
  CHECK ("proposer_id" <> "receiver_id");
ALTER TABLE "trade_offers" ADD CONSTRAINT "trade_offers_decided_check"
  CHECK (("status" = 'PENDING') = ("decided_at" IS NULL));

-- Oyuncunun bir günde tek bekleyen teklifi olur.
CREATE UNIQUE INDEX "trade_offers_one_pending_per_day"
  ON "trade_offers"("proposer_id", "day") WHERE "status" = 'PENDING';
