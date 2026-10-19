-- Resmî Leaderboard Snapshot ve arşiv (görev 7.3, OD-18).
-- CreateEnum
CREATE TYPE "SnapshotKind" AS ENUM ('weekly', 'final');

-- CreateTable
CREATE TABLE "leaderboard_snapshots" (
    "id" UUID NOT NULL,
    "season_id" UUID NOT NULL,
    "kind" "SnapshotKind" NOT NULL,
    "key" TEXT NOT NULL,
    "taken_at" TIMESTAMPTZ(3) NOT NULL,
    "players" INTEGER NOT NULL,
    "groups" JSONB NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "leaderboard_snapshots_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "leaderboard_snapshot_entries" (
    "snapshot_id" UUID NOT NULL,
    "character_id" UUID NOT NULL,
    "account_id" UUID NOT NULL,
    "position" INTEGER NOT NULL,
    "rank" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "avatar_id" TEXT NOT NULL,
    "happiness" INTEGER NOT NULL,
    "attributes" INTEGER NOT NULL,
    "identity" INTEGER NOT NULL,
    "total" INTEGER NOT NULL,

    CONSTRAINT "leaderboard_snapshot_entries_pkey" PRIMARY KEY ("snapshot_id","character_id")
);

-- CreateIndex
CREATE INDEX "leaderboard_snapshots_taken_at_idx" ON "leaderboard_snapshots"("taken_at");

-- CreateIndex
CREATE UNIQUE INDEX "leaderboard_snapshots_kind_key_key" ON "leaderboard_snapshots"("kind", "key");

-- CreateIndex
CREATE INDEX "leaderboard_snapshot_entries_account_id_idx" ON "leaderboard_snapshot_entries"("account_id");

-- CreateIndex
CREATE UNIQUE INDEX "leaderboard_snapshot_entries_snapshot_id_position_key" ON "leaderboard_snapshot_entries"("snapshot_id", "position");

-- AddForeignKey
ALTER TABLE "leaderboard_snapshots" ADD CONSTRAINT "leaderboard_snapshots_season_id_fkey" FOREIGN KEY ("season_id") REFERENCES "seasons"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "leaderboard_snapshot_entries" ADD CONSTRAINT "leaderboard_snapshot_entries_snapshot_id_fkey" FOREIGN KEY ("snapshot_id") REFERENCES "leaderboard_snapshots"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


-- Kayıtlar değiştirilemez: yazıldıktan sonra güncelleme ve silme reddedilir.
CREATE FUNCTION "leaderboard_snapshot_immutable"() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'Leaderboard snapshot kayıtları değiştirilemez (%)', TG_TABLE_NAME;
END;
$$;

CREATE TRIGGER "leaderboard_snapshots_immutable"
BEFORE UPDATE OR DELETE ON "leaderboard_snapshots"
FOR EACH ROW EXECUTE FUNCTION "leaderboard_snapshot_immutable"();

CREATE TRIGGER "leaderboard_snapshot_entries_immutable"
BEFORE UPDATE OR DELETE ON "leaderboard_snapshot_entries"
FOR EACH ROW EXECUTE FUNCTION "leaderboard_snapshot_immutable"();

ALTER TABLE "leaderboard_snapshots" ADD CONSTRAINT "leaderboard_snapshots_players_check" CHECK ("players" >= 0);
ALTER TABLE "leaderboard_snapshot_entries" ADD CONSTRAINT "leaderboard_snapshot_entries_rank_check" CHECK ("rank" >= 1 AND "rank" <= "position");
