import { randomUUID } from "node:crypto";
import { ConflictException, Inject, Injectable, NotFoundException } from "@nestjs/common";
import {
  affiliation,
  nextSkillLevel,
  type OwnedSkill,
  planStartingPoints,
  PointRuleViolation,
  type StartingSplit,
  skillUnlockCost,
  skillUpgradeCost,
  skillWallet,
} from "@hayattasim/game-engine";
import {
  ATTRIBUTE_CATEGORIES,
  IDENTITY_CATEGORIES,
  type IdentityCategory,
  type SkillBranch,
  type SkillLevel,
  STARTING_ATTRIBUTE_POINTS,
  TASK_CATEGORIES,
  type TaskCategory,
} from "@hayattasim/shared";
import { Clock } from "../clock/clock.js";
import { type Character, type PointReason, Prisma } from "../generated/prisma/client.js";
import { Database } from "../infra/infra.module.js";
import { recordQuestEvent } from "../quests/quest-progress.js";
import { SeasonsService } from "../seasons/seasons.service.js";

type Tx = Prisma.TransactionClient;

/** Oyuncunun puanları, becerileri ve kimlik yatırımları (ekranın ihtiyaç duyduğu her şey). */
export interface PointsOverview {
  /** Henüz dağıtılmamış başlangıç puanı (2000); dağıtıldıysa null. */
  startingPoints: number | null;
  /** Harcanmamış puanlar. */
  wallets: Record<TaskCategory, number>;
  /** Mutluluk cüzdanı (görev ve eventlerden gelir, harcanmaz). */
  happiness: number;
  skills: OwnedSkill[];
  identity: {
    category: IdentityCategory;
    groups: { id: string; name: { tr: string; en: string }; invested: number }[];
    /** En çok puan yatırılan grup; eşitlikte o puana ilk ulaşılan (game-rules §4). */
    affiliation: string | null;
  }[];
}

export type PointsErrorCode =
  | PointRuleViolation["code"]
  | "NO_CHARACTER"
  | "START_PENDING"
  | "START_ALREADY_DONE"
  | "SKILL_ALREADY_UNLOCKED"
  | "INSUFFICIENT_POINTS"
  | "UNKNOWN_GROUP";

function conflict(code: PointsErrorCode) {
  return new ConflictException({ statusCode: 409, code, message: code });
}

/** Aynı satırı aynı anda yazan iki istekten ikincisinin aldığı hata. */
function isUniqueViolation(err: unknown): boolean {
  return err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002";
}

/**
 * Puan cüzdanları, beceri açma/geliştirme, başlangıç 2000 puanı ve gruplara kimlik yatırımı
 * (game-rules §3, §4, §6). Her harcama tek transaction'dadır: cüzdandan düşülür, defterde satır
 * açılır, beceri ya da yatırım yazılır. Bakiye yetmezse hiçbir şey değişmez.
 */
@Injectable()
export class SkillsService {
  constructor(
    @Inject(Database) private readonly db: Database,
    @Inject(Clock) private readonly clock: Clock,
    @Inject(SeasonsService) private readonly seasons: SeasonsService,
  ) {}

  async overview(accountId: string): Promise<PointsOverview> {
    const character = await this.character(accountId);
    const [wallets, skills, investments, groups] = await Promise.all([
      this.db.pointWallet.findMany({ where: { characterId: character.id } }),
      this.db.skillUnlock.findMany({
        where: { characterId: character.id },
        orderBy: [{ branch: "asc" }, { level: "asc" }],
      }),
      this.db.identityInvestment.findMany({ where: { characterId: character.id } }),
      this.db.identityGroup.findMany({ where: { retiredAt: null }, orderBy: { id: "asc" } }),
    ]);
    const balance = Object.fromEntries(TASK_CATEGORIES.map((k) => [k, 0])) as Record<
      TaskCategory,
      number
    >;
    for (const w of wallets) if (w.kind !== "happiness") balance[w.kind] = w.balance;
    return {
      startingPoints: character.startingPointsAt ? null : STARTING_ATTRIBUTE_POINTS,
      wallets: balance,
      happiness: wallets.find((w) => w.kind === "happiness")?.balance ?? 0,
      skills: skills.map((s) => ({
        branch: s.branch as SkillBranch,
        level: s.level as SkillLevel,
        upgraded: s.upgradedAt !== null,
      })),
      identity: IDENTITY_CATEGORIES.map((category) => {
        const own = investments.filter((i) =>
          groups.some((g) => g.id === i.groupId && g.category === category),
        );
        return {
          category,
          groups: groups
            .filter((g) => g.category === category)
            .map((g) => ({
              id: g.id,
              name: g.name as { tr: string; en: string },
              invested: own.find((i) => i.groupId === g.id)?.amount ?? 0,
            })),
          affiliation: affiliation(own),
        };
      }),
    };
  }

  /**
   * Başlangıç 2000 puanını bir kez dağıtır: oyuncu Fiziksel / Zihinsel / Finansal arasında dilediği
   * gibi böler (Doruk). Beceriler sonra bu puanlarla açılır.
   */
  async claimStart(accountId: string, split: StartingSplit): Promise<PointsOverview> {
    const character = await this.character(accountId);
    const plan = rule(() => planStartingPoints(split));
    await this.db.$transaction(async (tx) => {
      const { count } = await tx.character.updateMany({
        where: { id: character.id, startingPointsAt: null },
        data: { startingPointsAt: this.clock.now() },
      });
      if (count === 0) throw conflict("START_ALREADY_DONE");
      for (const kind of ATTRIBUTE_CATEGORIES) {
        if (plan[kind] === 0) continue;
        await credit(
          tx,
          character.id,
          kind,
          plan[kind],
          "starting",
          `starting:${character.id}:${kind}`,
        );
      }
    });
    return this.overview(accountId);
  }

  /** Dalın sıradaki seviyesini açar; dalın kategorisinin puanıyla ödenir. */
  async unlock(accountId: string, branch: SkillBranch): Promise<PointsOverview> {
    const character = await this.startedCharacter(accountId);
    const owned = await this.ownedSkills(character.id);
    const level = rule(() => nextSkillLevel(owned, branch));
    await this.write(async (tx) => {
      await spend(
        tx,
        character.id,
        skillWallet(branch),
        skillUnlockCost(level),
        "skill_unlock",
        `skill-unlock:${character.id}:${branch}:${level}`,
      );
      await tx.skillUnlock.create({
        data: { characterId: character.id, branch, level, unlockedAt: this.clock.now() },
      });
      await recordQuestEvent(
        tx,
        character.id,
        { kind: "skillChanged", branch, level, upgrade: false },
        this.clock.now(),
      );
    }, "SKILL_ALREADY_UNLOCKED");
    return this.overview(accountId);
  }

  /** Açılmış bir beceriyi bir kez geliştirir (Kaslı → Daha Kaslı). */
  async upgrade(accountId: string, branch: SkillBranch, level: SkillLevel) {
    const character = await this.startedCharacter(accountId);
    const owned = await this.ownedSkills(character.id);
    const cost = rule(() => skillUpgradeCost(owned, branch, level));
    await this.write(async (tx) => {
      await spend(
        tx,
        character.id,
        skillWallet(branch),
        cost,
        "skill_upgrade",
        `skill-upgrade:${character.id}:${branch}:${level}`,
      );
      await tx.skillUnlock.update({
        where: { characterId_branch_level: { characterId: character.id, branch, level } },
        data: { upgradedAt: this.clock.now() },
      });
      await recordQuestEvent(
        tx,
        character.id,
        { kind: "skillChanged", branch, level, upgrade: true },
        this.clock.now(),
      );
    }, "SKILL_ALREADY_UPGRADED");
    return this.overview(accountId);
  }

  /** Kimlik puanını bir gruba yatırır; puan cepten çıkar ve geri alınmaz. */
  async invest(accountId: string, groupId: string, amount: number): Promise<PointsOverview> {
    const character = await this.startedCharacter(accountId);
    const group = await this.db.identityGroup.findFirst({
      where: { id: groupId, retiredAt: null },
    });
    if (!group) throw conflict("UNKNOWN_GROUP");
    const now = this.clock.now();
    await this.db.$transaction(async (tx) => {
      await spend(
        tx,
        character.id,
        group.category,
        amount,
        "identity_investment",
        `identity-investment:${character.id}:${randomUUID()}`,
      );
      await tx.identityInvestment.upsert({
        where: { characterId_groupId: { characterId: character.id, groupId } },
        create: { characterId: character.id, groupId, amount, reachedAt: now },
        update: { amount: { increment: amount }, reachedAt: now },
      });
      await recordQuestEvent(tx, character.id, { kind: "identityInvested", amount }, now);
    });
    return this.overview(accountId);
  }

  private async character(accountId: string): Promise<Character> {
    const season = await this.seasons.current();
    const character = await this.db.character.findUnique({
      where: { accountId_seasonId: { accountId, seasonId: season.id } },
    });
    if (!character) {
      throw new NotFoundException({
        statusCode: 404,
        code: "NO_CHARACTER",
        message: "NO_CHARACTER",
      });
    }
    return character;
  }

  /** Puan harcamadan önce başlangıç puanı dağıtılmış olmalı. */
  private async startedCharacter(accountId: string): Promise<Character> {
    const character = await this.character(accountId);
    if (!character.startingPointsAt) throw conflict("START_PENDING");
    return character;
  }

  private async ownedSkills(characterId: string): Promise<OwnedSkill[]> {
    const rows = await this.db.skillUnlock.findMany({ where: { characterId } });
    return rows.map((s) => ({
      branch: s.branch as SkillBranch,
      level: s.level as SkillLevel,
      upgraded: s.upgradedAt !== null,
    }));
  }

  /** Aynı beceriyi aynı anda açan iki istekten ikincisi `raced` koduyla reddedilir. */
  private async write(fn: (tx: Tx) => Promise<void>, raced: PointsErrorCode): Promise<void> {
    try {
      await this.db.$transaction(fn);
    } catch (err) {
      if (isUniqueViolation(err)) throw conflict(raced);
      throw err;
    }
  }
}

function rule<T>(fn: () => T): T {
  try {
    return fn();
  } catch (err) {
    if (err instanceof PointRuleViolation) throw conflict(err.code);
    throw err;
  }
}

async function credit(
  tx: Tx,
  characterId: string,
  kind: TaskCategory,
  amount: number,
  reason: PointReason,
  idempotencyKey: string,
) {
  await tx.pointWallet.upsert({
    where: { characterId_kind: { characterId, kind } },
    create: { characterId, kind, balance: amount },
    update: { balance: { increment: amount } },
  });
  await tx.pointLedger.create({
    data: { characterId, kind, delta: amount, reason, idempotencyKey },
  });
}

/** Bakiye yetiyorsa düşer (koşullu güncelleme, aynı anda gelen harcamalarda da doğru). */
async function spend(
  tx: Tx,
  characterId: string,
  kind: TaskCategory,
  amount: number,
  reason: PointReason,
  idempotencyKey: string,
) {
  const { count } = await tx.pointWallet.updateMany({
    where: { characterId, kind, balance: { gte: amount } },
    data: { balance: { decrement: amount } },
  });
  if (count === 0) throw conflict("INSUFFICIENT_POINTS");
  await tx.pointLedger.create({
    data: { characterId, kind, delta: -amount, reason, idempotencyKey },
  });
}
