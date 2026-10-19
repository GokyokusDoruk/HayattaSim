-- CreateEnum
CREATE TYPE "FriendshipStatus" AS ENUM ('PENDING', 'ACCEPTED');

-- AlterTable
ALTER TABLE "accounts" ADD COLUMN     "friend_slots" INTEGER NOT NULL DEFAULT 4;

-- CreateTable
CREATE TABLE "friendships" (
    "id" UUID NOT NULL,
    "requester_id" UUID NOT NULL,
    "addressee_id" UUID NOT NULL,
    "pair_key" TEXT NOT NULL,
    "status" "FriendshipStatus" NOT NULL DEFAULT 'PENDING',
    "created_at" TIMESTAMPTZ(3) NOT NULL,
    "accepted_at" TIMESTAMPTZ(3),

    CONSTRAINT "friendships_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "blocks" (
    "blocker_id" UUID NOT NULL,
    "blocked_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "blocks_pkey" PRIMARY KEY ("blocker_id","blocked_id")
);

-- CreateIndex
CREATE UNIQUE INDEX "friendships_pair_key_key" ON "friendships"("pair_key");

-- CreateIndex
CREATE INDEX "friendships_requester_id_status_idx" ON "friendships"("requester_id", "status");

-- CreateIndex
CREATE INDEX "friendships_addressee_id_status_idx" ON "friendships"("addressee_id", "status");

-- CreateIndex
CREATE INDEX "blocks_blocked_id_idx" ON "blocks"("blocked_id");

-- AddForeignKey
ALTER TABLE "friendships" ADD CONSTRAINT "friendships_requester_id_fkey" FOREIGN KEY ("requester_id") REFERENCES "accounts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "friendships" ADD CONSTRAINT "friendships_addressee_id_fkey" FOREIGN KEY ("addressee_id") REFERENCES "accounts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "blocks" ADD CONSTRAINT "blocks_blocker_id_fkey" FOREIGN KEY ("blocker_id") REFERENCES "accounts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "blocks" ADD CONSTRAINT "blocks_blocked_id_fkey" FOREIGN KEY ("blocked_id") REFERENCES "accounts"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Kurallar: kendine istek ve kendini engelleme yok; ikili anahtar iki kimlikten oluşur;
-- kabul anı yalnızca arkadaşlıkta yazılır; arkadaş yeri 4–6.
ALTER TABLE "accounts"
  ADD CONSTRAINT "accounts_friend_slots_check" CHECK ("friend_slots" BETWEEN 4 AND 6);
ALTER TABLE "friendships"
  ADD CONSTRAINT "friendships_not_self_check" CHECK ("requester_id" <> "addressee_id"),
  ADD CONSTRAINT "friendships_pair_key_check" CHECK (
    "pair_key" = LEAST("requester_id", "addressee_id")::text || ':' || GREATEST("requester_id", "addressee_id")::text
  ),
  ADD CONSTRAINT "friendships_accepted_check" CHECK (("status" = 'ACCEPTED') = ("accepted_at" IS NOT NULL));
ALTER TABLE "blocks"
  ADD CONSTRAINT "blocks_not_self_check" CHECK ("blocker_id" <> "blocked_id");
