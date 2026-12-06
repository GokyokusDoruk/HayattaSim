import { randomInt } from "node:crypto";
import {
  advanceQuest,
  lifeStatus,
  pickQuests,
  type QuestEvent,
  type QuestState,
} from "@hayattasim/game-engine";
import {
  DAILY_QUEST_COUNT,
  DAILY_QUESTS,
  gameDayAt,
  gameWeekAt,
  questDefinition,
  type QuestDefinition,
  SEASONAL_QUEST_COUNT,
  SEASONAL_QUESTS,
  toSeasonKey,
  WEEKLY_QUEST_COUNT,
  WEEKLY_QUESTS,
} from "@hayattasim/shared";
import type { PointAmounts } from "@hayattasim/game-engine";
import type { Prisma, Quest, QuestPeriod, TaskRun } from "../generated/prisma/client.js";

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
export function collectedEvents(run: TaskRun, applied: PointAmounts, now: Date): QuestEvent[] {
  return [
    {
      kind: "taskCollected",
      categories: run.categories,
      difficulty: run.difficulty,
      group: run.groupTaskId !== null,
      star: ((run.rewards as PointAmounts).happiness ?? 0) > 0,
      succeeded: run.status === "SUCCEEDED",
      day: gameDayAt(now).date,
    },
    pointsEvent(applied),
  ];
}

/** İstanbul saatiyle 0–23 (sabah görevleri için). */
export function gameHour(now: Date): number {
  return Math.floor((now.getTime() - gameDayAt(now).startsAt.getTime()) / 3_600_000);
}

/** Şu anki dönem anahtarları: günlükte gün, haftalıkta haftanın pazartesisi, sezonlukta ay. */
export function periodKeys(now: Date): Record<QuestPeriod, string> {
  return {
    daily: gameDayAt(now).date,
    weekly: gameWeekAt(now).date,
    seasonal: toSeasonKey(now),
  };
}

/**
 * Oyuncunun şu anki günlük, haftalık ve sezonluk görevleri; bir dönemin görevi yoksa havuzdan
 * seçilip yazılır. Aynı anda gelen iki istekten yalnızca birinin seçimi yazılır (benzersiz indeks),
 * ikisi de onu okur.
 */
export async function currentQuests(tx: Tx, characterId: string, now: Date): Promise<Quest[]> {
  const keys = periodKeys(now);
  // Sezonluk görevler kaldırıldı (Doruk, 2026-12-07): yalnız günlük ve haftalık görevler okunur.
  const periods = (Object.keys(keys) as QuestPeriod[]).filter((p) => p !== "seasonal");
  const where = {
    characterId,
    OR: periods.map((period) => ({
      period,
      periodKey: keys[period],
    })),
  };
  const existing = await tx.quest.findMany({
    where,
    orderBy: [{ period: "asc" }, { slot: "asc" }],
  });
  const missing = periods.filter((period) => !existing.some((q) => q.period === period));
  if (missing.length === 0) return existing;
  const character = await tx.character.findUniqueOrThrow({ where: { id: characterId } });
  const stage = lifeStatus(character.birthDate.toISOString().slice(0, 10), now).stage;
  const pick: Record<QuestPeriod, () => QuestDefinition[]> = {
    daily: () => pickQuests(DAILY_QUESTS, stage, DAILY_QUEST_COUNT, randomInt),
    weekly: () => pickQuests(WEEKLY_QUESTS, stage, WEEKLY_QUEST_COUNT, randomInt),
    seasonal: () => pickQuests(SEASONAL_QUESTS, stage, SEASONAL_QUEST_COUNT, randomInt),
  };
  await tx.quest.createMany({
    data: missing.flatMap((period) =>
      pick[period]().map((def, slot) => ({
        characterId,
        period,
        periodKey: keys[period],
        slot,
        templateId: def.id,
        target: def.target,
        coins: def.coins,
        createdAt: now,
      })),
    ),
    skipDuplicates: true,
  });
  return tx.quest.findMany({ where, orderBy: [{ period: "asc" }, { slot: "asc" }] });
}

function advance(quest: Quest, event: QuestEvent) {
  const def = questDefinition(quest.templateId);
  if (!def) return null;
  const next = advanceQuest(
    { ...def, target: quest.target },
    { progress: quest.progress, state: quest.state as QuestState },
    event,
  );
  const changed =
    next.progress !== quest.progress || JSON.stringify(next.state) !== JSON.stringify(quest.state);
  return changed ? next : null;
}

/**
 * Oyun olayını oyuncunun şu anki görevlerine işler; işlem içinde, olayı yazan işlemle birlikte
 * çağrılır. Hedefe ulaşan görev tamamlanır; coini oyuncu "Topla" ile alır (Doruk, T27). Günün son
 * günlük görevi bitince "günlük görevlerin hepsi" olayı da işlenir.
 */
export async function recordQuestEvent(
  tx: Tx,
  characterId: string,
  event: QuestEvent,
  now: Date,
): Promise<void> {
  const quests = await currentQuests(tx, characterId, now);
  // Yalnızca bu olaydan etkilenen görevler kilitlenir.
  const touched = quests.filter((q) => !q.completedAt && advance(q, event) !== null);
  if (touched.length === 0) return;
  // Aynı anda gelen iki olay sayacı birlikte okuyup birini kaybetmesin.
  await tx.$executeRaw`SELECT 1 FROM quests WHERE id = ANY(${touched.map((q) => q.id)}::uuid[]) ORDER BY id FOR UPDATE`;
  const locked = await tx.quest.findMany({
    where: { id: { in: touched.map((q) => q.id) }, completedAt: null },
  });
  let dailyCompleted = false;
  for (const quest of locked) {
    const next = advance(quest, event);
    if (!next) continue;
    const completed = next.progress >= quest.target;
    await tx.quest.update({
      where: { id: quest.id },
      data: {
        progress: next.progress,
        state: next.state as Prisma.InputJsonValue,
        ...(completed ? { completedAt: now } : {}),
      },
    });
    if (completed && quest.period === "daily") dailyCompleted = true;
  }
  if (dailyCompleted) {
    const open = await tx.quest.count({
      where: { characterId, period: "daily", periodKey: periodKeys(now).daily, completedAt: null },
    });
    if (open === 0) await recordQuestEvent(tx, characterId, { kind: "dailyQuestsDone" }, now);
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
