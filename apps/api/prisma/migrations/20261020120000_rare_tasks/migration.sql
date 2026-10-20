-- AlterEnum
ALTER TYPE "TaskKind" ADD VALUE 'rare';
ALTER TYPE "TaskKind" ADD VALUE 'legendary';

-- CreateEnum
CREATE TYPE "TaskRarity" AS ENUM ('common', 'rare', 'legendary');

-- AlterTable
ALTER TABLE "task_templates" ADD COLUMN     "hours" INTEGER;

-- AlterTable
ALTER TABLE "task_runs" ADD COLUMN     "rarity" "TaskRarity" NOT NULL DEFAULT 'common';
