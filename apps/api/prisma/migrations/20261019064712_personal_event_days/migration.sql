-- AlterEnum
ALTER TYPE "PointReason" ADD VALUE 'personal_event';

-- CreateTable
CREATE TABLE "personal_event_days" (
    "id" UUID NOT NULL,
    "character_id" UUID NOT NULL,
    "date" DATE NOT NULL,
    "event_id" TEXT NOT NULL,
    "choice" INTEGER,
    "roll" INTEGER,
    "succeeded" BOOLEAN,
    "outcome" JSONB,
    "chosen_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "personal_event_days_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "personal_event_days_character_id_date_key" ON "personal_event_days"("character_id", "date");

-- AddForeignKey
ALTER TABLE "personal_event_days" ADD CONSTRAINT "personal_event_days_character_id_fkey" FOREIGN KEY ("character_id") REFERENCES "characters"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "personal_event_days" ADD CONSTRAINT "personal_event_days_event_id_fkey" FOREIGN KEY ("event_id") REFERENCES "personal_events"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
