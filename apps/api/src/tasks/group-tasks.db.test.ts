import "reflect-metadata";
import type { INestApplication } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import { loadCatalog } from "@hayattasim/content";
import type { GroupTaskInviteEvent, GroupTaskUpdateEvent } from "@hayattasim/shared";
import { PrismaPg } from "@prisma/adapter-pg";
import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { AuthModule } from "../auth/auth.module.js";
import { CharactersModule } from "../characters/characters.module.js";
import { Clock, FakeClock } from "../clock/clock.js";
import { loadConfig } from "../config.js";
import { seedCatalog } from "../content/seed-catalog.js";
import { DailyEventsService } from "../events/daily-events.service.js";
import type { DailyEvent } from "../generated/prisma/client.js";
import { Database } from "../infra/infra.module.js";
import { JobsService } from "../jobs/jobs.module.js";
import type { ScheduledJob } from "../jobs/jobs.js";
import { Notifier, type TaskFinishedEvent } from "../realtime/realtime.js";
import { SkillsModule } from "../skills/skills.module.js";
import { APP_CONFIG } from "../tokens.js";
import { TaskResolveHandler } from "./task-resolve.handler.js";
import { TasksModule } from "./tasks.module.js";

// Grup tasklarını gerçek veritabanı ve gerçek katalogla dener. DATABASE_URL_TEST yoksa atlanır.
const url = process.env.DATABASE_URL_TEST;

type Overview = {
  templates: { templateId: string; difficulty: string; successPct: number; rewards: object }[];
  lobby: {
    id: string;
    creatorName: string;
    members: { name: string; status: string; isCreator: boolean }[];
    preview: { successPct: number; skillBonusPct: number; rewards: object };
  } | null;
  invites: { id: string; fromName: string; joined: number; size: number; others: string[] }[];
  friends: { name: string; stage: string | null; busy: string | null }[];
  inGroupTask: boolean;
  slots: { used: number; total: number };
};

describe.skipIf(!url)("grup taskları (görev 6.5)", () => {
  const db = new Database({ adapter: new PrismaPg({ connectionString: url }) });
  const clock = new FakeClock();
  const scheduled: ScheduledJob[] = [];
  const jobs = { schedule: async (job: ScheduledJob) => void scheduled.push(job) };
  const finished: { accountId: string; event: TaskFinishedEvent }[] = [];
  const invites: { accountIds: readonly string[]; event: GroupTaskInviteEvent }[] = [];
  const updates: { accountIds: readonly string[]; event: GroupTaskUpdateEvent }[] = [];
  const notifier = {
    taskFinished: async (accountId: string, event: TaskFinishedEvent) => {
      finished.push({ accountId, event });
    },
    chatMessage: async () => {},
    tradeOffer: async () => {},
    groupTaskInvite: async (accountIds: readonly string[], event: GroupTaskInviteEvent) => {
      invites.push({ accountIds, event });
    },
    groupTaskUpdate: async (accountIds: readonly string[], event: GroupTaskUpdateEvent) => {
      updates.push({ accountIds, event });
    },
  };
  const resolver = new TaskResolveHandler(db, clock, notifier);
  const dailyEvents = {
    today: async () => ({
      date: clock.today(),
      event: (await db.dailyEvent.findUniqueOrThrow({
        where: { id: "daily-quiet-day" },
      })) as DailyEvent,
    }),
  };
  let app: INestApplication;
  const http = () => request(app.getHttpServer());

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [
        {
          module: class TestInfraModule {},
          global: true,
          providers: [
            { provide: Database, useValue: db },
            { provide: Clock, useValue: clock },
            { provide: JobsService, useValue: jobs },
            {
              provide: APP_CONFIG,
              useValue: loadConfig({
                DATABASE_URL: url,
                REDIS_URL: "redis://unused",
                RATE_LIMIT: "off",
                RARE_TASKS: "off",
              }),
            },
          ],
          exports: [Database, Clock, JobsService, APP_CONFIG],
        },
        AuthModule,
        CharactersModule,
        SkillsModule,
        TasksModule,
      ],
    })
      .overrideProvider(DailyEventsService)
      .useValue(dailyEvents)
      .overrideProvider(Notifier)
      .useValue(notifier)
      .compile();
    app = moduleRef.createNestApplication();
    await app.init();
    await db.$executeRaw`TRUNCATE task_templates, daily_events, personal_events, identity_groups CASCADE`;
    await seedCatalog(db, loadCatalog(), new Date("2026-10-18T00:00:00Z"));
  });

  beforeEach(async () => {
    clock.set("2026-10-18T10:00:00Z"); // karakterler bugün doğar: çocukluk
    scheduled.length = 0;
    finished.length = 0;
    invites.length = 0;
    updates.length = 0;
    await db.$executeRaw`TRUNCATE sessions, characters, seasons, accounts CASCADE`;
  });

  afterAll(async () => {
    await app?.close();
    await db.$disconnect();
  });

  let accounts = 0;
  type Player = { token: string; id: string; email: string; name: string };
  async function player(name: string): Promise<Player> {
    accounts += 1;
    const email = `gt${accounts}@example.com`;
    const res = await http()
      .post("/auth/register")
      .send({
        firstName: "Gizli",
        lastName: "Soyad",
        email,
        password: "gizli-sifre-123",
        ageConfirmed: true,
      })
      .expect(201);
    const token = res.body.accessToken as string;
    await http()
      .post("/characters")
      .set(auth(token))
      .send({ name, avatarId: "owl", gender: "male", skinTone: "tone3" })
      .expect(201);
    await http()
      .post("/skills/start")
      .set(auth(token))
      .send({ physical: 1500, mental: 0, financial: 0 })
      .expect(200);
    const account = await db.account.findUniqueOrThrow({ where: { email } });
    return { token, id: account.id, email, name };
  }
  const auth = (token: string) => ({ Authorization: `Bearer ${token}` });
  async function befriend(a: Player, b: Player) {
    await http().post("/friends/requests").set(auth(a.token)).send({ name: b.name }).expect(200);
    const incoming = (await http().get("/friends").set(auth(b.token)).expect(200)).body.incoming;
    const request = incoming.find((r: { player: { name: string } }) => r.player.name === a.name);
    await http().post(`/friends/requests/${request.id}/accept`).set(auth(b.token)).expect(200);
  }
  const overview = async (p: Player) =>
    (await http().get("/group-tasks").set(auth(p.token)).expect(200)).body as Overview;
  const create = (p: Player, templateId: string, guests: Player[]) =>
    http()
      .post("/group-tasks")
      .set(auth(p.token))
      .send({ templateId, playerIds: guests.map((g) => g.id) });
  const action = (p: Player, id: string, verb: string) =>
    http().post(`/group-tasks/${id}/${verb}`).set(auth(p.token));
  const characterOf = (p: Player) => db.character.findFirstOrThrow({ where: { accountId: p.id } });
  /** Oyuncunun 3 slotunu normal tasklarla doldurur. */
  async function fillSlots(p: Player) {
    const character = await characterOf(p);
    for (let i = 0; i < 3; i++) {
      await db.taskRun.create({
        data: {
          characterId: character.id,
          templateId: "group-picnic",
          categories: ["physical"],
          difficulty: "easy",
          title: { tr: "x", en: "x" },
          successPct: 65,
          rewards: {},
          losses: {},
          startedAt: clock.now(),
          endsAt: new Date(clock.now().getTime() + 3_600_000),
        },
      });
    }
    return character;
  }

  /** Ada kurar, Can ve Ece arkadaşı; Ada ikisini "group-picnic" (çocukluk, Fiziksel, kolay) için çağırır. */
  async function trio() {
    const ada = await player("Ada");
    const can = await player("Can");
    const ece = await player("Ece");
    await befriend(ada, can);
    await befriend(ada, ece);
    return { ada, can, ece };
  }

  it("davet edilenlerin hepsi kabul edince kendiliğinden başlar; zar bir kez atılır", async () => {
    const { ada, can, ece } = await trio();
    const templates = (await overview(ada)).templates;
    expect(templates.map((t) => t.templateId)).toContain("group-picnic");
    expect(templates.every((t) => t.templateId.startsWith("group-"))).toBe(true);
    // Grup kazancı sıradan taskın iki katıdır (T68): çocuklukta Kolay Fiziksel ★ 100 ÷ 4 = 25, mutluluk 20 ÷ 4 = 5.
    expect(templates.find((t) => t.templateId === "group-picnic")?.rewards).toEqual({
      physical: 25,
      happiness: 5,
    });

    const created = (await create(ada, "group-picnic", [can, ece]).expect(200)).body as Overview;
    expect(created.slots.used).toBe(1);
    expect(created.inGroupTask).toBe(true);
    expect(created.lobby?.creatorName).toBe("Ada");
    expect(created.lobby?.members.map((m) => [m.name, m.status])).toEqual([
      ["Ada", "JOINED"],
      ["Can", "INVITED"],
      ["Ece", "INVITED"],
    ]);
    expect(invites).toHaveLength(1);
    expect([...invites[0]!.accountIds].sort()).toEqual([can.id, ece.id].sort());
    expect(invites[0]!.event.fromName).toBe("Ada");

    const canView = await overview(can);
    expect(canView.invites).toMatchObject([
      { fromName: "Ada", joined: 1, size: 3, others: ["Ece"] },
    ]);
    const id = canView.invites[0]!.id;
    const joined = (await action(can, id, "join").expect(200)).body as Overview;
    expect(joined.slots.used).toBe(1);
    expect(joined.lobby?.members.map((m) => m.status)).toEqual(["JOINED", "JOINED", "INVITED"]);
    expect(scheduled).toHaveLength(0);
    // Ana ekranda bekleyen grup taskı bir slot tutar.
    const waiting = (await http().get("/tasks/active").set(auth(can.token)).expect(200)).body;
    expect(waiting).toMatchObject({
      runs: [],
      lobby: { id, joined: ["Ada", "Can"] },
      slots: { used: 1, total: 3 },
    });
    // Kolay temel %65; beceri yok.
    expect((await overview(ada)).lobby!.preview).toMatchObject({
      successPct: 65,
      skillBonusPct: 0,
    });

    // Son davetli kabul edince task başlar, herkese bildirilir.
    const started = (await action(ece, id, "join").expect(200)).body as Overview;
    expect(started.lobby).toBeNull();
    expect(started.slots.used).toBe(1);
    expect(scheduled).toHaveLength(1);
    expect(updates).toHaveLength(1);
    expect(updates[0]!.event).toMatchObject({ groupTaskId: id, status: "STARTED" });
    expect([...updates[0]!.accountIds].sort()).toEqual([ada.id, can.id, ece.id].sort());

    const active = (await http().get("/tasks/active").set(auth(can.token)).expect(200)).body;
    expect(active.runs).toHaveLength(1);
    expect(active.runs[0]).toMatchObject({
      templateId: "group-picnic",
      successPct: 65,
      status: "RUNNING",
      rewards: { physical: 25, happiness: 5 },
      group: { members: expect.arrayContaining(["Ada", "Can", "Ece"]) },
    });
    // Grup taskı sürerken ikinci bir grup taskı kurulamaz.
    expect((await create(ada, "group-picnic", [can]).expect(409)).body.code).toBe(
      "ALREADY_IN_GROUP_TASK",
    );

    // Bitiş: tek iş üç kaydı da bitirir, hepsine aynı zar.
    clock.set(new Date(Date.parse(active.runs[0].endsAt) + 1000).toISOString());
    const runId = (scheduled[0]!.data as { runId: string }).runId;
    await resolver.process({ runId });
    const runs = await db.taskRun.findMany({ where: { templateId: "group-picnic" } });
    expect(runs).toHaveLength(3);
    expect(new Set(runs.map((r) => r.status)).size).toBe(1);
    expect(new Set(runs.map((r) => r.roll)).size).toBe(1);
    expect(runs[0]!.status).not.toBe("RUNNING");
    expect(finished.map((f) => f.accountId).sort()).toEqual([ada.id, can.id, ece.id].sort());
    const group = await db.groupTask.findUniqueOrThrow({ where: { id } });
    expect(group.roll).toBe(runs[0]!.roll);

    // Kurtarma diğer kaydı işlese de zar yeniden atılmaz.
    const other = runs.find((r) => r.id !== runId)!;
    await resolver.process({ runId: other.id });
    expect((await db.taskRun.findUniqueOrThrow({ where: { id: other.id } })).roll).toBe(group.roll);
    expect(finished).toHaveLength(3);
  });

  it("şans: üyelerin beceri bonuslarının ortalaması eklenir, uyum bonusu yok", async () => {
    const { ada, can } = await trio();
    // Ada Güç S1 (+5 Fiziksel şans), Can yok: ortalama 2,5 → 3.
    const adaCharacter = await characterOf(ada);
    await db.skillUnlock.create({
      data: { characterId: adaCharacter.id, branch: "strength", level: 1, unlockedAt: clock.now() },
    });
    const { lobby } = (await create(ada, "group-picnic", [can]).expect(200)).body as Overview;
    await action(can, lobby!.id, "join").expect(200);
    const group = await db.groupTask.findUniqueOrThrow({ where: { id: lobby!.id } });
    expect(group).toMatchObject({ status: "STARTED", successPct: 68 });
  });

  it("kurallar: yalnızca arkadaşlar, en fazla 4 kişi, boş slotu olan ve grup taskında olmayanlar", async () => {
    const { ada, can, ece } = await trio();
    const yabanci = await player("Ali");
    expect((await create(ada, "group-picnic", [yabanci]).expect(409)).body.code).toBe(
      "NOT_FRIENDS",
    );
    const dora = await player("Dora");
    const efe = await player("Efe");
    await befriend(ada, dora);
    await befriend(ada, efe);
    await create(ada, "group-picnic", [can, ece, dora, efe]).expect(400);
    // Yetişkinlik şablonu çocuklukta kurulamaz.
    expect((await create(ada, "group-morning-run", [can]).expect(404)).body.code).toBe(
      "TEMPLATE_NOT_FOUND",
    );

    // Slotu dolu arkadaş davet edilemez; listede görünür.
    await fillSlots(dora);
    expect((await create(ada, "group-picnic", [dora]).expect(409)).body.code).toBe(
      "PARTNER_SLOTS_FULL",
    );
    // Bekleyen grup taskında olan arkadaş da davet edilemez.
    await befriend(efe, can);
    await create(efe, "group-picnic", [can]).expect(200);
    expect((await create(ada, "group-picnic", [efe]).expect(409)).body.code).toBe(
      "PARTNER_IN_GROUP_TASK",
    );
    const friends = (await overview(ada)).friends;
    expect(friends.map((f) => [f.name, f.busy]).sort()).toEqual([
      ["Can", null],
      ["Dora", "SLOTS_FULL"],
      ["Ece", null],
      ["Efe", "IN_GROUP_TASK"],
    ]);
    expect(friends.every((f) => f.stage === "childhood")).toBe(true);

    // Aynı anda tek grup taskı.
    await create(ada, "group-picnic", [ece]).expect(200);
    expect((await create(ada, "group-picnic", [can]).expect(409)).body.code).toBe(
      "ALREADY_IN_GROUP_TASK",
    );
    // Can'a yalnızca Efe'nin daveti ulaştı.
    const invitesOfCan = (await overview(can)).invites;
    expect(invitesOfCan).toHaveLength(1);
  });

  it("katılmak boş slot ister; vazgeçen olursa grup taskı iptal olur", async () => {
    const { ada, can, ece } = await trio();
    const { lobby } = (await create(ada, "group-picnic", [can, ece]).expect(200)).body as Overview;
    // Davetten sonra Can'ın 3 slotu doldu.
    const canCharacter = await fillSlots(can);
    expect((await action(can, lobby!.id, "join").expect(409)).body.code).toBe("SLOTS_FULL");
    await db.taskRun.deleteMany({ where: { characterId: canCharacter.id } });
    await action(can, lobby!.id, "join").expect(200);
    expect((await overview(can)).slots.used).toBe(1);

    // Can vazgeçer: grup taskı iptal, slotlar boşalır, Ece'nin daveti düşer.
    const left = (await action(can, lobby!.id, "leave").expect(200)).body as Overview;
    expect(left.slots.used).toBe(0);
    expect(left.lobby).toBeNull();
    expect((await overview(ada)).lobby).toBeNull();
    expect((await overview(ada)).slots.used).toBe(0);
    expect((await overview(ece)).invites).toEqual([]);
    expect(updates).toHaveLength(1);
    expect(updates[0]!.event).toMatchObject({ status: "CANCELLED", byName: "Can" });
    expect([...updates[0]!.accountIds].sort()).toEqual([ada.id, ece.id].sort());
    await action(ece, lobby!.id, "join").expect(404);
  });

  it("daveti reddetmek grup taskını iptal eder", async () => {
    const { ada, can, ece } = await trio();
    const { lobby } = (await create(ada, "group-picnic", [can, ece]).expect(200)).body as Overview;
    await action(can, lobby!.id, "join").expect(200);
    await action(ece, lobby!.id, "decline").expect(200);
    expect((await overview(ece)).invites).toEqual([]);
    expect((await overview(ada)).lobby).toBeNull();
    expect((await overview(can)).slots.used).toBe(0);
    expect(updates[0]!.event).toMatchObject({ status: "CANCELLED", byName: "Ece" });
    // Kuran da vazgeçebilir.
    const again = (await create(ada, "group-picnic", [can]).expect(200)).body as Overview;
    await action(ada, again.lobby!.id, "leave").expect(200);
    expect((await overview(can)).invites).toEqual([]);
  });

  it("aynı anda işlenen iki kayıt tek zar atar", async () => {
    const { ada, can } = await trio();
    const { lobby } = (await create(ada, "group-picnic", [can]).expect(200)).body as Overview;
    await action(can, lobby!.id, "join").expect(200);
    const runs = await db.taskRun.findMany({ where: { groupTaskId: lobby!.id } });
    expect(runs).toHaveLength(2);
    clock.set(new Date(runs[0]!.endsAt.getTime() + 1000).toISOString());
    await Promise.all(runs.map((r) => resolver.process({ runId: r.id })));
    const after = await db.taskRun.findMany({ where: { groupTaskId: lobby!.id } });
    expect(new Set(after.map((r) => r.roll)).size).toBe(1);
    expect(after.every((r) => r.status !== "RUNNING")).toBe(true);
    expect(finished).toHaveLength(2);
  });
});
