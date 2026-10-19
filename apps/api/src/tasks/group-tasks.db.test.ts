import "reflect-metadata";
import type { INestApplication } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import { loadCatalog } from "@hayattasim/content";
import type { GroupTaskInviteEvent } from "@hayattasim/shared";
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
    isLeader: boolean;
    members: { name: string; status: string; isLeader: boolean }[];
    preview: { successPct: number; harmonyPct: number; skillBonusPct: number; rewards: object };
    canStart: boolean;
  } | null;
  invites: { id: string; fromName: string; joined: number }[];
  slots: { used: number; total: number };
};

describe.skipIf(!url)("grup taskları (görev 6.5)", () => {
  const db = new Database({ adapter: new PrismaPg({ connectionString: url }) });
  const clock = new FakeClock();
  const scheduled: ScheduledJob[] = [];
  const jobs = { schedule: async (job: ScheduledJob) => void scheduled.push(job) };
  const finished: { accountId: string; event: TaskFinishedEvent }[] = [];
  const invites: { accountIds: readonly string[]; event: GroupTaskInviteEvent }[] = [];
  const notifier = {
    taskFinished: async (accountId: string, event: TaskFinishedEvent) => {
      finished.push({ accountId, event });
    },
    chatMessage: async () => {},
    tradeOffer: async () => {},
    groupTaskInvite: async (accountIds: readonly string[], event: GroupTaskInviteEvent) => {
      invites.push({ accountIds, event });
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
              useValue: loadConfig({ DATABASE_URL: url, REDIS_URL: "redis://unused" }),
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
    await http().post("/characters").set(auth(token)).send({ name, avatarId: "owl" }).expect(201);
    await http()
      .post("/skills/start")
      .set(auth(token))
      .send({ physical: 2000, mental: 0, financial: 0 })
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

  /** Ada kurar, Can ve Ece arkadaşı; Ada ikisini "group-picnic" (çocukluk, Fiziksel, kolay) için çağırır. */
  async function trio() {
    const ada = await player("Ada");
    const can = await player("Can");
    const ece = await player("Ece");
    await befriend(ada, can);
    await befriend(ada, ece);
    return { ada, can, ece };
  }

  it("kurma, davet, katılma ve başlatma; zar bir kez atılır, herkes kendi kaydını toplar", async () => {
    const { ada, can, ece } = await trio();
    const templates = (await overview(ada)).templates;
    expect(templates.map((t) => t.templateId)).toContain("group-picnic");
    expect(templates.every((t) => t.templateId.startsWith("group-"))).toBe(true);

    const created = (await create(ada, "group-picnic", [can, ece]).expect(200)).body as Overview;
    expect(created.slots.used).toBe(1);
    expect(created.lobby).toMatchObject({ isLeader: true, canStart: false });
    expect(created.lobby?.members.map((m) => [m.name, m.status])).toEqual([
      ["Ada", "JOINED"],
      ["Can", "INVITED"],
      ["Ece", "INVITED"],
    ]);
    expect(invites).toHaveLength(1);
    expect([...invites[0]!.accountIds].sort()).toEqual([can.id, ece.id].sort());
    expect(invites[0]!.event.fromName).toBe("Ada");

    const canView = await overview(can);
    expect(canView.invites).toMatchObject([{ fromName: "Ada", joined: 1 }]);
    const id = canView.invites[0]!.id;
    const joined = (await action(can, id, "join").expect(200)).body as Overview;
    expect(joined.slots.used).toBe(1);
    expect(joined.lobby).toMatchObject({ isLeader: false, canStart: false });
    // Ana ekranda bekleyen grup taskı bir slot tutar.
    const waiting = (await http().get("/tasks/active").set(auth(can.token)).expect(200)).body;
    expect(waiting).toMatchObject({
      runs: [],
      lobby: { id, joined: ["Ada", "Can"] },
      slots: { used: 1, total: 3 },
    });

    // Can başlatamaz; Ada başlatır, Ece'nin cevapsız daveti düşer.
    expect((await action(can, id, "start").expect(409)).body.code).toBe("NOT_LEADER");
    const lobby = (await overview(ada)).lobby!;
    expect(lobby.canStart).toBe(true);
    // Kolay temel %75; beceri ve mensubiyet yok.
    expect(lobby.preview).toMatchObject({ successPct: 75, harmonyPct: 0, skillBonusPct: 0 });
    const started = (await action(ada, id, "start").expect(200)).body as Overview;
    expect(started.lobby).toBeNull();
    expect(started.slots.used).toBe(1);
    expect((await overview(ece)).invites).toEqual([]);
    expect(scheduled).toHaveLength(1);

    const active = (await http().get("/tasks/active").set(auth(can.token)).expect(200)).body;
    expect(active.runs).toHaveLength(1);
    expect(active.runs[0]).toMatchObject({
      templateId: "group-picnic",
      successPct: 75,
      status: "RUNNING",
      group: { members: expect.arrayContaining(["Ada", "Can"]) },
    });

    // Bitiş: tek iş iki kaydı da bitirir, ikisine aynı zar.
    clock.set(new Date(Date.parse(active.runs[0].endsAt) + 1000).toISOString());
    const runId = (scheduled[0]!.data as { runId: string }).runId;
    await resolver.process({ runId });
    const runs = await db.taskRun.findMany({ where: { templateId: "group-picnic" } });
    expect(runs).toHaveLength(2);
    expect(new Set(runs.map((r) => r.status)).size).toBe(1);
    expect(new Set(runs.map((r) => r.roll)).size).toBe(1);
    expect(runs[0]!.status).not.toBe("RUNNING");
    expect(finished.map((f) => f.accountId).sort()).toEqual([ada.id, can.id].sort());
    const group = await db.groupTask.findUniqueOrThrow({ where: { id } });
    expect(group.roll).toBe(runs[0]!.roll);

    // Kurtarma diğer kaydı işlese de zar yeniden atılmaz.
    const other = runs.find((r) => r.id !== runId)!;
    await resolver.process({ runId: other.id });
    expect((await db.taskRun.findUniqueOrThrow({ where: { id: other.id } })).roll).toBe(group.roll);
    expect(finished).toHaveLength(2);
  });

  it("şans: üyelerin beceri bonuslarının ortalaması ve uyum bonusu eklenir", async () => {
    const { ada, can } = await trio();
    // Ada Güç S1 (+5 Fiziksel şans), Can yok: ortalama 2,5 → 3.
    const adaCharacter = await characterOf(ada);
    await db.skillUnlock.create({
      data: { characterId: adaCharacter.id, branch: "strength", level: 1, unlockedAt: clock.now() },
    });
    const { lobby } = (await create(ada, "group-picnic", [can]).expect(200)).body as Overview;
    await action(can, lobby!.id, "join").expect(200);
    const preview = (await overview(ada)).lobby!.preview;
    expect(preview).toMatchObject({ skillBonusPct: 3, harmonyPct: 0, successPct: 78 });
  });

  it("kurallar: yalnızca arkadaşlar, en fazla 4 kişi, en az 2 kişiyle başlar", async () => {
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

    const { lobby } = (await create(ada, "group-picnic", [can]).expect(200)).body as Overview;
    expect((await action(ada, lobby!.id, "start").expect(409)).body.code).toBe("GROUP_TOO_SMALL");
    // Aynı anda tek bekleyen grup taskı.
    expect((await create(ada, "group-picnic", [ece]).expect(409)).body.code).toBe(
      "ALREADY_IN_GROUP_TASK",
    );
  });

  it("katılmak boş slot ister; ayrılma ve iptal slotu boşaltır", async () => {
    const { ada, can } = await trio();
    const { lobby } = (await create(ada, "group-picnic", [can]).expect(200)).body as Overview;
    // Can'ın 3 slotu dolu.
    const canCharacter = await characterOf(can);
    for (let i = 0; i < 3; i++) {
      await db.taskRun.create({
        data: {
          characterId: canCharacter.id,
          templateId: "group-picnic",
          categories: ["physical"],
          difficulty: "easy",
          title: { tr: "x", en: "x" },
          successPct: 75,
          rewards: {},
          losses: {},
          startedAt: clock.now(),
          endsAt: new Date(clock.now().getTime() + 3_600_000),
        },
      });
    }
    expect((await action(can, lobby!.id, "join").expect(409)).body.code).toBe("SLOTS_FULL");
    await db.taskRun.deleteMany({ where: { characterId: canCharacter.id } });
    await action(can, lobby!.id, "join").expect(200);
    expect((await overview(can)).slots.used).toBe(1);

    // Bekleyen grup taskı normal task slotunu da tutar.
    expect((await action(can, lobby!.id, "leave").expect(200)).body.slots.used).toBe(0);
    expect((await overview(ada)).lobby?.members.find((m) => m.name === "Can")).toBeUndefined();

    // Kuran ayrılırsa grup taskı iptal olur.
    const cancelled = (await action(ada, lobby!.id, "leave").expect(200)).body as Overview;
    expect(cancelled.lobby).toBeNull();
    expect(cancelled.slots.used).toBe(0);
    expect((await overview(can)).invites).toEqual([]);
  });

  it("daveti reddetmek", async () => {
    const { ada, can } = await trio();
    const { lobby } = (await create(ada, "group-picnic", [can]).expect(200)).body as Overview;
    await action(can, lobby!.id, "decline").expect(200);
    expect((await overview(can)).invites).toEqual([]);
    expect((await overview(ada)).lobby?.members.find((m) => m.name === "Can")?.status).toBe(
      "DECLINED",
    );
    await action(can, lobby!.id, "join").expect(404);
  });

  it("aynı anda işlenen iki kayıt tek zar atar", async () => {
    const { ada, can } = await trio();
    const { lobby } = (await create(ada, "group-picnic", [can]).expect(200)).body as Overview;
    await action(can, lobby!.id, "join").expect(200);
    await action(ada, lobby!.id, "start").expect(200);
    const runs = await db.taskRun.findMany({ where: { groupTaskId: lobby!.id } });
    clock.set(new Date(runs[0]!.endsAt.getTime() + 1000).toISOString());
    await Promise.all(runs.map((r) => resolver.process({ runId: r.id })));
    const after = await db.taskRun.findMany({ where: { groupTaskId: lobby!.id } });
    expect(new Set(after.map((r) => r.roll)).size).toBe(1);
    expect(after.every((r) => r.status !== "RUNNING")).toBe(true);
    expect(finished).toHaveLength(2);
  });
});
