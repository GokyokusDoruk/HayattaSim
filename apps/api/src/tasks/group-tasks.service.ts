import { ConflictException, Inject, Injectable, Logger, NotFoundException } from "@nestjs/common";
import { fillTitle, type Localized, templateRewards } from "@hayattasim/content";
import {
  type Affiliations,
  type DailyEffect,
  groupHarmonyPct,
  type PointAmounts,
  previewGroupTask,
  previewTask,
} from "@hayattasim/game-engine";
import {
  BASE_TASK_SLOTS,
  type Difficulty,
  finishesWithinSeason,
  GROUP_TASK_MAX_MEMBERS,
  type LifeStage,
  type TaskCategory,
} from "@hayattasim/shared";
import { CharactersService } from "../characters/characters.service.js";
import { type PlayerState, playerState } from "../characters/player-state.js";
import { Clock } from "../clock/clock.js";
import { DailyEventsService, eventEffects } from "../events/daily-events.service.js";
import type {
  Character,
  GroupTask,
  GroupTaskMember,
  Prisma,
  TaskTemplate,
} from "../generated/prisma/client.js";
import { Database } from "../infra/infra.module.js";
import { JobsService } from "../jobs/jobs.module.js";
import { Notifier } from "../realtime/realtime.js";
import { FriendsService } from "../social/friends.service.js";
import { type Slots, slots, usedSlots } from "./slots.js";
import { taskResolveJob } from "./task-resolve.handler.js";

/** Grup taskı şablonu: kartta oyuncunun kendi kazancı ve kaybı, ortak süre ve temel şans. */
export interface GroupTemplateView {
  templateId: string;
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
  isLeader: boolean;
}

/** Bekleyen grup taskı: şu an katılanlarla hesaplanan ortak şans ve oyuncunun kendi kazancı. */
export interface LobbyView {
  id: string;
  templateId: string;
  title: Localized;
  categories: TaskCategory[];
  difficulty: Difficulty;
  isLeader: boolean;
  leaderName: string;
  members: GroupMemberView[];
  preview: {
    durationMs: number;
    successPct: number;
    harmonyPct: number;
    skillBonusPct: number;
    harmonyBonusPct: number;
    rewards: PointAmounts;
    losses: PointAmounts;
  };
  /** Kuran en az bir arkadaşı katılınca başlatabilir. */
  canStart: boolean;
}

export interface InviteView {
  id: string;
  fromName: string;
  title: Localized;
  categories: TaskCategory[];
  difficulty: Difficulty;
  joined: number;
}

export interface GroupTasksOverview {
  templates: GroupTemplateView[];
  /** Kurduğum ya da katıldığım, henüz başlamamış grup taskı (aynı anda bir tane). */
  lobby: LobbyView | null;
  invites: InviteView[];
  slots: Slots;
}

export type GroupTaskErrorCode =
  | "START_PENDING"
  | "NOT_FRIENDS"
  | "PARTNER_NOT_PLAYING"
  | "GROUP_TOO_LARGE"
  | "GROUP_TOO_SMALL"
  | "TEMPLATE_STAGE_OTHER"
  | "ALREADY_IN_GROUP_TASK"
  | "SLOTS_FULL"
  | "SEASON_ENDING"
  | "NOT_LEADER";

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
 * Grup taskları (game-rules §10, OD-20). Kuran grup şablonunu seçip en fazla 3 arkadaşını davet
 * eder; katılan herkes (kuran dahil) bir slot tutar. Kuran en az bir arkadaşı katılınca başlatır.
 * Başlarken ortak şans (temel + üyelerin beceri bonuslarının ortalaması + uyum bonusu + günün eventi)
 * ve süre kilitlenir; her üyeye kendi bonuslarıyla kazanç ve kayıp içeren bir task kaydı açılır. Zar
 * bir kez atılır (TaskResolveHandler), herkes kendi kaydını "Topla" ile toplar.
 */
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
  ) {}

  async overview(accountId: string): Promise<GroupTasksOverview> {
    const me = await this.me(accountId);
    const effects = await this.effects();
    const [templates, lobby, invites] = await Promise.all([
      this.db.taskTemplate.findMany({
        where: { kind: "group", retiredAt: null, stages: { has: me.stage } },
        orderBy: [{ difficulty: "asc" }, { id: "asc" }],
      }),
      this.currentLobby(me.character.id),
      this.db.groupTaskMember.findMany({
        where: { characterId: me.character.id, status: "INVITED", groupTask: { status: "LOBBY" } },
        include: { groupTask: { include: { template: true, leader: true, members: true } } },
        orderBy: { invitedAt: "asc" },
      }),
    ]);
    return {
      templates: templates.map((t) => this.templateView(me, t, effects)),
      lobby: lobby ? await this.lobbyView(lobby, me.character.id, effects) : null,
      invites: invites.map(({ groupTask: g }) => ({
        id: g.id,
        fromName: g.leader.displayName,
        title: g.template.title as Localized,
        categories: categoriesOf(g.template),
        difficulty: g.template.difficulty,
        joined: g.members.filter((m) => m.status === "JOINED").length,
      })),
      slots: await slots(this.db, me.character.id),
    };
  }

  /** Grup taskı kurar ve arkadaşlarını davet eder; kuran hemen bir slot tutar. */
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
      await this.lockCharacter(tx, me.character.id);
      if (await this.inLobby(tx, me.character.id)) throw conflict("ALREADY_IN_GROUP_TASK");
      if ((await usedSlots(tx, me.character.id)) >= BASE_TASK_SLOTS) throw conflict("SLOTS_FULL");
      return tx.groupTask.create({
        data: {
          leaderId: me.character.id,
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

  /** Daveti kabul eder: boş slot gerekir, oyuncu başka bir bekleyen grup taskında olmamalı. */
  async join(accountId: string, groupTaskId: string): Promise<GroupTasksOverview> {
    const me = await this.me(accountId);
    await this.db.$transaction(async (tx) => {
      const group = await this.lockGroup(tx, groupTaskId);
      const member = group?.members.find((m) => m.characterId === me.character.id);
      if (!group || group.status !== "LOBBY" || member?.status !== "INVITED") {
        throw notFound("GROUP_TASK_NOT_FOUND");
      }
      const leader = group.members.find((m) => m.characterId === group.leaderId) as Member;
      if (!(await this.friends.areFriends(accountId, leader.character.accountId))) {
        throw conflict("NOT_FRIENDS");
      }
      if (!group.template.stages.includes(me.stage)) throw conflict("TEMPLATE_STAGE_OTHER");
      await this.lockCharacter(tx, me.character.id);
      if (await this.inLobby(tx, me.character.id)) throw conflict("ALREADY_IN_GROUP_TASK");
      if ((await usedSlots(tx, me.character.id)) >= BASE_TASK_SLOTS) throw conflict("SLOTS_FULL");
      if (group.members.filter((m) => m.status === "JOINED").length >= GROUP_TASK_MAX_MEMBERS) {
        throw conflict("GROUP_TOO_LARGE");
      }
      await this.setMember(tx, group.id, me.character.id, "JOINED");
    });
    return this.overview(accountId);
  }

  async decline(accountId: string, groupTaskId: string): Promise<GroupTasksOverview> {
    const me = await this.me(accountId);
    await this.db.$transaction(async (tx) => {
      const group = await this.lockGroup(tx, groupTaskId);
      const member = group?.members.find((m) => m.characterId === me.character.id);
      if (!group || group.status !== "LOBBY" || member?.status !== "INVITED") {
        throw notFound("GROUP_TASK_NOT_FOUND");
      }
      await this.setMember(tx, group.id, me.character.id, "DECLINED");
    });
    return this.overview(accountId);
  }

  /** Katılan üye başlamadan ayrılır, kuran vazgeçerse grup taskı iptal olur: slotlar boşalır. */
  async leave(accountId: string, groupTaskId: string): Promise<GroupTasksOverview> {
    const me = await this.me(accountId);
    await this.db.$transaction(async (tx) => {
      const group = await this.lockGroup(tx, groupTaskId);
      const member = group?.members.find((m) => m.characterId === me.character.id);
      if (!group || group.status !== "LOBBY" || member?.status !== "JOINED") {
        throw notFound("GROUP_TASK_NOT_FOUND");
      }
      if (group.leaderId === me.character.id) {
        await tx.groupTask.update({ where: { id: group.id }, data: { status: "CANCELLED" } });
      } else {
        await this.setMember(tx, group.id, me.character.id, "LEFT");
      }
    });
    return this.overview(accountId);
  }

  /**
   * Kuran başlatır. Katılanların o anki becerileri, mensubiyetleri ve günün eventiyle ortak şans ve
   * süre kilitlenir; her üyeye kendi kazancı ve kaybıyla bir task kaydı açılır. Cevap vermeyen
   * davetler düşer.
   */
  async start(accountId: string, groupTaskId: string): Promise<GroupTasksOverview> {
    const me = await this.me(accountId);
    const today = await this.dailyEvents.today();
    const effects = eventEffects(today.event);
    const now = this.clock.now();
    const leaderRunId = await this.db.$transaction(async (tx) => {
      const group = await this.lockGroup(tx, groupTaskId);
      const member = group?.members.find((m) => m.characterId === me.character.id);
      if (!group || group.status !== "LOBBY" || member?.status !== "JOINED") {
        throw notFound("GROUP_TASK_NOT_FOUND");
      }
      if (group.leaderId !== me.character.id) throw conflict("NOT_LEADER");
      const joined = group.members.filter((m) => m.status === "JOINED");
      if (joined.length < 2) throw conflict("GROUP_TOO_SMALL");
      const states = await Promise.all(joined.map((m) => this.state(m.character)));
      const plan = this.plan(group.template, states, effects);
      const endsAt = new Date(now.getTime() + plan.durationMs);
      if (!finishesWithinSeason(me.season, endsAt)) throw conflict("SEASON_ENDING");

      const title = group.template.title as Localized;
      let leaderRun = "";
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
            successPct: plan.successPct,
            rewards: own.rewards,
            losses: own.losses,
            dailyEventId: today.event.id,
            groupTaskId: group.id,
            startedAt: now,
            endsAt,
          },
        });
        if (state.character.id === group.leaderId) leaderRun = run.id;
      }
      await tx.groupTaskMember.updateMany({
        where: { groupTaskId: group.id, status: "INVITED" },
        data: { status: "LEFT", respondedAt: now },
      });
      await tx.groupTask.update({
        where: { id: group.id },
        data: {
          status: "STARTED",
          startedAt: now,
          harmonyPct: plan.harmonyPct,
          successPct: plan.successPct,
        },
      });
      return { id: leaderRun, endsAt };
    });
    // Tek iş yeter: işlenen kayıt tüm grubun zarını atar. Kuyruğa eklenemezse kurtarma bitirir.
    await this.jobs.schedule(taskResolveJob(leaderRunId)).catch((err: unknown) => {
      this.logger.warn(`Bitiş işi kuyruğa eklenemedi: ${leaderRunId.id} (${String(err)})`);
    });
    return this.overview(accountId);
  }

  /** Katılan üyelerle ortak şans, süre ve her üyenin kendi kazancı ile kaybı. */
  private plan(template: TaskTemplate, states: MemberState[], effects: DailyEffect[]) {
    const categories = categoriesOf(template);
    const harmony = groupHarmonyPct(states.map((s) => s.affiliations as Affiliations));
    const shared = previewGroupTask({
      difficulty: template.difficulty,
      categories,
      memberSkills: states.map((s) => s.skills),
      harmonyPct: harmony,
      dailyEffects: effects,
    });
    const members = new Map(
      states.map((s) => [s.character.id, this.own(template, s.stage, s.skills, effects)]),
    );
    return { ...shared, harmonyPct: harmony, members };
  }

  /** Üyenin kendi kazancı ve kaybı: kendi becerileri ve dönemi, meslek bonusu yok. */
  private own(
    template: TaskTemplate,
    stage: LifeStage,
    skills: MemberState["skills"],
    effects: DailyEffect[],
  ) {
    const categories = categoriesOf(template);
    return previewTask({
      difficulty: template.difficulty,
      categories,
      rewards: templateRewards({
        categories,
        difficulty: template.difficulty,
        happiness: template.happiness,
      }),
      stage,
      profession: null,
      skills,
      kind: "group",
      dailyEffects: effects,
    });
  }

  private templateView(
    me: MemberState,
    template: TaskTemplate,
    effects: DailyEffect[],
  ): GroupTemplateView {
    const own = this.own(template, me.stage, me.skills, effects);
    const solo = previewGroupTask({
      difficulty: template.difficulty,
      categories: categoriesOf(template),
      memberSkills: [me.skills],
      harmonyPct: 0,
      dailyEffects: effects,
    });
    return {
      templateId: template.id,
      title: template.title as Localized,
      categories: categoriesOf(template),
      difficulty: template.difficulty,
      durationMs: solo.durationMs,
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
    const leader = group.members.find((m) => m.characterId === group.leaderId) as Member;
    return {
      id: group.id,
      templateId: group.templateId,
      title: group.template.title as Localized,
      categories: categoriesOf(group.template),
      difficulty: group.template.difficulty,
      isLeader: group.leaderId === viewerCharacterId,
      leaderName: leader.character.displayName,
      members: group.members
        .filter((m) => m.status === "JOINED" || m.status === "INVITED" || m.status === "DECLINED")
        .map((m) => ({
          playerId: m.character.accountId,
          name: m.character.displayName,
          avatarId: m.character.avatarId,
          status: m.status,
          isLeader: m.characterId === group.leaderId,
        })),
      preview: {
        durationMs: plan.durationMs,
        successPct: plan.successPct,
        harmonyPct: plan.harmonyPct,
        skillBonusPct: plan.skillBonusPct,
        harmonyBonusPct: plan.harmonyBonusPct,
        rewards: own.rewards,
        losses: own.losses,
      },
      canStart: group.leaderId === viewerCharacterId && joined.length >= 2,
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

  private async inLobby(tx: Prisma.TransactionClient, characterId: string): Promise<boolean> {
    const count = await tx.groupTaskMember.count({
      where: { characterId, status: "JOINED", groupTask: { status: "LOBBY" } },
    });
    return count > 0;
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

  /** Karakter kilitlenir: slot ve "tek bekleyen grup taskı" kontrolü normal task başlatmayla çakışmaz. */
  private async lockCharacter(tx: Prisma.TransactionClient, id: string): Promise<void> {
    await tx.$executeRaw`SELECT 1 FROM characters WHERE id = ${id}::uuid FOR UPDATE`;
  }

  private setMember(
    tx: Prisma.TransactionClient,
    groupTaskId: string,
    characterId: string,
    status: "JOINED" | "DECLINED" | "LEFT",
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
