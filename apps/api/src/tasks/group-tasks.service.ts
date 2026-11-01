import { ConflictException, Inject, Injectable, Logger, NotFoundException } from "@nestjs/common";
import { fillTitle, type Localized, templateRewards } from "@hayattasim/content";
import {
  averageSkills,
  type DailyEffect,
  groupSkillBonuses,
  type PointAmounts,
  previewGroupTask,
  previewTask,
  type SkillBonuses,
} from "@hayattasim/game-engine";
import {
  type Difficulty,
  finishesWithinSeason,
  GROUP_REWARD_MULTIPLIER,
  GROUP_TASK_MAX_MEMBERS,
  type GroupTaskUpdateEvent,
  type LifeStage,
  type Profession,
  type TaskCategory,
  TASK_DIFFICULTY,
} from "@hayattasim/shared";
import { CharactersService } from "../characters/characters.service.js";
import { type PlayerState, playerState } from "../characters/player-state.js";
import { Clock } from "../clock/clock.js";
import { DailyEventsService, eventEffects } from "../events/daily-events.service.js";
import {
  type Character,
  type GroupTask,
  type GroupTaskMember,
  Prisma,
  type TaskTemplate,
} from "../generated/prisma/client.js";
import { Database } from "../infra/infra.module.js";
import { JobsService } from "../jobs/jobs.module.js";
import { gameHour, recordQuestEvent } from "../quests/quest-progress.js";
import { Notifier } from "../realtime/realtime.js";
import { FriendsService } from "../social/friends.service.js";
import type { AppConfig } from "../config.js";
import { APP_CONFIG } from "../tokens.js";
import { taskDurationMs } from "./fast-tasks.js";
import { type Slots, slots, slotsFull } from "./slots.js";
import { taskResolveJob } from "./task-resolve.handler.js";

/** Grup taskı şablonu: kartta oyuncunun kendi kazancı ve kaybı, ortak süre ve temel şans. */
export interface GroupTemplateView {
  templateId: string;
  /** Taskı yapabilen dönemler: davet edilen arkadaş da bu dönemlerden birinde olmalı. */
  stages: LifeStage[];
  title: Localized;
  categories: TaskCategory[];
  difficulty: Difficulty;
  durationMs: number;
  /** Tek başına (beceri bonusu ve uyum olmadan değil, yalnızca oyuncunun kendi bonuslarıyla) şans. */
  successPct: number;
  rewards: PointAmounts;
  losses: PointAmounts;
}

export interface GroupMemberView {
  playerId: string;
  name: string;
  avatarId: string;
  status: GroupTaskMember["status"];
  isCreator: boolean;
}

/** Bekleyen grup taskı: şu an katılanlarla hesaplanan ortak şans ve oyuncunun kendi kazancı. */
export interface LobbyView {
  id: string;
  templateId: string;
  title: Localized;
  categories: TaskCategory[];
  difficulty: Difficulty;
  creatorName: string;
  members: GroupMemberView[];
  preview: {
    durationMs: number;
    successPct: number;
    skillBonusPct: number;
    rewards: PointAmounts;
    losses: PointAmounts;
  };
}

export interface InviteView {
  id: string;
  fromName: string;
  title: Localized;
  categories: TaskCategory[];
  difficulty: Difficulty;
  /** Kabul eden ve toplam kişi sayısı (kuran dahil): ör. 2/3. */
  joined: number;
  size: number;
  /** Davetteki diğer oyuncular (kuran hariç, ben hariç). */
  others: string[];
}

/** Davet edilebilecek arkadaş: `busy` doluysa davet edilemez. */
export interface GroupFriendView {
  playerId: string;
  name: string;
  /** Oyundaysa bu sezonki dönemi. */
  stage: LifeStage | null;
  busy: "NOT_PLAYING" | "SLOTS_FULL" | "IN_GROUP_TASK" | null;
}

export interface GroupTasksOverview {
  templates: GroupTemplateView[];
  /** Kurduğum ya da katıldığım, henüz başlamamış grup taskı (aynı anda bir tane). */
  lobby: LobbyView | null;
  invites: InviteView[];
  friends: GroupFriendView[];
  /** Aynı anda yalnızca bir grup taskı: bekleyen ya da süren/toplanmamış (Doruk, T25). */
  inGroupTask: boolean;
  slots: Slots;
}

export type GroupTaskErrorCode =
  | "START_PENDING"
  | "NOT_FRIENDS"
  | "PARTNER_NOT_PLAYING"
  | "PARTNER_SLOTS_FULL"
  | "PARTNER_IN_GROUP_TASK"
  | "GROUP_TOO_LARGE"
  | "GROUP_TOO_SMALL"
  | "TEMPLATE_STAGE_OTHER"
  | "ALREADY_IN_GROUP_TASK"
  | "SLOTS_FULL"
  | "SEASON_ENDING";

function conflict(code: GroupTaskErrorCode) {
  return new ConflictException({ statusCode: 409, code, message: code });
}

function notFound(code: "GROUP_TASK_NOT_FOUND" | "TEMPLATE_NOT_FOUND") {
  return new NotFoundException({ statusCode: 404, code, message: code });
}

type Member = GroupTaskMember & { character: Character };
type Lobby = GroupTask & { template: TaskTemplate; members: Member[] };

/** Grup taskı hesaplarında bir üyenin durumu. */
interface MemberState extends PlayerState {
  character: Character;
}

const categoriesOf = (t: TaskTemplate) =>
  t.categories as [TaskCategory] | [TaskCategory, TaskCategory];

/**
 * Grup taskları (game-rules §10, OD-20, T25). Oyuncu grup şablonunu ve kişi sayısını seçip boş slotu
 * olan arkadaşlarını davet eder; kabul eden herkes (kuran dahil) bir slot tutar. Davetlilerin hepsi
 * kabul edince task kendiliğinden başlar; biri reddeder ya da vazgeçerse iptal olur. Kuranın ayrıca
 * bir yetkisi yoktur. Oyuncu aynı anda yalnızca bir grup taskında olabilir.
 * Başlarken ortak şans (temel + üyelerin beceri bonuslarının ortalaması + uyum bonusu + günün eventi)
 * ve süre kilitlenir; her üyeye kendi bonuslarıyla kazanç ve kayıp içeren bir task kaydı açılır. Zar
 * bir kez atılır (TaskResolveHandler), herkes kendi kaydını "Topla" ile toplar.
 */
/** Grup taskı kazancı sıradan taskın iki katıdır (T68); kayıp kazancın yarısı kalır. */
function groupRewards(base: Record<string, number | undefined>): Record<string, number> {
  return Object.fromEntries(
    Object.entries(base).map(([key, value]) => [key, (value ?? 0) * GROUP_REWARD_MULTIPLIER]),
  );
}

@Injectable()
export class GroupTasksService {
  private readonly logger = new Logger("GroupTasks");

  constructor(
    @Inject(Database) private readonly db: Database,
    @Inject(Clock) private readonly clock: Clock,
    @Inject(CharactersService) private readonly characters: CharactersService,
    @Inject(FriendsService) private readonly friends: FriendsService,
    @Inject(DailyEventsService) private readonly dailyEvents: DailyEventsService,
    @Inject(JobsService) private readonly jobs: JobsService,
    @Inject(Notifier) private readonly notifier: Notifier,
    @Inject(APP_CONFIG) private readonly config: AppConfig,
  ) {}

  async overview(accountId: string): Promise<GroupTasksOverview> {
    const me = await this.me(accountId);
    const effects = await this.effects();
    const [templates, lobby, invites, friends, inGroupTask] = await Promise.all([
      this.db.taskTemplate.findMany({
        where: { kind: "group", retiredAt: null, stages: { has: me.stage } },
        orderBy: [{ difficulty: "asc" }, { id: "asc" }],
      }),
      this.currentLobby(me.character.id),
      this.db.groupTaskMember.findMany({
        where: { characterId: me.character.id, status: "INVITED", groupTask: { status: "LOBBY" } },
        include: {
          groupTask: {
            include: { template: true, creator: true, members: { include: { character: true } } },
          },
        },
        orderBy: { invitedAt: "asc" },
      }),
      this.friendViews(accountId),
      this.inGroupTask(this.db, me.character.id),
    ]);
    return {
      templates: templates.map((t) => this.templateView(me, t, effects)),
      lobby: lobby ? await this.lobbyView(lobby, me.character.id, effects) : null,
      invites: invites.map(({ groupTask: g }) => ({
        id: g.id,
        fromName: g.creator.displayName,
        title: g.template.title as Localized,
        categories: categoriesOf(g.template),
        difficulty: g.template.difficulty,
        joined: g.members.filter((m) => m.status === "JOINED").length,
        size: g.members.length,
        others: g.members
          .filter((m) => m.characterId !== g.creatorId && m.characterId !== me.character.id)
          .map((m) => m.character.displayName),
      })),
      friends,
      inGroupTask,
      slots: await slots(this.db, me.character.id),
    };
  }

  /**
   * Grup taskı kurar ve arkadaşlarını davet eder; kuran hemen bir slot tutar. Davet edilenler kuranın
   * arkadaşı olmalı, boş slotları olmalı ve başka bir grup taskında olmamalı.
   */
  async create(
    accountId: string,
    templateId: string,
    playerIds: string[],
  ): Promise<GroupTasksOverview> {
    const me = await this.me(accountId);
    const invited = [...new Set(playerIds)].filter((id) => id !== accountId);
    if (invited.length === 0) throw conflict("GROUP_TOO_SMALL");
    if (invited.length + 1 > GROUP_TASK_MAX_MEMBERS) throw conflict("GROUP_TOO_LARGE");
    const template = await this.db.taskTemplate.findFirst({
      where: { id: templateId, kind: "group", retiredAt: null, stages: { has: me.stage } },
    });
    if (!template) throw notFound("TEMPLATE_NOT_FOUND");
    const guests: Character[] = [];
    for (const playerId of invited) {
      if (
        !(await this.friends.areFriends(accountId, playerId)) ||
        (await this.friends.blockedBetween(accountId, playerId))
      ) {
        throw conflict("NOT_FRIENDS");
      }
      const guest = await this.playing(playerId);
      const { stage } = await playerState(this.db, guest, this.clock.now());
      if (!template.stages.includes(stage)) throw conflict("TEMPLATE_STAGE_OTHER");
      guests.push(guest);
    }

    const now = this.clock.now();
    const created = await this.db.$transaction(async (tx) => {
      // Karakterler hep aynı sırayla kilitlenir: aynı anda kurulan iki grup taskı kilitleşmez.
      const ids = [me.character.id, ...guests.map((g) => g.id)].sort();
      for (const id of ids) await this.lockCharacter(tx, id);
      if (await this.inGroupTask(tx, me.character.id)) throw conflict("ALREADY_IN_GROUP_TASK");
      if (await slotsFull(tx, me.character.id)) throw conflict("SLOTS_FULL");
      for (const guest of guests) {
        if (await this.inGroupTask(tx, guest.id)) throw conflict("PARTNER_IN_GROUP_TASK");
        if (await slotsFull(tx, guest.id)) {
          throw conflict("PARTNER_SLOTS_FULL");
        }
      }
      return tx.groupTask.create({
        data: {
          creatorId: me.character.id,
          templateId,
          createdAt: now,
          members: {
            create: [
              { characterId: me.character.id, status: "JOINED", invitedAt: now, respondedAt: now },
              ...guests.map((g) => ({
                characterId: g.id,
                status: "INVITED" as const,
                invitedAt: now,
              })),
            ],
          },
        },
      });
    });
    await this.notifier
      .groupTaskInvite(
        guests.map((g) => g.accountId),
        {
          groupTaskId: created.id,
          fromName: me.character.displayName,
          title: template.title as Localized,
        },
      )
      .catch((err: unknown) => this.logger.warn(`Davet bildirilemedi: ${String(err)}`));
    return this.overview(accountId);
  }

  /**
   * Daveti kabul eder: boş slot gerekir, oyuncu başka bir grup taskında olmamalı. Son davetli de
   * kabul edince task başlar: katılanların o anki becerileri, mensubiyetleri ve günün eventiyle ortak
   * şans ve süre kilitlenir, her üyeye kendi kazancı ve kaybıyla bir task kaydı açılır.
   */
  async join(accountId: string, groupTaskId: string): Promise<GroupTasksOverview> {
    const me = await this.me(accountId);
    const today = await this.dailyEvents.today();
    const now = this.clock.now();
    const started = await this.db.$transaction(async (tx) => {
      const group = await this.lockGroup(tx, groupTaskId);
      const member = group?.members.find((m) => m.characterId === me.character.id);
      if (!group || group.status !== "LOBBY" || member?.status !== "INVITED") {
        throw notFound("GROUP_TASK_NOT_FOUND");
      }
      const creator = group.members.find((m) => m.characterId === group.creatorId) as Member;
      if (!(await this.friends.areFriends(accountId, creator.character.accountId))) {
        throw conflict("NOT_FRIENDS");
      }
      if (!group.template.stages.includes(me.stage)) throw conflict("TEMPLATE_STAGE_OTHER");
      await this.lockCharacter(tx, me.character.id);
      if (await this.inGroupTask(tx, me.character.id)) throw conflict("ALREADY_IN_GROUP_TASK");
      if (await slotsFull(tx, me.character.id)) throw conflict("SLOTS_FULL");
      await this.setMember(tx, group.id, me.character.id, "JOINED");
      const waiting = group.members.filter(
        (m) => m.status === "INVITED" && m.characterId !== me.character.id,
      );
      if (waiting.length > 0) return null;

      const joined = group.members.filter((m) => m.status !== "DECLINED" && m.status !== "LEFT");
      const states = await Promise.all(joined.map((m) => this.state(m.character)));
      const plan = this.plan(group.template, states, eventEffects(today.event));
      const endsAt = new Date(now.getTime() + plan.durationMs);
      if (!finishesWithinSeason(me.season, endsAt)) throw conflict("SEASON_ENDING");

      const title = group.template.title as Localized;
      let creatorRun = "";
      for (const state of states) {
        const own = plan.members.get(state.character.id) as {
          rewards: PointAmounts;
          losses: PointAmounts;
        };
        const run = await tx.taskRun.create({
          data: {
            characterId: state.character.id,
            templateId: group.templateId,
            categories: categoriesOf(group.template),
            difficulty: group.template.difficulty,
            title: fillTitle(title, state.groups),
            skills: (group.template.skills as Localized | null) ?? Prisma.DbNull,
            successPct: plan.successPct,
            rewards: own.rewards,
            losses: own.losses,
            dailyEventId: today.event.id,
            groupTaskId: group.id,
            startedAt: now,
            endsAt,
          },
        });
        if (state.character.id === group.creatorId) creatorRun = run.id;
      }
      await tx.groupTask.update({
        where: { id: group.id },
        data: {
          status: "STARTED",
          startedAt: now,
          // Uyum artık şansı etkilemez (T48); sütun şemada zorunlu olduğu için 0 yazılır.
          harmonyPct: 0,
          successPct: plan.successPct,
        },
      });
      for (const state of states) {
        const characterId = state.character.id;
        const running = await tx.taskRun.count({ where: { characterId, collectedAt: null } });
        await recordQuestEvent(
          tx,
          characterId,
          {
            kind: "taskStarted",
            categories: categoriesOf(group.template),
            difficulty: group.template.difficulty,
            running,
            hour: gameHour(now),
          },
          now,
        );
        await recordQuestEvent(tx, characterId, { kind: "groupTaskJoined" }, now);
      }
      return {
        runId: creatorRun,
        endsAt,
        title,
        accountIds: joined.map((m) => m.character.accountId),
      };
    });
    if (started) {
      // Tek iş yeter: işlenen kayıt tüm grubun zarını atar. Kuyruğa eklenemezse kurtarma bitirir.
      await this.jobs
        .schedule(taskResolveJob({ id: started.runId, endsAt: started.endsAt }))
        .catch((err: unknown) => {
          this.logger.warn(`Bitiş işi kuyruğa eklenemedi: ${started.runId} (${String(err)})`);
        });
      await this.notify(started.accountIds, {
        groupTaskId,
        status: "STARTED",
        title: started.title,
        byName: null,
      });
    }
    return this.overview(accountId);
  }

  /** Daveti reddeder: herkes kabul etmedikçe task başlamayacağı için grup taskı iptal olur. */
  async decline(accountId: string, groupTaskId: string): Promise<GroupTasksOverview> {
    return this.cancel(accountId, groupTaskId, "INVITED", "DECLINED");
  }

  /** Katılan biri (kuran dahil) başlamadan vazgeçer: grup taskı iptal olur, slotlar boşalır. */
  async leave(accountId: string, groupTaskId: string): Promise<GroupTasksOverview> {
    return this.cancel(accountId, groupTaskId, "JOINED", "LEFT");
  }

  private async cancel(
    accountId: string,
    groupTaskId: string,
    from: "INVITED" | "JOINED",
    to: "DECLINED" | "LEFT",
  ): Promise<GroupTasksOverview> {
    const me = await this.me(accountId);
    const cancelled = await this.db.$transaction(async (tx) => {
      const group = await this.lockGroup(tx, groupTaskId);
      const member = group?.members.find((m) => m.characterId === me.character.id);
      if (!group || group.status !== "LOBBY" || member?.status !== from) {
        throw notFound("GROUP_TASK_NOT_FOUND");
      }
      await this.setMember(tx, group.id, me.character.id, to);
      await tx.groupTask.update({ where: { id: group.id }, data: { status: "CANCELLED" } });
      return group;
    });
    await this.notify(
      cancelled.members
        .filter((m) => m.characterId !== me.character.id && m.status !== "DECLINED")
        .map((m) => m.character.accountId),
      {
        groupTaskId,
        status: "CANCELLED",
        title: cancelled.template.title as Localized,
        byName: me.character.displayName,
      },
    );
    return this.overview(accountId);
  }

  private async notify(accountIds: string[], event: GroupTaskUpdateEvent): Promise<void> {
    await this.notifier
      .groupTaskUpdate(accountIds, event)
      .catch((err: unknown) => this.logger.warn(`Grup taskı bildirilemedi: ${String(err)}`));
  }

  /** Katılan üyelerle ortak şans, süre ve her üyenin kendi kazancı ile kaybı. */
  private plan(template: TaskTemplate, states: MemberState[], effects: DailyEffect[]) {
    const categories = categoriesOf(template);
    const memberSkills = states.map((s) => s.skills);
    const shared = previewGroupTask({
      difficulty: template.difficulty,
      categories,
      memberSkills,
      dailyEffects: effects,
    });
    // Kazanç ve kayıp da tüm katılımcıların ortalama becerileriyle hesaplanır (T48).
    const averaged = groupSkillBonuses(categories[0], averageSkills(memberSkills, categories[0]));
    const members = new Map(
      states.map((s) => [
        s.character.id,
        this.own(template, s.stage, s.character.profession, averaged, effects),
      ]),
    );
    const durationMs = taskDurationMs(
      this.config.fastTasks,
      template.difficulty,
      shared.durationMs,
      TASK_DIFFICULTY[template.difficulty].hours * 3_600_000,
    );
    return { ...shared, durationMs, members };
  }

  /** Üyenin kendi kazancı ve kaybı: kendi dönemi ve mesleği, ortalama beceriler, günün eventi. */
  private own(
    template: TaskTemplate,
    stage: LifeStage,
    profession: Profession | null,
    skillsOverride: SkillBonuses,
    effects: DailyEffect[],
  ) {
    const categories = categoriesOf(template);
    return previewTask({
      difficulty: template.difficulty,
      categories,
      rewards: groupRewards(
        templateRewards({
          categories,
          difficulty: template.difficulty,
          happiness: template.happiness,
        }),
      ),
      stage,
      profession,
      skills: [],
      skillsOverride,
      kind: "group",
      dailyEffects: effects,
    });
  }

  private templateView(
    me: MemberState,
    template: TaskTemplate,
    effects: DailyEffect[],
  ): GroupTemplateView {
    const categories = categoriesOf(template);
    const solo = previewGroupTask({
      difficulty: template.difficulty,
      categories,
      memberSkills: [me.skills],
      dailyEffects: effects,
    });
    const own = this.own(
      template,
      me.stage,
      me.character.profession,
      groupSkillBonuses(categories[0], solo.skills),
      effects,
    );
    return {
      templateId: template.id,
      stages: template.stages,
      title: template.title as Localized,
      categories: categoriesOf(template),
      difficulty: template.difficulty,
      durationMs: taskDurationMs(
        this.config.fastTasks,
        template.difficulty,
        solo.durationMs,
        TASK_DIFFICULTY[template.difficulty].hours * 3_600_000,
      ),
      successPct: solo.successPct,
      rewards: own.rewards,
      losses: own.losses,
    };
  }

  private async lobbyView(
    group: Lobby,
    viewerCharacterId: string,
    effects: DailyEffect[],
  ): Promise<LobbyView> {
    const joined = group.members.filter((m) => m.status === "JOINED");
    const states = await Promise.all(joined.map((m) => this.state(m.character)));
    const plan = this.plan(group.template, states, effects);
    const own = plan.members.get(viewerCharacterId) as {
      rewards: PointAmounts;
      losses: PointAmounts;
    };
    const creator = group.members.find((m) => m.characterId === group.creatorId) as Member;
    return {
      id: group.id,
      templateId: group.templateId,
      title: group.template.title as Localized,
      categories: categoriesOf(group.template),
      difficulty: group.template.difficulty,
      creatorName: creator.character.displayName,
      // Davetler aynı anda yazıldığı için sıra: önce kuran, sonra ada göre.
      members: [...group.members]
        .sort(
          (a, b) =>
            Number(b.characterId === group.creatorId) - Number(a.characterId === group.creatorId) ||
            a.character.displayName.localeCompare(b.character.displayName),
        )
        .map((m) => ({
          playerId: m.character.accountId,
          name: m.character.displayName,
          avatarId: m.character.avatarId,
          status: m.status,
          isCreator: m.characterId === group.creatorId,
        })),
      preview: {
        durationMs: plan.durationMs,
        successPct: plan.successPct,
        skillBonusPct: plan.skills.successPct,
        rewards: own.rewards,
        losses: own.losses,
      },
    };
  }

  private async currentLobby(characterId: string): Promise<Lobby | null> {
    return this.db.groupTask.findFirst({
      where: { status: "LOBBY", members: { some: { characterId, status: "JOINED" } } },
      include: {
        template: true,
        members: { include: { character: true }, orderBy: { invitedAt: "asc" } },
      },
    });
  }

  /** Bekleyen grup taskına katılmış ya da grup taskı sürüyor veya toplanmamış. */
  private async inGroupTask(tx: Prisma.TransactionClient, characterId: string): Promise<boolean> {
    const [lobbies, runs] = await Promise.all([
      tx.groupTaskMember.count({
        where: { characterId, status: "JOINED", groupTask: { status: "LOBBY" } },
      }),
      tx.taskRun.count({ where: { characterId, groupTaskId: { not: null }, collectedAt: null } }),
    ]);
    return lobbies + runs > 0;
  }

  /** Arkadaşlar ve davet edilip edilemeyecekleri (oyunda mı, boş slotu var mı, grup taskında mı). */
  private async friendViews(accountId: string): Promise<GroupFriendView[]> {
    const { friends } = await this.friends.overview(accountId);
    return Promise.all(
      friends.map(async (f): Promise<GroupFriendView> => {
        const base = { playerId: f.playerId, name: f.name };
        let character: Character;
        try {
          character = await this.playing(f.playerId);
        } catch {
          return { ...base, stage: null, busy: "NOT_PLAYING" };
        }
        const { stage } = await playerState(this.db, character, this.clock.now());
        const busy = (await this.inGroupTask(this.db, character.id))
          ? "IN_GROUP_TASK"
          : (await slotsFull(this.db, character.id))
            ? "SLOTS_FULL"
            : null;
        return { ...base, stage, busy };
      }),
    );
  }

  private async lockGroup(tx: Prisma.TransactionClient, id: string): Promise<Lobby | null> {
    await tx.$executeRaw`SELECT 1 FROM group_tasks WHERE id = ${id}::uuid FOR UPDATE`;
    return tx.groupTask.findUnique({
      where: { id },
      include: {
        template: true,
        members: { include: { character: true }, orderBy: { invitedAt: "asc" } },
      },
    });
  }

  /** Karakter kilitlenir: slot ve "tek grup taskı" kontrolü normal task başlatmayla çakışmaz. */
  private async lockCharacter(tx: Prisma.TransactionClient, id: string): Promise<void> {
    await tx.$executeRaw`SELECT 1 FROM characters WHERE id = ${id}::uuid FOR UPDATE`;
  }

  private setMember(
    tx: Prisma.TransactionClient,
    groupTaskId: string,
    characterId: string,
    status: GroupTaskMember["status"],
  ) {
    return tx.groupTaskMember.update({
      where: { groupTaskId_characterId: { groupTaskId, characterId } },
      data: { status, respondedAt: this.clock.now() },
    });
  }

  /** Grup taskı yapabilen oyuncu: meslek seçmiş (gerekiyorsa) ve başlangıç puanını dağıtmış. */
  private async me(accountId: string): Promise<MemberState & { season: { endsAt: Date } }> {
    const { character, season } = await this.characters.characterForTaskStart(accountId);
    if (!character.startingPointsAt) throw conflict("START_PENDING");
    return { ...(await this.state(character)), season };
  }

  /** Davet edilen arkadaşın bu sezonki karakteri; oyuna başlamamışsa davet edilemez. */
  private async playing(accountId: string): Promise<Character> {
    try {
      const { character } = await this.characters.characterForTaskStart(accountId);
      if (character.startingPointsAt) return character;
    } catch {
      // Karakteri yok ya da meslek seçmesi gerekiyor.
    }
    throw conflict("PARTNER_NOT_PLAYING");
  }

  private async state(character: Character): Promise<MemberState> {
    return { character, ...(await playerState(this.db, character, this.clock.now())) };
  }

  private async effects(): Promise<DailyEffect[]> {
    return eventEffects((await this.dailyEvents.today()).event);
  }
}
