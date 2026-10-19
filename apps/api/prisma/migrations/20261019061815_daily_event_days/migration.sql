-- AlterTable
ALTER TABLE "task_runs" ADD COLUMN     "daily_event_id" TEXT;

-- CreateTable
CREATE TABLE "daily_event_days" (
    "date" DATE NOT NULL,
    "event_id" TEXT NOT NULL,
    "season_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "daily_event_days_pkey" PRIMARY KEY ("date")
);

-- CreateIndex
CREATE INDEX "daily_event_days_season_id_idx" ON "daily_event_days"("season_id");

-- AddForeignKey
ALTER TABLE "daily_event_days" ADD CONSTRAINT "daily_event_days_event_id_fkey" FOREIGN KEY ("event_id") REFERENCES "daily_events"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "daily_event_days" ADD CONSTRAINT "daily_event_days_season_id_fkey" FOREIGN KEY ("season_id") REFERENCES "seasons"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "task_runs" ADD CONSTRAINT "task_runs_daily_event_id_fkey" FOREIGN KEY ("daily_event_id") REFERENCES "daily_events"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
