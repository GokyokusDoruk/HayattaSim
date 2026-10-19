import { randomInt } from "node:crypto";
import { ConflictException, Inject, Injectable, Logger, NotFoundException } from "@nestjs/common";
import { fillTitle, type Localized, templateRewards } from "@hayattasim/content";
import {
  affiliation,
  type DailyEffect,
  lifeStatus,
  type OwnedSkill,
  pickCandidates,
  type PointAmounts,
  previewTask,
  type RewardKey,
  settleOutcome,
  TaskRuleViolation,
  taskOutcome,
} from "@hayattasim/game-engine";
import {
  BASE_TASK_SLOTS,
  type Difficulty,
  finishesWithinSeason,
  IDENTITY_CATEGORIES,
  type IdentityCategory,
  type LifeStage,
  type SkillBranch,
  type SkillLevel,
  type TaskCategory,
} from "@hayattasim/shared";
import { CharactersService } from "../characters/characters.service.js";
import { Clock } from "../clock/clock.js";
import type {
  Character,
  PointKind,
  Prisma,
  Season,
  TaskRun,
  TaskTemplate,
} from "../generated/prisma/client.js";
import { DailyEventsService, eventEffects } from "../events/daily-events.service.js";
import { Database } from "../infra/infra.module.js";
import { JobsService } from "../jobs/jobs.module.js";
import { taskResolveJob } from "./task-resolve.handler.js";

/** Kartta görülen aday: tüm bonuslar ve günün eventi uygulanmış (game-rules §8 "Task kartı"). */
export interface TaskCard {
  templateId: string;
  title: Localized;
  categories: TaskCategory[];
  difficulty: Difficulty;
  /** İki kategorili (karma) task mı. */
  mixed: boolean;
  durationMs: number;
  successPct: number;
  rewards: PointAmounts;
  losses: PointAmounts;
  /** Şimdi başlatılırsa biteceği an. */
  endsAt: string;
  /** Sezon bitmeden bitiyor mu; bitmiyorsa başlatılamaz ("sezon bitimine yetişmez"). */
  fitsSeason: boolean;
}

export interface PublicTaskRun {
  id: string;
  templateId: string;
  title: Localized;
  categories: TaskCategory[];
  difficulty: Difficulty;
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
}

export interface Slots {
  used: number;
  total: number;
}

export type TaskErrorCode =
  | "START_PENDING"
  | "CATEGORY_LOCKED"
  | "NOT_OFFERED"
  | "SEASON_ENDING"
  | "SLOTS_FULL"
  | "TASK_RUNNING"
  | "ALREADY_COLLECTED";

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

export function toPublicRun(run: TaskRun): PublicTaskRun {
  return {
    id: run.id,
    templateId: run.templateId,
    title: run.title as Localized,
    categories: run.categories,
    difficulty: run.difficulty,
    successPct: run.successPct,
    rewards: run.rewards as PointAmounts,
    losses: run.losses as PointAmounts,
    status: run.status,
    startedAt: run.startedAt.toISOString(),
    endsAt: run.endsAt.toISOString(),
    result: runResult(run),
    collected: (run.outcome as PointAmounts | null) ?? null,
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
  dailyEvent: { id: string; effects: DailyEffect[] };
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
      const running = await tx.taskRun.count({ where: { characterId, collectedAt: null } });
      if (running >= BASE_TASK_SLOTS) throw conflict("SLOTS_FULL");
      const created = await tx.taskRun.create({
        data: {
          characterId,
          templateId,
          categories: card.categories,
          difficulty,
          title: card.title,
          successPct: card.successPct,
          rewards: card.rewards,
          losses: card.losses,
          dailyEventId: player.dailyEvent.id,
          startedAt: now,
          endsAt: new Date(now.getTime() + card.durationMs),
        },
      });
      await tx.taskOffer.delete({
        where: { characterId_category_difficulty: { characterId, category, difficulty } },
      });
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

  /** Slottaki tasklar: sürenler ve bitip henüz toplanmamışlar. */
  async active(accountId: string): Promise<{ runs: PublicTaskRun[]; slots: Slots }> {
    const { character } = await this.characters.own(accountId);
    const runs = await this.db.taskRun.findMany({
      where: { characterId: character.id, collectedAt: null },
      orderBy: { endsAt: "asc" },
    });
    return { runs: runs.map(toPublicRun), slots: await this.slots(character.id) };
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
      return tx.taskRun.update({
        where: { id: runId },
        data: { collectedAt: this.clock.now(), outcome },
      });
    });
    return { run: toPublicRun(run), slots: await this.slots(characterId) };
  }

  /** Meslek seçmemiş (11. gün ve sonrası) ya da başlangıç puanını dağıtmamış oyuncu task göremez. */
  private async player(accountId: string): Promise<PlayerState> {
    const { character, season } = await this.characters.characterForTaskStart(accountId);
    if (!character.startingPointsAt) throw conflict("START_PENDING");
    const [skills, investments, today] = await Promise.all([
      this.db.skillUnlock.findMany({ where: { characterId: character.id } }),
      this.db.identityInvestment.findMany({
        where: { characterId: character.id },
        include: { group: true },
      }),
      this.dailyEvents.today(),
    ]);
    const groups: Partial<Record<IdentityCategory, Localized>> = {};
    for (const category of IDENTITY_CATEGORIES) {
      const own = investments.filter((i) => i.group.category === category);
      const id = affiliation(own);
      const group = own.find((i) => i.groupId === id)?.group;
      if (group) groups[category] = group.name as Localized;
    }
    return {
      character,
      season,
      stage: lifeStatus(character.birthDate.toISOString().slice(0, 10), this.clock.now()).stage,
      skills: skills.map((s) => ({
        branch: s.branch as SkillBranch,
        level: s.level as SkillLevel,
        upgraded: s.upgradedAt !== null,
      })),
      groups,
      dailyEvent: { id: today.event.id, effects: eventEffects(today.event) },
    };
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
    const pool = await this.db.taskTemplate.findMany({
      where: { kind: "normal", retiredAt: null, difficulty, stages: { has: player.stage } },
      orderBy: { id: "asc" },
    });
    const saved = await this.db.taskOffer.findUnique({ where: key });
    if (saved) {
      const kept = saved.templateIds.flatMap((id) => pool.filter((t) => t.id === id));
      if (kept.length === saved.templateIds.length) return kept;
    }
    let picked: TaskTemplate[];
    try {
      picked = pickCandidates(pool, { stage: player.stage, category, difficulty }, randomInt);
    } catch (err) {
      if (err instanceof TaskRuleViolation) throw conflict(err.code);
      throw err;
    }
    const templateIds = picked.map((t) => t.id);
    await this.db.taskOffer.upsert({
      where: key,
      create: { characterId, category, difficulty, templateIds, createdAt: this.clock.now() },
      update: { templateIds, createdAt: this.clock.now() },
    });
    return picked;
  }

  private card(player: PlayerState, template: TaskTemplate): TaskCard {
    const categories = template.categories as [TaskCategory] | [TaskCategory, TaskCategory];
    const preview = previewTask({
      difficulty: template.difficulty,
      categories,
      rewards: templateRewards({
        categories,
        difficulty: template.difficulty,
        happiness: template.happiness,
      }),
      stage: player.stage,
      profession: player.character.profession,
      skills: player.skills,
      dailyEffects: player.dailyEvent.effects,
    });
    const endsAt = new Date(this.clock.now().getTime() + preview.durationMs);
    return {
      templateId: template.id,
      title: fillTitle(template.title as Localized, player.groups),
      categories,
      difficulty: template.difficulty,
      mixed: categories.length === 2,
      ...preview,
      endsAt: endsAt.toISOString(),
      fitsSeason: finishesWithinSeason(player.season, endsAt),
    };
  }

  private async slots(characterId: string): Promise<Slots> {
    const used = await this.db.taskRun.count({ where: { characterId, collectedAt: null } });
    return { used, total: BASE_TASK_SLOTS };
  }
}

/**
 * Değişimi bakiyelere uygular ve deftere yazar; uygulanan değişimi döner. Bakiyeler kilitlenir ki
 * aynı anda yapılan harcamalarla çakışmasın; kayıp bakiyeden fazlaysa bakiye kadar düşülür.
 */
async function applyChange(
  tx: Prisma.TransactionClient,
  characterId: string,
  change: PointAmounts,
  ledger: { reason: "task_reward" | "task_loss"; keyPrefix: string },
): Promise<PointAmounts> {
  const wallets = await tx.$queryRaw<{ kind: PointKind; balance: number }[]>`
    SELECT kind, balance FROM point_wallets WHERE character_id = ${characterId}::uuid FOR UPDATE`;
  const balances: PointAmounts = Object.fromEntries(wallets.map((w) => [w.kind, w.balance]));
  const outcome = settleOutcome(change, balances);
  for (const [kind, delta] of Object.entries(outcome) as [RewardKey, number][]) {
    const where = { characterId_kind: { characterId, kind } };
    // Kayıp yalnızca var olan bakiyeden düşer; upsert'in INSERT kısmı eksi bakiyeyle CHECK'e takılır.
    if (delta < 0) {
      await tx.pointWallet.update({ where, data: { balance: { increment: delta } } });
    } else {
      await tx.pointWallet.upsert({
        where,
        create: { characterId, kind, balance: delta },
        update: { balance: { increment: delta } },
      });
    }
    await tx.pointLedger.create({
      data: {
        characterId,
        kind,
        delta,
        reason: ledger.reason,
        idempotencyKey: `${ledger.keyPrefix}:${kind}`,
      },
    });
  }
  return outcome;
}
