import { randomInt } from "node:crypto";
import {
  advanceQuest,
  lifeStatus,
  pickQuests,
  type QuestEvent,
  type QuestState,
} from "@hayattasim/game-engine";
import { DAILY_QUEST_COUNT, DAILY_QUESTS, gameDayAt, questDefinition } from "@hayattasim/shared";
import type { PointAmounts } from "@hayattasim/game-engine";
import { changeCoins } from "../coins/coin-wallet.js";
import type { Prisma, Quest, TaskRun } from "../generated/prisma/client.js";

type Tx = Prisma.TransactionClient;

/** Bakiyelere eklenen puanların olayı: Mutluluk dışı kazançlar ve mutluluk ayrı toplanır. */
export function pointsEvent(applied: PointAmounts): QuestEvent {
  let points = 0;
  let happiness = 0;
  for (const [kind, amount] of Object.entries(applied)) {
    if (!amount || amount <= 0) continue;
    if (kind === "happiness") happiness += amount;
    else points += amount;
  }
  return { kind: "pointsCollected", points, happiness };
}

/** Toplanan taskın görev olayları. */
export function collectedEvents(run: TaskRun, applied: PointAmounts): QuestEvent[] {
  return [
    {
      kind: "taskCollected",
      categories: run.categories,
      difficulty: run.difficulty,
      group: run.groupTaskId !== null,
      star: ((run.rewards as PointAmounts).happiness ?? 0) > 0,
      succeeded: run.status === "SUCCEEDED",
    },
    pointsEvent(applied),
  ];
}

/** İstanbul saatiyle 0–23 (sabah görevleri için). */
export function gameHour(now: Date): number {
  return Math.floor((now.getTime() - gameDayAt(now).startsAt.getTime()) / 3_600_000);
}

/**
 * Oyuncunun bugünkü günlük görevleri; yoksa dönemine uygun havuzdan seçilip yazılır. Aynı anda
 * gelen iki istekten yalnızca birinin seçimi yazılır (benzersiz indeks), ikisi de onu okur.
 */
export async function dailyQuests(tx: Tx, characterId: string, now: Date): Promise<Quest[]> {
  const periodKey = gameDayAt(now).date;
  const where = { characterId, period: "daily" as const, periodKey };
  const existing = await tx.quest.findMany({ where, orderBy: { slot: "asc" } });
  if (existing.length > 0) return existing;
  const character = await tx.character.findUniqueOrThrow({ where: { id: characterId } });
  const stage = lifeStatus(character.birthDate.toISOString().slice(0, 10), now).stage;
  const picked = pickQuests(DAILY_QUESTS, stage, DAILY_QUEST_COUNT, randomInt);
  await tx.quest.createMany({
    data: picked.map((def, slot) => ({
      ...where,
      slot,
      templateId: def.id,
      target: def.target,
      coins: def.coins,
      createdAt: now,
    })),
    skipDuplicates: true,
  });
  return tx.quest.findMany({ where, orderBy: { slot: "asc" } });
}

/**
 * Oyun olayını oyuncunun bugünkü görevlerine işler; işlem içinde, olayı yazan işlemle birlikte
 * çağrılır. Hedefe ulaşan görevin coini hemen hesaba eklenir (quests-draft.md).
 */
export async function recordQuestEvent(
  tx: Tx,
  characterId: string,
  event: QuestEvent,
  now: Date,
): Promise<void> {
  const quests = await dailyQuests(tx, characterId, now);
  const open = quests.filter((q) => !q.completedAt);
  if (open.length === 0) return;
  // Aynı anda gelen iki olay sayacı birlikte okuyup birini kaybetmesin.
  await tx.$executeRaw`SELECT 1 FROM quests WHERE id = ANY(${open.map((q) => q.id)}::uuid[]) ORDER BY id FOR UPDATE`;
  const locked = await tx.quest.findMany({
    where: { id: { in: open.map((q) => q.id) }, completedAt: null },
  });
  let accountId: string | null = null;
  for (const quest of locked) {
    const def = questDefinition(quest.templateId);
    if (!def) continue;
    const next = advanceQuest(
      { ...def, target: quest.target },
      { progress: quest.progress, state: quest.state as QuestState },
      event,
    );
    if (
      next.progress === quest.progress &&
      JSON.stringify(next.state) === JSON.stringify(quest.state)
    ) {
      continue;
    }
    const completed = next.progress >= quest.target;
    await tx.quest.update({
      where: { id: quest.id },
      data: {
        progress: next.progress,
        state: next.state as Prisma.InputJsonValue,
        ...(completed ? { completedAt: now } : {}),
      },
    });
    if (completed) {
      accountId ??= (
        await tx.character.findUniqueOrThrow({
          where: { id: characterId },
          select: { accountId: true },
        })
      ).accountId;
      await changeCoins(tx, accountId, quest.coins, {
        reason: "quest",
        idempotencyKey: `quest:${quest.id}`,
        at: now,
      });
    }
  }
}

/**
 * Hesap düzeyindeki olay (ör. mesaj): oyuncunun bu sezonki karakterinin görevlerine işlenir.
 * Bu sezon karakteri yoksa bir şey yapılmaz.
 */
export async function recordAccountQuestEvent(
  tx: Tx,
  accountId: string,
  event: QuestEvent,
  now: Date,
): Promise<void> {
  const character = await tx.character.findFirst({
    where: { accountId, season: { startsAt: { lte: now }, endsAt: { gt: now } } },
    select: { id: true },
  });
  if (character) await recordQuestEvent(tx, character.id, event, now);
}
