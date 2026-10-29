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
import { periodKeys } from "./quest-progress.js";
import { QuestsModule } from "./quests.module.js";

// Günlük görevler ve giriş ödülü; gerçek veritabanıyla. DATABASE_URL_TEST yoksa atlanır.
const url = process.env.DATABASE_URL_TEST;

type Quest = {
  id: string;
  title: { tr: string };
  progress: number;
  target: number;
  coins: number;
  completed: boolean;
  collected: boolean;
};
type Overview = {
  date: string;
  loginReward: { coins: number; new: boolean };
  daily: Quest[];
  weekly: Quest[];
  seasonal: Quest[];
  weekEndsAt: string;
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
      .send({ name: `Ada ${accounts}`, avatarId: "owl", gender: "male", skinTone: "tone3" })
      .expect(201);
    await http()
      .post("/skills/start")
      .set(auth(token))
      .send({ physical: 1500, mental: 0, financial: 0 })
      .expect(200);
    const account = await db.account.update({ where: { email }, data: { coins } });
    return { token, id: account.id };
  }
  const auth = (token: string) => ({ Authorization: `Bearer ${token}` });
  const quests = async (p: Player) =>
    (await http().get("/quests").set(auth(p.token)).expect(200)).body as Overview;
  /**
   * Şu anki görevleri verilen şablonlarla değiştirir (zarı sabitlemek için); dönem şablonun adından
   * (daily-, weekly-, seasonal-) gelir. Verilmeyen dönemin görevleri ilk bakışta yeniden seçilir.
   */
  async function setQuests(p: Player, templates: [string, number][], coins = 5) {
    const character = await db.character.findFirstOrThrow({ where: { accountId: p.id } });
    await db.quest.deleteMany({ where: { characterId: character.id } });
    const keys = periodKeys(clock.now());
    await db.quest.createMany({
      data: templates.map(([templateId, target], slot) => {
        const period = templateId.split("-")[0] as "daily" | "weekly" | "seasonal";
        return {
          characterId: character.id,
          period,
          periodKey: keys[period],
          slot,
          templateId,
          target,
          coins,
          createdAt: clock.now(),
        };
      }),
    });
  }
  async function login(p: Player) {
    const account = await db.account.findUniqueOrThrow({ where: { id: p.id } });
    const res = await http()
      .post("/auth/login")
      .send({ email: account.email, password: "gizli-sifre-123" })
      .expect(200);
    p.token = res.body.accessToken as string;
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
    return started.body.run as { id: string; rewards: { physical: number } };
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
    expect(await db.quest.count()).toBe(3 + 3 + 5);
    expect((await db.account.findUniqueOrThrow({ where: { id: p.id } })).coins).toBe(5);
  });

  it("task başlatma ve toplama görevleri ilerletir; biten görevin coini Topla ile alınır", async () => {
    clock.set("2026-10-18T06:00:00Z"); // İstanbul 09:00
    const p = await player(0);
    await quests(p);
    await setQuests(p, [
      ["daily-physical", 2],
      ["daily-morning", 1],
      ["daily-points", 200],
    ]);
    const run = await startTask(p);
    let view = await quests(p);
    expect(view.daily.map((q) => [q.progress, q.completed, q.collected])).toEqual([
      [0, false, false],
      [1, true, false],
      [0, false, false],
    ]);
    expect(view.coins).toBe(5); // yalnızca giriş ödülü; görev coini toplanmadı
    const morning = view.daily[1]!;
    const collect = (id: string) => http().post(`/quests/${id}/collect`).set(auth(p.token));
    expect((await collect(view.daily[0]!.id).expect(409)).body.code).toBe("QUEST_NOT_COMPLETED");
    const collected = await collect(morning.id).expect(200);
    expect(collected.body).toMatchObject({ coins: 10, quest: { collected: true } });
    expect((await collect(morning.id).expect(409)).body.code).toBe("ALREADY_COLLECTED");

    await finish(p, run.id);
    // Başarısız task görevleri ilerletmez; kaybedilen puan da puan görevinden düşmez.
    const failed = await startTask(p);
    await finish(p, failed.id, false);
    view = await quests(p);
    // Kolay saf Fiziksel task 60 (★ ise 50) puan verir; ilk başarılı task sayılır.
    expect(view.daily.map((q) => q.progress)).toEqual([1, 1, run.rewards.physical]);
    const second = await startTask(p);
    await finish(p, second.id);
    view = await quests(p);
    expect(view.daily.map((q) => [q.progress, q.completed])).toEqual([
      [2, true],
      [1, true],
      [run.rewards.physical + second.rewards.physical, false],
    ]);
    expect(view.coins).toBe(10);
    await collect(view.daily[0]!.id).expect(200);
    const reasons = (await db.coinLedger.findMany({ where: { accountId: p.id } })).map(
      (l) => l.reason,
    );
    expect(reasons.sort()).toEqual(["login_reward", "quest", "quest"]);
  });

  it("dünden toplanmamış görevin coini ertesi gün ilk açılışta eklenir", async () => {
    const p = await player(0);
    await quests(p);
    await setQuests(p, [["daily-morning", 1]]);
    const character = await db.character.findFirstOrThrow({ where: { accountId: p.id } });
    await db.quest.updateMany({
      where: { characterId: character.id },
      data: { progress: 1, completedAt: clock.now() },
    });
    clock.set("2026-10-19T10:00:00Z");
    await http()
      .post("/auth/login")
      .send({ email: `qu${accounts}@example.com`, password: "gizli-sifre-123" })
      .expect(200)
      .then((r) => (p.token = r.body.accessToken as string));
    const both = await Promise.all([quests(p), quests(p)]);
    expect(both.every((o) => o.coins === 15)).toBe(true); // 2 giriş + 1 görev
    const old = await db.quest.findFirstOrThrow({ where: { periodKey: "2026-10-18" } });
    expect(old.collectedAt).not.toBeNull();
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

  it("haftalık 3 ve sezonluk 5 rastgele görev ilk bakışta seçilir", async () => {
    const p = await player(0);
    const view = await quests(p);
    expect(view.weekly).toHaveLength(3);
    expect(view.seasonal).toHaveLength(5);
    expect(view.weekly.every((q) => [25, 50, 75].includes(q.coins))).toBe(true);
    // 2026-10-18 pazar: hafta 2026-10-19 pazartesi 00:00 İstanbul'da biter.
    expect(view.weekEndsAt).toBe("2026-10-18T21:00:00.000Z");
    const again = await quests(p);
    expect(again.seasonal.map((q) => q.id)).toEqual(view.seasonal.map((q) => q.id));
  });

  it("günün bütün günlük görevleri bitince haftalık görev ilerler; dönem görevleri bakışta sayılır", async () => {
    clock.set("2026-10-18T06:00:00Z"); // İstanbul 09:00
    const p = await player(0);
    await quests(p);
    await setQuests(p, [
      ["daily-morning", 1],
      ["weekly-daily-all", 5],
      ["seasonal-old-age", 1],
    ]);
    await startTask(p);
    let view = await quests(p);
    expect(view.daily.map((q) => q.completed)).toEqual([true]);
    expect(view.weekly.map((q) => q.progress)).toEqual([1]);
    expect(view.seasonal.map((q) => q.progress)).toEqual([0]);
    // Karakter 25. gününde: yaşlılık.
    const character = await db.character.findFirstOrThrow({ where: { accountId: p.id } });
    await db.character.update({
      where: { id: character.id },
      data: { birthDate: new Date("2026-09-24T00:00:00Z") },
    });
    view = await quests(p);
    expect(view.seasonal.map((q) => [q.progress, q.completed])).toEqual([[1, true]]);
  });

  it("geçen haftadan toplanmamış haftalık görevin coini yeni haftada eklenir", async () => {
    const p = await player(0);
    await quests(p);
    await setQuests(p, [["weekly-trade", 2]], 20);
    const character = await db.character.findFirstOrThrow({ where: { accountId: p.id } });
    await db.quest.updateMany({
      where: { characterId: character.id },
      data: { progress: 2, completedAt: clock.now() },
    });
    expect((await quests(p)).coins).toBe(5);
    clock.set("2026-10-19T10:00:00Z"); // pazartesi: yeni hafta
    await login(p);
    const view = await quests(p);
    expect(view.coins).toBe(5 + 5 + 20);
    expect(view.weekly.every((q) => !q.completed)).toBe(true);
  });
});
