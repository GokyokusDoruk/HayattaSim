-- CreateEnum
CREATE TYPE "TaskRunStatus" AS ENUM ('RUNNING', 'SUCCEEDED', 'FAILED');

-- CreateTable
CREATE TABLE "task_offers" (
    "character_id" UUID NOT NULL,
    "category" "TaskCategory" NOT NULL,
    "difficulty" "Difficulty" NOT NULL,
    "template_ids" TEXT[],
    "created_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "task_offers_pkey" PRIMARY KEY ("character_id","category","difficulty")
);

-- CreateTable
CREATE TABLE "task_runs" (
    "id" UUID NOT NULL,
    "character_id" UUID NOT NULL,
    "template_id" TEXT NOT NULL,
    "categories" "TaskCategory"[],
    "difficulty" "Difficulty" NOT NULL,
    "title" JSONB NOT NULL,
    "success_pct" INTEGER NOT NULL,
    "rewards" JSONB NOT NULL,
    "losses" JSONB NOT NULL,
    "status" "TaskRunStatus" NOT NULL DEFAULT 'RUNNING',
    "started_at" TIMESTAMPTZ(3) NOT NULL,
    "ends_at" TIMESTAMPTZ(3) NOT NULL,
    "resolved_at" TIMESTAMPTZ(3),

    CONSTRAINT "task_runs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "task_runs_character_id_status_idx" ON "task_runs"("character_id", "status");

-- CreateIndex
CREATE INDEX "task_runs_status_ends_at_idx" ON "task_runs"("status", "ends_at");

-- AddForeignKey
ALTER TABLE "task_offers" ADD CONSTRAINT "task_offers_character_id_fkey" FOREIGN KEY ("character_id") REFERENCES "characters"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "task_runs" ADD CONSTRAINT "task_runs_character_id_fkey" FOREIGN KEY ("character_id") REFERENCES "characters"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "task_runs" ADD CONSTRAINT "task_runs_template_id_fkey" FOREIGN KEY ("template_id") REFERENCES "task_templates"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Kartta görülen değerler geçerli olmalı.
ALTER TABLE "task_runs" ADD CONSTRAINT "task_runs_success_pct_check" CHECK ("success_pct" BETWEEN 0 AND 100);
ALTER TABLE "task_runs" ADD CONSTRAINT "task_runs_ends_after_start_check" CHECK ("ends_at" > "started_at");
