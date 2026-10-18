-- CreateEnum
CREATE TYPE "Difficulty" AS ENUM ('easy', 'medium', 'hard');

-- CreateEnum
CREATE TYPE "LifeStage" AS ENUM ('childhood', 'adulthood', 'oldAge');

-- CreateEnum
CREATE TYPE "TaskCategory" AS ENUM ('physical', 'mental', 'financial', 'religion', 'team', 'ideology');

-- CreateEnum
CREATE TYPE "IdentityCategory" AS ENUM ('religion', 'team', 'ideology');

-- CreateEnum
CREATE TYPE "TaskPattern" AS ENUM ('A', 'B', 'C');

-- CreateEnum
CREATE TYPE "EventSize" AS ENUM ('small', 'medium', 'large');

-- CreateEnum
CREATE TYPE "TaskKind" AS ENUM ('normal', 'group');

-- CreateTable
CREATE TABLE "task_templates" (
    "id" TEXT NOT NULL,
    "kind" "TaskKind" NOT NULL,
    "pattern" "TaskPattern" NOT NULL,
    "categories" "TaskCategory"[],
    "difficulty" "Difficulty" NOT NULL,
    "stages" "LifeStage"[],
    "happiness" BOOLEAN NOT NULL,
    "title" JSONB NOT NULL,
    "retired_at" TIMESTAMPTZ(3),
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "task_templates_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "daily_events" (
    "id" TEXT NOT NULL,
    "size" "EventSize" NOT NULL,
    "name" JSONB NOT NULL,
    "effects" JSONB NOT NULL,
    "specials" JSONB NOT NULL,
    "retired_at" TIMESTAMPTZ(3),
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "daily_events_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "personal_events" (
    "id" TEXT NOT NULL,
    "stages" "LifeStage"[],
    "professions" "Profession"[],
    "situation" JSONB NOT NULL,
    "options" JSONB NOT NULL,
    "retired_at" TIMESTAMPTZ(3),
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "personal_events_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "identity_groups" (
    "id" TEXT NOT NULL,
    "category" "IdentityCategory" NOT NULL,
    "name" JSONB NOT NULL,
    "retired_at" TIMESTAMPTZ(3),
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "identity_groups_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "task_templates_kind_difficulty_idx" ON "task_templates"("kind", "difficulty");

-- CreateIndex
CREATE INDEX "identity_groups_category_idx" ON "identity_groups"("category");
