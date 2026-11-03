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
import { CoinsModule } from "./coins.module.js";

// Coin, satın almalar ve süre kısaltma; gerçek veritabanıyla. DATABASE_URL_TEST yoksa atlanır.
const url = process.env.DATABASE_URL_TEST;

type Overview = {
  coins: number;
  taskSlots: number;
  nextTaskSlotPrice: number | null;
  friendSlots: number;
  nextFriendSlotPrice: number | null;
  tradeTaxFree: boolean;
  tradeTaxFreePrice: number | null;
  history: { delta: number; reason: string; balanceAfter: number }[];
};

describe.skipIf(!url)("coin ve satın almalar (görev 7.1)", () => {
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
    const email = `co${accounts}@example.com`;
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
  const coins = async (p: Player) =>
    (await http().get("/coins").set(auth(p.token)).expect(200)).body as Overview;
  const buy = (p: Player, what: "task-slot" | "friend-slot") =>
    http().post(`/coins/${what}`).set(auth(p.token));
  const buyTax = (p: Player) => http().post("/coins/trade-tax-free").set(auth(p.token));
  async function startTask(p: Player, category = "physical") {
    const res = await http()
      .get(`/tasks/candidates?category=${category}&difficulty=easy`)
      .set(auth(p.token))
      .expect(200);
    const started = await http()
      .post("/tasks/start")
      .set(auth(p.token))
      .send({
        category,
        difficulty: "easy",
        templateId: res.body.candidates[0].templateId,
      })
      .expect(201);
    return started.body.run as { id: string; endsAt: string; rewards: { physical: number } };
  }

  it("task slotu ve arkadaş yeri satın alma; bakiye yetmezse ya da hak bittiyse 409", async () => {
    const poor = await player(0);
    expect(await coins(poor)).toMatchObject({
      coins: 0,
      taskSlots: 3,
      nextTaskSlotPrice: 5000,
      friendSlots: 4,
      tradeTaxFree: false,
      tradeTaxFreePrice: 5000,
      nextFriendSlotPrice: 1000,
      history: [],
    });
    expect((await buy(poor, "task-slot").expect(409)).body.code).toBe("NOT_ENOUGH_COINS");

    const rich = await player(11200);
    const first = (await buy(rich, "task-slot").expect(200)).body as Overview;
    expect(first).toMatchObject({ coins: 6200, taskSlots: 4, nextTaskSlotPrice: 5000 });
    expect(first.history).toEqual([
      { ...first.history[0], delta: -5000, reason: "task_slot", balanceAfter: 6200 },
    ]);
    // Ana ekrandaki slot sayısı da artar.
    const active = (await http().get("/tasks/active").set(auth(rich.token)).expect(200)).body;
    expect(active.slots).toEqual({ used: 0, total: 4 });

    expect((await buy(rich, "task-slot").expect(200)).body).toMatchObject({
      coins: 1200,
      taskSlots: 5,
      nextTaskSlotPrice: null,
    });
    expect((await buy(rich, "task-slot").expect(409)).body.code).toBe("MAX_TASK_SLOTS");

    expect((await buy(rich, "friend-slot").expect(200)).body).toMatchObject({
      coins: 200,
      friendSlots: 5,
      nextFriendSlotPrice: 1000,
    });
    expect((await buy(rich, "friend-slot").expect(409)).body.code).toBe("NOT_ENOUGH_COINS");
    const after = await coins(rich);
    expect(after.history.map((h) => h.reason)).toEqual(["friend_slot", "task_slot", "task_slot"]);
  });

  it("takas vergisini sıfırla: 5000 coin, bir kez; yetmezse 409", async () => {
    const poor = await player(4999);
    expect((await buyTax(poor).expect(409)).body.code).toBe("NOT_ENOUGH_COINS");
    const rich = await player(5000);
    expect((await buyTax(rich).expect(200)).body).toMatchObject({
      coins: 0,
      tradeTaxFree: true,
      tradeTaxFreePrice: null,
    });
    expect((await buyTax(rich).expect(409)).body.code).toBe("ALREADY_TAX_FREE");
    expect((await coins(rich)).history.map((h) => h.reason)).toEqual(["trade_tax_free"]);
  });

  it("aynı anda iki satın alma bakiyeyi iki kez harcamaz", async () => {
    const p = await player(5000);
    const results = await Promise.all([buy(p, "task-slot"), buy(p, "task-slot")]);
    expect(results.map((r) => r.status).sort()).toEqual([200, 409]);
    expect(await coins(p)).toMatchObject({ coins: 0, taskSlots: 4 });
  });

  it("4. slotla 4 task aynı anda çalışır", async () => {
    const p = await player(5000);
    // Aynı kategoriden aynı anda tek task (T69): çocuklukta 3 kategori var, 4. task doğrudan eklenir.
    for (const category of ["physical", "mental", "financial"]) await startTask(p, category);
    await buy(p, "task-slot").expect(200);
    const character = await db.character.findFirstOrThrow({ where: { accountId: p.id } });
    const template = await db.taskTemplate.findFirstOrThrow({ where: { kind: "normal" } });
    await db.taskRun.create({
      data: {
        characterId: character.id,
        templateId: template.id,
        categories: ["physical"],
        difficulty: "easy",
        title: { tr: "Deneme", en: "Test" },
        successPct: 50,
        rewards: { physical: 60 },
        losses: { physical: 30 },
        startedAt: clock.now(),
        endsAt: new Date(clock.now().getTime() + 2 * 3_600_000),
      },
    });
    const active = (await http().get("/tasks/active").set(auth(p.token)).expect(200)).body;
    expect(active.slots).toEqual({ used: 4, total: 4 });
  });

  it("süre kısaltma: kalan saat aşağı yuvarlanır, saati 10 coin; task zarsız başarılı biter", async () => {
    const p = await player(100);
    const run = await startTask(p);
    // Başarı şansı %0 olsa da hızlandırılan task başarılıdır.
    await db.taskRun.update({ where: { id: run.id }, data: { successPct: 0 } });
    // Oyun 4 kat hızlı: gerçek 51 dk = oyun ölçeğinde 3 sa 24 dk → 3 saat → 30 coin.
    await db.taskRun.update({
      where: { id: run.id },
      data: {
        startedAt: new Date(clock.now().getTime() - 10 * 60_000),
        endsAt: new Date(clock.now().getTime() + 51 * 60_000),
      },
    });
    const res = (await http().post(`/tasks/${run.id}/speed-up`).set(auth(p.token)).expect(200))
      .body;
    expect(res).toMatchObject({
      cost: 30,
      coins: 70,
      run: {
        id: run.id,
        status: "SUCCEEDED",
        spedUp: true,
        result: { physical: run.rewards.physical },
      },
    });
    expect(res.run.endsAt).toBe(clock.now().toISOString());
    expect(cancelled.map((j) => (j.data as { runId: string }).runId)).toEqual([run.id]);
    expect((await coins(p)).history[0]).toMatchObject({ delta: -30, reason: "speed_up" });
    const saved = await db.taskRun.findUniqueOrThrow({ where: { id: run.id } });
    expect(saved).toMatchObject({ roll: null, status: "SUCCEEDED" });

    // Bitmiş task bir daha kısaltılamaz; geç gelen bitiş işi bir şey değiştirmez; Topla ile alınır.
    expect(
      (await http().post(`/tasks/${run.id}/speed-up`).set(auth(p.token)).expect(409)).body.code,
    ).toBe("TASK_FINISHED");
    await resolver.process({ runId: run.id });
    expect(await db.taskRun.findUniqueOrThrow({ where: { id: run.id } })).toMatchObject({
      roll: null,
      status: "SUCCEEDED",
    });
    const collected = await http().post(`/tasks/${run.id}/collect`).set(auth(p.token)).expect(200);
    expect(collected.body.run.collected).toMatchObject({ physical: run.rewards.physical });
  });

  it("süre kısaltma: 1 oyun saatinden az (gerçek 15 dk) kaldıysa hemen bitirilemez", async () => {
    const p = await player(100);
    const run = await startTask(p);
    await db.taskRun.update({
      where: { id: run.id },
      data: {
        startedAt: new Date(clock.now().getTime() - 20 * 60_000),
        endsAt: new Date(clock.now().getTime() + 14 * 60_000),
      },
    });
    const res = (await http().post(`/tasks/${run.id}/speed-up`).set(auth(p.token)).expect(409))
      .body;
    expect(res.code).toBe("SPEED_UP_UNDER_HOUR");
    expect((await coins(p)).history).toEqual([]);
    expect((await db.taskRun.findUniqueOrThrow({ where: { id: run.id } })).status).toBe("RUNNING");
  });

  it("süre kısaltma: gerçek 15 dakika kalan task 1 oyun saatidir, 10 coinle biter", async () => {
    const p = await player(100);
    const run = await startTask(p);
    await db.taskRun.update({
      where: { id: run.id },
      data: {
        startedAt: new Date(clock.now().getTime() - 15 * 60_000),
        endsAt: new Date(clock.now().getTime() + 15 * 60_000),
      },
    });
    const res = (await http().post(`/tasks/${run.id}/speed-up`).set(auth(p.token)).expect(200))
      .body;
    expect(res).toMatchObject({ cost: 10, coins: 90 });
  });

  it("süre kısaltma: coin yetmezse ya da grup taskıysa 409", async () => {
    const p = await player(5);
    const run = await startTask(p);
    // Süreler 4 kat kısa (30 dk); hızlandırma için gerçek 1 saatten fazla kalmalı.
    await db.taskRun.update({
      where: { id: run.id },
      data: { endsAt: new Date(clock.now().getTime() + 3 * 3_600_000 + 60_000) },
    });
    expect(
      (await http().post(`/tasks/${run.id}/speed-up`).set(auth(p.token)).expect(409)).body.code,
    ).toBe("NOT_ENOUGH_COINS");
    const unchanged = await db.taskRun.findUniqueOrThrow({ where: { id: run.id } });
    expect(unchanged.endsAt.toISOString()).toBe(
      new Date(clock.now().getTime() + 3 * 3_600_000 + 60_000).toISOString(),
    );

    const character = await db.character.findFirstOrThrow({ where: { accountId: p.id } });
    const group = await db.groupTask.create({
      data: {
        creatorId: character.id,
        templateId: "group-picnic",
        status: "STARTED",
        createdAt: clock.now(),
        startedAt: clock.now(),
        harmonyPct: 0,
        successPct: 75,
      },
    });
    await db.taskRun.update({ where: { id: run.id }, data: { groupTaskId: group.id } });
    await db.account.update({ where: { id: p.id }, data: { coins: 1000 } });
    expect(
      (await http().post(`/tasks/${run.id}/speed-up`).set(auth(p.token)).expect(409)).body.code,
    ).toBe("GROUP_TASK_NO_SPEED_UP");
    expect((await coins(p)).coins).toBe(1000);
  });
});
