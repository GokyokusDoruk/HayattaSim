-- CreateEnum
CREATE TYPE "GroupTaskStatus" AS ENUM ('LOBBY', 'STARTED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "GroupTaskMemberStatus" AS ENUM ('INVITED', 'JOINED', 'DECLINED', 'LEFT');

-- AlterTable
ALTER TABLE "task_runs" ADD COLUMN     "group_task_id" UUID;

-- CreateTable
CREATE TABLE "group_tasks" (
    "id" UUID NOT NULL,
    "creator_id" UUID NOT NULL,
    "template_id" TEXT NOT NULL,
    "status" "GroupTaskStatus" NOT NULL DEFAULT 'LOBBY',
    "created_at" TIMESTAMPTZ(3) NOT NULL,
    "started_at" TIMESTAMPTZ(3),
    "harmony_pct" INTEGER,
    "success_pct" INTEGER,
    "roll" INTEGER,
    "resolved_at" TIMESTAMPTZ(3),

    CONSTRAINT "group_tasks_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "group_task_members" (
    "group_task_id" UUID NOT NULL,
    "character_id" UUID NOT NULL,
    "status" "GroupTaskMemberStatus" NOT NULL,
    "invited_at" TIMESTAMPTZ(3) NOT NULL,
    "responded_at" TIMESTAMPTZ(3),

    CONSTRAINT "group_task_members_pkey" PRIMARY KEY ("group_task_id","character_id")
);

-- CreateIndex
CREATE INDEX "group_tasks_creator_id_status_idx" ON "group_tasks"("creator_id", "status");

-- CreateIndex
CREATE INDEX "group_task_members_character_id_status_idx" ON "group_task_members"("character_id", "status");

-- CreateIndex
CREATE INDEX "task_runs_group_task_id_idx" ON "task_runs"("group_task_id");

-- AddForeignKey
ALTER TABLE "task_runs" ADD CONSTRAINT "task_runs_group_task_id_fkey" FOREIGN KEY ("group_task_id") REFERENCES "group_tasks"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "group_tasks" ADD CONSTRAINT "group_tasks_creator_id_fkey" FOREIGN KEY ("creator_id") REFERENCES "characters"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "group_tasks" ADD CONSTRAINT "group_tasks_template_id_fkey" FOREIGN KEY ("template_id") REFERENCES "task_templates"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "group_task_members" ADD CONSTRAINT "group_task_members_group_task_id_fkey" FOREIGN KEY ("group_task_id") REFERENCES "group_tasks"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "group_task_members" ADD CONSTRAINT "group_task_members_character_id_fkey" FOREIGN KEY ("character_id") REFERENCES "characters"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Başlamış grup taskında ortak değerler kilitlidir; zar yalnızca başlamış taskta atılır.
ALTER TABLE "group_tasks" ADD CONSTRAINT "group_tasks_started_check"
  CHECK (("status" = 'STARTED') = ("started_at" IS NOT NULL AND "success_pct" IS NOT NULL AND "harmony_pct" IS NOT NULL));
ALTER TABLE "group_tasks" ADD CONSTRAINT "group_tasks_roll_check"
  CHECK (("roll" IS NULL OR ("status" = 'STARTED' AND "roll" BETWEEN 0 AND 9999))
    AND (("roll" IS NULL) = ("resolved_at" IS NULL)));
ALTER TABLE "group_tasks" ADD CONSTRAINT "group_tasks_pct_check"
  CHECK (("success_pct" IS NULL OR "success_pct" BETWEEN 0 AND 100)
    AND ("harmony_pct" IS NULL OR "harmony_pct" BETWEEN 0 AND 100));
ALTER TABLE "group_task_members" ADD CONSTRAINT "group_task_members_responded_check"
  CHECK (("status" = 'INVITED') = ("responded_at" IS NULL));
