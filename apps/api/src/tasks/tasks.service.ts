import { randomInt } from "node:crypto";
import { ConflictException, Inject, Injectable, Logger, NotFoundException } from "@nestjs/common";
import {
  fillTitle,
  type Localized,
  rareLosses,
  rareRewards,
  templateRewards,
} from "@hayattasim/content";
import {
  type BonusPart,
  type DailyEffect,
  explainTask,
  type OwnedSkill,
  pickCandidates,
  type AppearBoost,
  pickRareTemplate,
  rollRarity,
  type PointAmounts,
  previewTask,
  type TaskInput,
  TaskRuleViolation,
  taskOutcome,
} from "@hayattasim/game-engine";
import {
  type Difficulty,
  finishesWithinSeason,
  type IdentityCategory,
  type LifeStage,
  RARITY_BASE_SUCCESS_PCT,
  type RareTaskHours,
  speedUpCost,
  type TaskCategory,
  type TaskRarity,
} from "@hayattasim/shared";
import { CharactersService } from "../characters/characters.service.js";
import { playerState } from "../characters/player-state.js";
import { Clock } from "../clock/clock.js";
import {
  Prisma,
  type Character,
  type Season,
  type TaskRun,
  type TaskTemplate,
} from "../generated/prisma/client.js";
import {
  DailyEventsService,
  type DailySpecial,
  eventEffects,
} from "../events/daily-events.service.js";
import { Database } from "../infra/infra.module.js";
import { JobsService } from "../jobs/jobs.module.js";
import { changeCoins } from "../coins/coin-wallet.js";
import { collectedEvents, gameHour, recordQuestEvent } from "../quests/quest-progress.js";
import { applyChange } from "../points/apply-change.js";
import type { AppConfig } from "../config.js";
import { APP_CONFIG } from "../tokens.js";
import { taskDurationMs } from "./fast-tasks.js";
import { type Slots, slots, slotsFull } from "./slots.js";
import { taskResolveJob } from "./task-resolve.handler.js";

/** Kartta görülen aday: tüm bonuslar ve günün eventi uygulanmış (game-rules §8 "Task kartı"). */
export interface CardBreakdown {
  /** Oyuncunun dönemi: dönem bonusunun adı için. */
  stage: LifeStage;
  base: { successPct: number; durationMs: number; rewards: PointAmounts; losses: PointAmounts };
  parts: BonusPart[];
}

export interface TaskCard {
  templateId: string;
  title: Localized;
  /** Kazanılan yetenekler (kısa metin); yazılmamışsa null. */
  skills: Localized | null;
  categories: TaskCategory[];
  difficulty: Difficulty;
  /** Sıradan, nadir (mavi parıltı) ya da efsanevi. */
  rarity: TaskRarity;
  /** İki ya da daha çok kategorili (karma) task mı. */
  mixed: boolean;
  durationMs: number;
  successPct: number;
  rewards: PointAmounts;
  losses: PointAmounts;
  /** Bonusların kaynağa göre dökümü (kart üzerinde "75 + 15 yetenek ağacından" için). */
  breakdown: CardBreakdown;
  /** Şimdi başlatılırsa biteceği an. */
  endsAt: string;
  /** Sezon bitmeden bitiyor mu; bitmiyorsa başlatılamaz ("sezon bitimine yetişmez"). */
  fitsSeason: boolean;
}

export interface PublicTaskRun {
  id: string;
  templateId: string;
  title: Localized;
  skills: Localized | null;
  categories: TaskCategory[];
  difficulty: Difficulty;
  rarity: TaskRarity;
  successPct: number;
  rewards: PointAmounts;
  losses: PointAmounts;
  status: TaskRun["status"];
  startedAt: string;
  endsAt: string;
  /** Bittiyse "Topla" ile bakiyelere gelecek değişim: başarıda kazanç, başarısızlıkta eksi kayıp. */
  result: PointAmounts | null;
  /** Toplandıysa bakiyelere gerçekten uygulanan değişim (bakiye eksiye düşmez). */
  collected: PointAmounts | null;
  /** Grup taskıysa gruptakilerin karakter adları (oyuncunun kendisi dahil); değilse null. */
  group: { members: string[] } | null;
  /** Coinle hemen bitirildi mi (zarsız başarılı). */
  spedUp: boolean;
}

export type { Slots } from "./slots.js";

/** Başlamamış grup taskı: slot tutar, ana ekranda "hazırlanıyor" kartı olarak görünür. */
export interface ActiveLobby {
  id: string;
  title: Localized;
  /** Katılanların karakter adları (kuran önce). */
  joined: string[];
}

export type TaskErrorCode =
  | "START_PENDING"
  | "CATEGORY_LOCKED"
  | "NOT_OFFERED"
  | "SEASON_ENDING"
  | "SLOTS_FULL"
  | "TASK_RUNNING"
  | "ALREADY_COLLECTED"
  | "TASK_FINISHED"
  | "GROUP_TASK_NO_SPEED_UP"
  | "SPEED_UP_UNDER_HOUR";

function conflict(code: TaskErrorCode) {
  return new ConflictException({ statusCode: 409, code, message: code });
}

/** Biten taskın bakiyelere gelecek değişimi; task sürüyorsa null. */
function runResult(run: TaskRun): PointAmounts | null {
  if (run.status === "RUNNING") return null;
  const card = {
    durationMs: run.endsAt.getTime() - run.startedAt.getTime(),
    successPct: run.successPct,
    rewards: run.rewards as PointAmounts,
    losses: run.losses as PointAmounts,
  };
  return taskOutcome(card, run.status === "SUCCEEDED");
}

export function toPublicRun(run: TaskRun, groupMembers?: string[]): PublicTaskRun {
  return {
    id: run.id,
    templateId: run.templateId,
    title: run.title as Localized,
    skills: (run.skills as Localized | null) ?? null,
    categories: run.categories,
    difficulty: run.difficulty,
    rarity: run.rarity,
    successPct: run.successPct,
    rewards: run.rewards as PointAmounts,
    losses: run.losses as PointAmounts,
    status: run.status,
    startedAt: run.startedAt.toISOString(),
    endsAt: run.endsAt.toISOString(),
    result: runResult(run),
    collected: (run.outcome as PointAmounts | null) ?? null,
    group: run.groupTaskId ? { members: groupMembers ?? [] } : null,
    spedUp: run.spedUpAt !== null,
  };
}

/** Oyuncunun task için gereken durumu: dönem, meslek, beceriler, mensup olduğu gruplar. */
interface PlayerState {
  character: Character;
  season: Season;
  stage: LifeStage;
  skills: OwnedSkill[];
  groups: Partial<Record<IdentityCategory, Localized>>;
  /** Bugünün ortak eventi: o gün başlatılan tasklara uygulanır. */
  dailyEvent: { id: string; effects: DailyEffect[]; specials: DailySpecial[] };
}

/**
 * Task adayları ve başlatma (game-rules §8). Oyuncu kategori + zorluk seçer, 3 aday görür (1 saf +
 * 2 karma; çocuklukta 3 saf), birini başlatır. Aynı seçim için adaylar task başlatılana kadar değişmez.
 * Başlatılan taskın değerleri o anki bonuslarla kilitlenir; sonucu worker'daki TaskResolveHandler belirler.
 */
@Injectable()
export class TasksService {
  private readonly logger = new Logger("Tasks");

  constructor(
    @Inject(Database) private readonly db: Database,
    @Inject(Clock) private readonly clock: Clock,
    @Inject(CharactersService) private readonly characters: CharactersService,
    @Inject(JobsService) private readonly jobs: JobsService,
    @Inject(DailyEventsService) private readonly dailyEvents: DailyEventsService,
    @Inject(APP_CONFIG) private readonly config: AppConfig,
  ) {}

  async candidates(
    accountId: string,
    category: TaskCategory,
    difficulty: Difficulty,
  ): Promise<{ candidates: TaskCard[]; slots: Slots }> {
    const player = await this.player(accountId);
    const templates = await this.offer(player, category, difficulty);
    return {
      candidates: templates.map((t) => this.card(player, t)),
      slots: await this.slots(player.character.id),
    };
  }

  async start(
    accountId: string,
    category: TaskCategory,
    difficulty: Difficulty,
    templateId: string,
  ): Promise<{ run: PublicTaskRun; slots: Slots }> {
    const player = await this.player(accountId);
    const characterId = player.character.id;
    const offer = await this.db.taskOffer.findUnique({
      where: { characterId_category_difficulty: { characterId, category, difficulty } },
    });
    if (!offer?.templateIds.includes(templateId)) throw conflict("NOT_OFFERED");
    const template = await this.db.taskTemplate.findFirst({
      where: { id: templateId, retiredAt: null, stages: { has: player.stage } },
    });
    if (!template) throw conflict("NOT_OFFERED");
    const card = this.card(player, template);
    if (!card.fitsSeason) throw conflict("SEASON_ENDING");

    const now = this.clock.now();
    const run = await this.db.$transaction(async (tx) => {
      // Aynı anda gelen iki başlatma isteği slotları birlikte aşamasın: karakter satırı kilitlenir.
      await tx.$executeRaw`SELECT 1 FROM characters WHERE id = ${characterId}::uuid FOR UPDATE`;
      if (await slotsFull(tx, characterId)) throw conflict("SLOTS_FULL");
      const created = await tx.taskRun.create({
        data: {
          characterId,
          templateId,
          categories: card.categories,
          difficulty,
          rarity: card.rarity,
          title: card.title,
          skills: card.skills ?? Prisma.DbNull,
          successPct: card.successPct,
          rewards: card.rewards,
          losses: card.losses,
          dailyEventId: player.dailyEvent.id,
          startedAt: now,
          endsAt: new Date(now.getTime() + card.durationMs),
        },
      });
      // İş başlayınca bu seçimin zarı ve bütün adayları biter; sıradaki seçim yeni zar atar (T53).
      await tx.taskOffer.deleteMany({ where: { characterId } });
      await tx.pickRoll.deleteMany({ where: { characterId } });
      const running = await tx.taskRun.count({ where: { characterId, collectedAt: null } });
      await recordQuestEvent(
        tx,
        characterId,
        {
          kind: "taskStarted",
          categories: card.categories,
          difficulty,
          running,
          hour: gameHour(now),
        },
        now,
      );
      return created;
    });
    // Kuyruğa eklenemese de (ör. Redis bir anlığına yok) task başlar: worker her dakika bitiş anı
    // geçmiş taskları tarayıp bitirir (Doruk: task hata vermemeli).
    await this.jobs.schedule(taskResolveJob(run)).catch((err: unknown) => {
      this.logger.warn(
        `Bitiş işi kuyruğa eklenemedi, kurtarma bitirecek: ${run.id} (${String(err)})`,
      );
    });
    return { run: toPublicRun(run), slots: await this.slots(characterId) };
  }

  /**
   * Slottaki tasklar: sürenler ve bitip henüz toplanmamışlar; başlamamış grup taskı da bir slot
   * tutar (`lobby`).
   */
  async active(
    accountId: string,
  ): Promise<{ runs: PublicTaskRun[]; lobby: ActiveLobby | null; slots: Slots }> {
    const { character } = await this.characters.own(accountId);
    const lobby = await this.db.groupTask.findFirst({
      where: {
        status: "LOBBY",
        members: { some: { characterId: character.id, status: "JOINED" } },
      },
      include: {
        template: true,
        members: {
          where: { status: "JOINED" },
          include: { character: { select: { displayName: true } } },
          // Katılma sırası; aynı anda katılanlar ada göre.
          orderBy: [{ respondedAt: "asc" }, { character: { displayName: "asc" } }],
        },
      },
    });
    const runs = await this.db.taskRun.findMany({
      where: { characterId: character.id, collectedAt: null },
      orderBy: { endsAt: "asc" },
      include: {
        groupTask: {
          include: { runs: { include: { character: { select: { displayName: true } } } } },
        },
      },
    });
    return {
      runs: runs.map((run) =>
        toPublicRun(
          run,
          run.groupTask?.runs.map((r) => r.character.displayName),
        ),
      ),
      lobby: lobby && {
        id: lobby.id,
        title: lobby.template.title as Localized,
        joined: lobby.members.map((m) => m.character.displayName),
      },
      slots: await this.slots(character.id),
    };
  }

  /**
   * "Topla" (Doruk, T16): biten taskın kazancı bakiyelere eklenir ya da kaybı düşülür, slot boşalır.
   * Kayıp cepteki puandan fazlaysa cepteki kadar düşülür. Aynı task ikinci kez toplanamaz.
   */
  async collect(accountId: string, runId: string): Promise<{ run: PublicTaskRun; slots: Slots }> {
    const { character } = await this.characters.own(accountId);
    const characterId = character.id;
    const run = await this.db.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT 1 FROM task_runs WHERE id = ${runId}::uuid FOR UPDATE`;
      const found = await tx.taskRun.findFirst({ where: { id: runId, characterId } });
      if (!found) {
        throw new NotFoundException({
          statusCode: 404,
          code: "TASK_NOT_FOUND",
          message: "TASK_NOT_FOUND",
        });
      }
      if (found.collectedAt) throw conflict("ALREADY_COLLECTED");
      const change = runResult(found);
      if (!change) throw conflict("TASK_RUNNING");
      const succeeded = found.status === "SUCCEEDED";
      const outcome = await applyChange(tx, characterId, change, {
        reason: succeeded ? "task_reward" : "task_loss",
        keyPrefix: `${succeeded ? "task-reward" : "task-loss"}:${runId}`,
      });
      const harmony = found.groupTaskId
        ? (
            await tx.groupTask.findUniqueOrThrow({
              where: { id: found.groupTaskId },
              select: { harmonyPct: true },
            })
          ).harmonyPct
        : null;
      for (const event of collectedEvents(found, outcome, this.clock.now(), harmony)) {
        await recordQuestEvent(tx, characterId, event, this.clock.now());
      }
      return tx.taskRun.update({
        where: { id: runId },
        data: { collectedAt: this.clock.now(), outcome },
      });
    });
    return { run: toPublicRun(run), slots: await this.slots(characterId) };
  }

  /**
   * Süren taskı coinle hemen bitirir (game-rules §11, Doruk T26): kalan saat aşağı yuvarlanır, her
   * saat 10 coin. Task zar atılmadan başarılı biter; sonuç "Topla" ile alınır. Grup taskı
   * kısaltılamaz (herkesin taskı aynı anda biter).
   */
  async speedUp(
    accountId: string,
    runId: string,
  ): Promise<{ run: PublicTaskRun; slots: Slots; coins: number; cost: number }> {
    const { character } = await this.characters.own(accountId);
    const now = this.clock.now();
    const { run, coins, cost } = await this.db.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT 1 FROM task_runs WHERE id = ${runId}::uuid FOR UPDATE`;
      const found = await tx.taskRun.findFirst({ where: { id: runId, characterId: character.id } });
      if (!found) {
        throw new NotFoundException({
          statusCode: 404,
          code: "TASK_NOT_FOUND",
          message: "TASK_NOT_FOUND",
        });
      }
      if (found.status !== "RUNNING" || found.endsAt <= now) throw conflict("TASK_FINISHED");
      if (found.groupTaskId) throw conflict("GROUP_TASK_NO_SPEED_UP");
      const cost = speedUpCost(
        found.endsAt.getTime() - now.getTime(),
        found.endsAt.getTime() - found.startedAt.getTime(),
      );
      // 1 saatten az kalan task hemen bitirilemez (Doruk, T28).
      if (cost === null) throw conflict("SPEED_UP_UNDER_HOUR");
      const coins = await changeCoins(tx, accountId, -cost, {
        reason: "speed_up",
        idempotencyKey: `speed-up:${runId}`,
        at: now,
      });
      // Bitiş başlangıçtan sonra olmalı (CHECK); başlar başlamaz kısaltılan task 1 ms sonra biter.
      const endsAt = new Date(Math.max(now.getTime(), found.startedAt.getTime() + 1));
      const run = await tx.taskRun.update({
        where: { id: runId },
        data: { endsAt, status: "SUCCEEDED", resolvedAt: now, spedUpAt: now },
      });
      return { run, coins, cost };
    });
    // Bekleyen bitiş işi artık gereksiz; silinemezse çalıştığında task bitmiş olduğu için bir şey yapmaz.
    await this.jobs.cancel(taskResolveJob(run)).catch((err: unknown) => {
      this.logger.warn(`Bitiş işi silinemedi: ${run.id} (${String(err)})`);
    });
    return { run: toPublicRun(run), slots: await this.slots(character.id), coins, cost };
  }

  /** Meslek seçmemiş (13. gün ve sonrası) ya da başlangıç puanını dağıtmamış oyuncu task göremez. */
  private async player(accountId: string): Promise<PlayerState> {
    const { character, season } = await this.characters.characterForTaskStart(accountId);
    if (!character.startingPointsAt) throw conflict("START_PENDING");
    const [{ stage, skills, groups }, today] = await Promise.all([
      playerState(this.db, character, this.clock.now()),
      this.dailyEvents.today(),
    ]);
    return {
      character,
      season,
      stage,
      skills,
      groups,
      dailyEvent: {
        id: today.event.id,
        effects: eventEffects(today.event),
        specials: today.event.specials as unknown as DailySpecial[],
      },
    };
  }

  /**
   * Bir sonraki iş seçiminin nadir/efsanevi zarı: yoksa bir kez atılır, iş başlayana kadar aynı kalır
   * (T53). Dönen `rarity` null ise bu seçimde 4. aday çıkmaz.
   */
  private async pickRoll(
    player: PlayerState,
  ): Promise<{ rarity: "rare" | "legendary"; rolledAt: number } | null> {
    const characterId = player.character.id;
    let row = await this.db.pickRoll.findUnique({ where: { characterId } });
    if (!row) {
      const rolled = rollRarity(
        randomInt,
        this.config.rareTasks === "demo",
        appearBoost(player.dailyEvent.specials),
      );
      // Eşzamanlı iki istek aynı zarı görsün: ilk yazan kazanır.
      await this.db.pickRoll.createMany({
        data: [{ characterId, rarity: rolled, createdAt: this.clock.now() }],
        skipDuplicates: true,
      });
      row = await this.db.pickRoll.findUniqueOrThrow({ where: { characterId } });
    }
    return row.rarity === "rare" || row.rarity === "legendary"
      ? { rarity: row.rarity, rolledAt: row.createdAt.getTime() }
      : null;
  }

  /**
   * Kayıtlı adaylar hâlâ geçerliyse (şablon kaldırılmamış, oyuncunun dönemine uygun) onlar döner;
   * değilse yeni adaylar seçilip kaydedilir.
   */
  private async offer(
    player: PlayerState,
    category: TaskCategory,
    difficulty: Difficulty,
  ): Promise<TaskTemplate[]> {
    const characterId = player.character.id;
    const key = { characterId_category_difficulty: { characterId, category, difficulty } };
    const all = await this.db.taskTemplate.findMany({
      where: {
        kind: { in: ["normal", "rare", "legendary"] },
        retiredAt: null,
        difficulty,
        stages: { has: player.stage },
      },
      orderBy: { id: "asc" },
    });
    const pool = all.filter((t) => t.kind === "normal");
    const saved = await this.db.taskOffer.findUnique({ where: key });
    if (saved) {
      const kept = saved.templateIds.flatMap((id) => all.filter((t) => t.id === id));
      if (kept.length === saved.templateIds.length) return kept;
    }
    let picked: TaskTemplate[];
    try {
      picked = pickCandidates(pool, { stage: player.stage, category, difficulty }, randomInt);
    } catch (err) {
      if (err instanceof TaskRuleViolation) throw conflict(err.code);
      throw err;
    }
    // Nadiren 4. aday: nadir ya da efsanevi task (ikisi aynı anda çıkmaz, T45). Zar iş başına bir
    // kez atılır ve iş başlayana kadar sabit kalır (T53).
    const roll = this.config.rareTasks === "off" ? null : await this.pickRoll(player);
    const rare =
      roll === null
        ? null
        : pickRareTemplate(
            all
              .filter((t) => t.kind === "rare" || t.kind === "legendary")
              .map((t) => ({
                template: t,
                id: t.id,
                difficulty: t.difficulty,
                stages: t.stages,
                categories: t.categories as TaskCategory[],
                rarity: t.kind as "rare" | "legendary",
              })),
            roll.rarity,
            { stage: player.stage, difficulty, category },
            `${characterId}:${roll.rolledAt}`,
          );
    if (rare) picked.push(rare.template);
    const templateIds = picked.map((t) => t.id);
    await this.db.taskOffer.upsert({
      where: key,
      create: { characterId, category, difficulty, templateIds, createdAt: this.clock.now() },
      update: { templateIds, createdAt: this.clock.now() },
    });
    return picked;
  }

  private card(player: PlayerState, template: TaskTemplate): TaskCard {
    const categories = template.categories as TaskCategory[];
    const rarity: TaskRarity =
      template.kind === "rare" || template.kind === "legendary" ? template.kind : "common";
    const rareTemplate =
      rarity !== "common"
        ? { categories, rarity, hours: (template.hours ?? 4) as RareTaskHours }
        : null;
    const input: TaskInput = {
      difficulty: template.difficulty,
      categories,
      rewards: rareTemplate
        ? rareRewards(rareTemplate)
        : templateRewards({
            categories: categories as [TaskCategory] | [TaskCategory, TaskCategory],
            difficulty: template.difficulty,
            happiness: template.happiness,
          }),
      ...(rareTemplate
        ? {
            hours: rareTemplate.hours,
            baseSuccessPct: RARITY_BASE_SUCCESS_PCT[rareTemplate.rarity][rareTemplate.hours],
            baseLosses: rareLosses(rareTemplate),
          }
        : {}),
      stage: player.stage,
      profession: player.character.profession,
      skills: player.skills,
      dailyEffects: player.dailyEvent.effects,
      rarity,
    };
    const preview = previewTask(input);
    const explained = explainTask(input);
    const breakdown: CardBreakdown = {
      stage: player.stage,
      base: { ...explained.base },
      parts: explained.parts.map((p) => ({ ...p })),
    };
    const baseMs = explained.base.durationMs;
    if (this.config.fastTasks) {
      // Deneme ayarında süreler aynı oranda küçülür; döküm toplamı gerçek süreye eşit kalır.
      const scale = (ms: number) => taskDurationMs(true, template.difficulty, ms, baseMs);
      preview.durationMs = scale(preview.durationMs);
      breakdown.base.durationMs = scale(baseMs);
      let sum = breakdown.base.durationMs;
      for (const part of breakdown.parts) {
        part.durationMs =
          Math.round((part.durationMs * (breakdown.base.durationMs / baseMs)) / 1000) * 1000;
        sum += part.durationMs;
      }
      const last = breakdown.parts[breakdown.parts.length - 1];
      if (last) last.durationMs += preview.durationMs - sum;
    }
    const endsAt = new Date(this.clock.now().getTime() + preview.durationMs);
    return {
      templateId: template.id,
      title: fillTitle(template.title as Localized, player.groups),
      skills: (template.skills as Localized | null) ?? null,
      categories,
      difficulty: template.difficulty,
      rarity,
      mixed: categories.length > 1,
      ...preview,
      breakdown,
      endsAt: endsAt.toISOString(),
      fitsSeason: finishesWithinSeason(player.season, endsAt),
    };
  }

  private slots(characterId: string): Promise<Slots> {
    return slots(this.db, characterId);
  }
}

/** Günün özel eventlerinden nadir ve efsanevi 4. adayın çıkma artışı (T46). */
function appearBoost(specials: readonly DailySpecial[]): AppearBoost {
  const pct = (type: string) =>
    specials.reduce((sum, s) => (s.type === type ? sum + Number(s.pct) : sum), 0);
  return { rarePct: pct("rareAppearPct"), legendaryPct: pct("legendaryAppearPct") };
}
