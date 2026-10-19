import { Inject, Injectable } from "@nestjs/common";
import { gameDayAt, LOGIN_REWARD_COINS, questDefinition, questTitle } from "@hayattasim/shared";
import { CharactersService } from "../characters/characters.service.js";
import { Clock } from "../clock/clock.js";
import { changeCoins } from "../coins/coin-wallet.js";
import type { Quest } from "../generated/prisma/client.js";
import { Database } from "../infra/infra.module.js";
import { dailyQuests } from "./quest-progress.js";

export interface PublicQuest {
  id: string;
  title: { tr: string; en: string };
  progress: number;
  target: number;
  coins: number;
  completed: boolean;
}

/** `GET /quests`: bugünün görevleri, giriş ödülü ve coin bakiyesi. */
export interface QuestsOverview {
  date: string;
  /** Bugünkü giriş ödülü; `new` bu istekle verildiyse true (ekranda bir kez gösterilir). */
  loginReward: { coins: number; new: boolean };
  daily: PublicQuest[];
  /** Son bakıştan beri tamamlanan görevler (ekranda bir kez gösterilir). */
  newlyCompleted: PublicQuest[];
  coins: number;
}

const dateColumn = (date: string) => new Date(`${date}T00:00:00Z`);

/**
 * Görevler (game-rules §11): her gün 3 günlük görev, her gün ilk girişte 5 coin (Doruk, T26).
 * İlerleme oyun olaylarıyla `recordQuestEvent` içinde sayılır; tamamlanan görevin coini hemen eklenir.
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
      const daily = await dailyQuests(tx, character.id, now);
      const unseen = await tx.quest.findMany({
        where: { characterId: character.id, completedAt: { not: null }, seenAt: null },
        orderBy: { completedAt: "asc" },
      });
      if (unseen.length > 0) {
        await tx.quest.updateMany({
          where: { id: { in: unseen.map((q) => q.id) } },
          data: { seenAt: now },
        });
      }
      const account = await tx.account.findUniqueOrThrow({ where: { id: accountId } });
      return {
        date,
        loginReward: { coins: LOGIN_REWARD_COINS, new: login.count === 1 },
        daily: daily.map(toPublic),
        newlyCompleted: unseen.map(toPublic),
        coins: account.coins,
      };
    });
  }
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
  };
}
