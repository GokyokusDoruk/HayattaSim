import { ConflictException, Inject, Injectable, NotFoundException } from "@nestjs/common";
import { lifeStatus } from "@hayattasim/game-engine";
import {
  gameDayAt,
  gameWeekAt,
  LOGIN_REWARD_COINS,
  questDefinition,
  questTitle,
  seasonAt,
} from "@hayattasim/shared";
import { CharactersService } from "../characters/characters.service.js";
import { Clock } from "../clock/clock.js";
import { changeCoins } from "../coins/coin-wallet.js";
import type { Prisma, Quest } from "../generated/prisma/client.js";
import { Database } from "../infra/infra.module.js";
import { currentQuests, periodKeys, recordQuestEvent } from "./quest-progress.js";

export interface PublicQuest {
  id: string;
  title: { tr: string; en: string };
  progress: number;
  target: number;
  coins: number;
  completed: boolean;
  /** Coini "Topla" ile alındı mı. */
  collected: boolean;
}

/** `GET /quests`: şu anki görevler, giriş ödülü ve coin bakiyesi. */
export interface QuestsOverview {
  date: string;
  /** Bugünkü giriş ödülü; `new` bu istekle verildiyse true (ekranda bir kez gösterilir). */
  loginReward: { coins: number; new: boolean };
  daily: PublicQuest[];
  weekly: PublicQuest[];
  seasonal: PublicQuest[];
  /** Haftalık görevlerin yenileneceği an (pazartesi 00:00 İstanbul ya da sezon sonu, hangisi önce). */
  weekEndsAt: string;
  /** Sezonun (sezonluk görevlerin) bittiği an. */
  seasonEndsAt: string;
  coins: number;
}

/** `POST /quests/:id/collect`: toplanan görev ve yeni coin bakiyesi. */
export interface QuestCollected {
  quest: PublicQuest;
  coins: number;
}

export type QuestErrorCode = "QUEST_NOT_COMPLETED" | "ALREADY_COLLECTED";

function conflict(code: QuestErrorCode) {
  return new ConflictException({ statusCode: 409, code, message: code });
}

const dateColumn = (date: string) => new Date(`${date}T00:00:00Z`);

/**
 * Görevler (game-rules §11): her gün 3 günlük görev, her pazartesi 3 haftalık görev, sezonda 8
 * sezonluk görev; her gün ilk girişte 5 coin (Doruk, T26).
 * İlerleme oyun olaylarıyla `recordQuestEvent` içinde sayılır; tamamlanan görevin coini "Topla" ile
 * alınır (Doruk, T27). Dönemi geçmiş, toplanmamış görevin coini sonraki açılışta kendiliğinden eklenir.
 */
@Injectable()
export class QuestsService {
  constructor(
    @Inject(Database) private readonly db: Database,
    @Inject(Clock) private readonly clock: Clock,
    @Inject(CharactersService) private readonly characters: CharactersService,
  ) {}

  async overview(accountId: string): Promise<QuestsOverview> {
    const { character } = await this.characters.own(accountId);
    const now = this.clock.now();
    const { date } = gameDayAt(now);
    return this.db.$transaction(async (tx) => {
      const login = await tx.dailyLogin.createMany({
        data: [{ accountId, day: dateColumn(date), createdAt: now }],
        skipDuplicates: true,
      });
      if (login.count === 1) {
        await changeCoins(tx, accountId, LOGIN_REWARD_COINS, {
          reason: "login_reward",
          idempotencyKey: `login:${accountId}:${date}`,
          at: now,
        });
      }
      const keys = periodKeys(now);
      const leftoverWhere = {
        character: { accountId },
        completedAt: { not: null },
        collectedAt: null,
        NOT: {
          characterId: character.id,
          OR: [
            { period: "daily" as const, periodKey: keys.daily },
            { period: "weekly" as const, periodKey: keys.weekly },
            { period: "seasonal" as const, periodKey: keys.seasonal },
          ],
        },
      };
      const leftover = await tx.quest.findMany({ where: leftoverWhere, select: { id: true } });
      if (leftover.length > 0) {
        // Aynı anda iki açılış aynı görevi iki kez toplamasın.
        await tx.$executeRaw`SELECT 1 FROM quests WHERE id = ANY(${leftover.map((q) => q.id)}::uuid[]) ORDER BY id FOR UPDATE`;
        const still = await tx.quest.findMany({ where: leftoverWhere, select: { id: true } });
        for (const { id } of still) await collectQuest(tx, accountId, id, now);
      }
      // Zamanla değişen durumlar (yaşam dönemi, arkadaş sayısı) her bakışta işlenir.
      const stage = lifeStatus(character.birthDate.toISOString().slice(0, 10), now).stage;
      await recordQuestEvent(tx, character.id, { kind: "stageReached", stage }, now);
      const friends = await tx.friendship.count({
        where: { status: "ACCEPTED", OR: [{ requesterId: accountId }, { addresseeId: accountId }] },
      });
      await recordQuestEvent(tx, character.id, { kind: "friendsNow", friends }, now);
      const quests = (await currentQuests(tx, character.id, now)).map((q) => ({
        period: q.period,
        view: toPublic(q),
      }));
      const of = (period: string) => quests.filter((q) => q.period === period).map((q) => q.view);
      const account = await tx.account.findUniqueOrThrow({ where: { id: accountId } });
      return {
        date,
        loginReward: { coins: LOGIN_REWARD_COINS, new: login.count === 1 },
        daily: of("daily"),
        weekly: of("weekly"),
        seasonal: of("seasonal"),
        // Sezon bitince yeni karakterle yeni görevler gelir; hafta sezondan önce biter ya da sezonla.
        weekEndsAt: new Date(
          Math.min(gameWeekAt(now).endsAt.getTime(), seasonAt(now).endsAt.getTime()),
        ).toISOString(),
        seasonEndsAt: seasonAt(now).endsAt.toISOString(),
        coins: account.coins,
      };
    });
  }

  async collect(accountId: string, questId: string): Promise<QuestCollected> {
    const { character } = await this.characters.own(accountId);
    const now = this.clock.now();
    return this.db.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT 1 FROM quests WHERE id = ${questId}::uuid FOR UPDATE`;
      const quest = await tx.quest.findFirst({ where: { id: questId, characterId: character.id } });
      if (!quest) {
        throw new NotFoundException({
          statusCode: 404,
          code: "QUEST_NOT_FOUND",
          message: "QUEST_NOT_FOUND",
        });
      }
      if (!quest.completedAt) throw conflict("QUEST_NOT_COMPLETED");
      if (quest.collectedAt) throw conflict("ALREADY_COLLECTED");
      const { quest: collected, coins } = await collectQuest(tx, accountId, quest.id, now);
      return { quest: toPublic(collected), coins };
    });
  }
}

/** Tamamlanmış, toplanmamış (ve kilitli) görevin coinini ekler; `quest:{id}` anahtarıyla bir kez. */
async function collectQuest(
  tx: Prisma.TransactionClient,
  accountId: string,
  questId: string,
  now: Date,
): Promise<{ quest: Quest; coins: number }> {
  const quest = await tx.quest.update({ where: { id: questId }, data: { collectedAt: now } });
  const coins = await changeCoins(tx, accountId, quest.coins, {
    reason: "quest",
    idempotencyKey: `quest:${quest.id}`,
    at: now,
  });
  return { quest, coins };
}

function toPublic(quest: Quest): PublicQuest {
  const def = questDefinition(quest.templateId);
  const title = def ? questTitle({ ...def, target: quest.target }) : { tr: "", en: "" };
  return {
    id: quest.id,
    title,
    progress: quest.progress,
    target: quest.target,
    coins: quest.coins,
    completed: quest.completedAt !== null,
    collected: quest.collectedAt !== null,
  };
}
