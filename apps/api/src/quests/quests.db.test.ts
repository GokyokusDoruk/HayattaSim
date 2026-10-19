import "reflect-metadata";
import type { INestApplication } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import { loadCatalog } from "@hayattasim/content";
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
import { Notifier } from "../realtime/realtime.js";
import { SkillsModule } from "../skills/skills.module.js";
import { TaskResolveHandler } from "../tasks/task-resolve.handler.js";
import { TasksModule } from "../tasks/tasks.module.js";
import { APP_CONFIG } from "../tokens.js";
import { CoinsModule } from "../coins/coins.module.js";
import { QuestsModule } from "./quests.module.js";

// Günlük görevler ve giriş ödülü; gerçek veritabanıyla. DATABASE_URL_TEST yoksa atlanır.
const url = process.env.DATABASE_URL_TEST;

type Quest = {
  id: string;
  title: { tr: string };
  progress: number;
  target: number;
  completed: boolean;
};
type Overview = {
  date: string;
  loginReward: { coins: number; new: boolean };
  daily: Quest[];
  newlyCompleted: Quest[];
  coins: number;
};

describe.skipIf(!url)("günlük görevler ve giriş ödülü (görev 7.1b)", () => {
  const db = new Database({ adapter: new PrismaPg({ connectionString: url }) });
  const clock = new FakeClock();
  const scheduled: ScheduledJob[] = [];
  const cancelled: ScheduledJob[] = [];
  const jobs = {
    schedule: async (job: ScheduledJob) => void scheduled.push(job),
    cancel: async (job: ScheduledJob) => void cancelled.push(job),
  };
  const notifier = {
    taskFinished: async () => {},
    chatMessage: async () => {},
    tradeOffer: async () => {},
    groupTaskInvite: async () => {},
    groupTaskUpdate: async () => {},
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
        CoinsModule,
        QuestsModule,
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
    clock.set("2026-10-18T10:00:00Z"); // karakter bugün doğar: çocukluk
    scheduled.length = 0;
    cancelled.length = 0;
    await db.$executeRaw`TRUNCATE sessions, characters, seasons, accounts CASCADE`;
  });

  afterAll(async () => {
    await app?.close();
    await db.$disconnect();
  });

  let accounts = 0;
  type Player = { token: string; id: string };
  async function player(coins: number): Promise<Player> {
    accounts += 1;
    const email = `qu${accounts}@example.com`;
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
      .send({ name: `Ada ${accounts}`, avatarId: "owl" })
      .expect(201);
    await http()
      .post("/skills/start")
      .set(auth(token))
      .send({ physical: 2000, mental: 0, financial: 0 })
      .expect(200);
    const account = await db.account.update({ where: { email }, data: { coins } });
    return { token, id: account.id };
  }
  const auth = (token: string) => ({ Authorization: `Bearer ${token}` });
  const quests = async (p: Player) =>
    (await http().get("/quests").set(auth(p.token)).expect(200)).body as Overview;
  /** Bugünkü görevleri verilen şablonlarla değiştirir (zarı sabitlemek için). */
  async function setQuests(p: Player, templates: [string, number][]) {
    const character = await db.character.findFirstOrThrow({ where: { accountId: p.id } });
    await db.quest.deleteMany({ where: { characterId: character.id } });
    await db.quest.createMany({
      data: templates.map(([templateId, target], slot) => ({
        characterId: character.id,
        period: "daily" as const,
        periodKey: clock.today(),
        slot,
        templateId,
        target,
        coins: 5,
        createdAt: clock.now(),
      })),
    });
  }
  async function startTask(p: Player, category = "physical") {
    const res = await http()
      .get(`/tasks/candidates?category=${category}&difficulty=easy`)
      .set(auth(p.token))
      .expect(200);
    const started = await http()
      .post("/tasks/start")
      .set(auth(p.token))
      .send({ category, difficulty: "easy", templateId: res.body.candidates[0].templateId })
      .expect(201);
    return started.body.run as { id: string };
  }
  /** Taskı başarıyla bitirip toplar. */
  async function finish(p: Player, runId: string, succeed = true) {
    await db.taskRun.update({
      where: { id: runId },
      data: {
        successPct: succeed ? 100 : 0,
        startedAt: new Date(clock.now().getTime() - 2000),
        endsAt: new Date(clock.now().getTime() - 1000),
      },
    });
    await resolver.process({ runId });
    await http().post(`/tasks/${runId}/collect`).set(auth(p.token)).expect(200);
  }

  it("giriş ödülü günde bir kez 5 coin; 3 günlük görev, çocuklukta kimlik görevi yok", async () => {
    const p = await player(0);
    const first = await quests(p);
    expect(first).toMatchObject({ loginReward: { coins: 5, new: true }, coins: 5 });
    expect(first.daily).toHaveLength(3);
    expect(first.daily.every((q) => q.progress === 0 && !q.completed)).toBe(true);
    const templates = await db.quest.findMany({ select: { templateId: true } });
    for (const id of ["daily-religion", "daily-team", "daily-ideology", "daily-invest"]) {
      expect(templates.map((t) => t.templateId)).not.toContain(id);
    }
    // Aynı gün yeniden açınca ödül ve görevler değişmez.
    const again = await quests(p);
    expect(again).toMatchObject({ loginReward: { new: false }, coins: 5 });
    expect(again.daily.map((q) => q.id)).toEqual(first.daily.map((q) => q.id));
    const ledger = await db.coinLedger.findMany({ where: { accountId: p.id } });
    expect(ledger).toMatchObject([{ delta: 5, reason: "login_reward", balanceAfter: 5 }]);
  });

  it("aynı anda iki açılış tek ödül ve tek görev seti yazar", async () => {
    const p = await player(0);
    const both = await Promise.all([quests(p), quests(p)]);
    expect(both.map((o) => o.loginReward.new).sort()).toEqual([false, true]);
    expect(await db.quest.count()).toBe(3);
    expect((await db.account.findUniqueOrThrow({ where: { id: p.id } })).coins).toBe(5);
  });

  it("task başlatma ve toplama görevleri ilerletir; biten görevin coini hemen eklenir", async () => {
    clock.set("2026-10-18T06:00:00Z"); // İstanbul 09:00
    const p = await player(0);
    await quests(p);
    await setQuests(p, [
      ["daily-physical", 2],
      ["daily-morning", 1],
      ["daily-points", 100],
    ]);
    const run = await startTask(p);
    let view = await quests(p);
    expect(view.daily.map((q) => [q.progress, q.completed])).toEqual([
      [0, false],
      [1, true],
      [0, false],
    ]);
    expect(view.newlyCompleted.map((q) => q.title.tr)).toEqual([
      "Sabah 10:00'dan önce bir task başlat",
    ]);
    expect(view.coins).toBe(10); // 5 giriş + 5 görev
    // Tamamlandı kartı bir kez gösterilir.
    expect((await quests(p)).newlyCompleted).toEqual([]);

    await finish(p, run.id);
    view = await quests(p);
    // Çocuklukta Kolay Fiziksel +40.
    expect(view.daily.map((q) => q.progress)).toEqual([1, 1, 40]);
    const second = await startTask(p);
    await finish(p, second.id);
    view = await quests(p);
    expect(view.daily.map((q) => [q.progress, q.completed])).toEqual([
      [2, true],
      [1, true],
      [80, false],
    ]);
    expect(view.coins).toBe(15);
    const reasons = (await db.coinLedger.findMany({ where: { accountId: p.id } })).map(
      (l) => l.reason,
    );
    expect(reasons.sort()).toEqual(["login_reward", "quest", "quest"]);
  });

  it("başarısız task arka arkaya başarı sayacını sıfırlar, sonraki başlatma görevi bitirir", async () => {
    const p = await player(0);
    await quests(p);
    await setQuests(p, [
      ["daily-streak", 2],
      ["daily-after-failure", 1],
      ["daily-succeed", 3],
    ]);
    const a = await startTask(p);
    await finish(p, a.id);
    const b = await startTask(p);
    await finish(p, b.id, false);
    let view = await quests(p);
    expect(view.daily.map((q) => q.progress)).toEqual([0, 0, 1]);
    await startTask(p);
    view = await quests(p);
    expect(view.daily.map((q) => [q.progress, q.completed])).toEqual([
      [0, false],
      [1, true],
      [1, false],
    ]);
  });
});
