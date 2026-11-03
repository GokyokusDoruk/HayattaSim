import "reflect-metadata";
import type { INestApplication } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import { loadCatalog } from "@hayattasim/content";
import { PrismaPg } from "@prisma/adapter-pg";
import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { Clock, FakeClock } from "../clock/clock.js";
import { loadConfig } from "../config.js";
import { seedCatalog } from "../content/seed-catalog.js";
import type { DailyEvent } from "../generated/prisma/client.js";
import { Database } from "../infra/infra.module.js";
import { SkillsModule } from "../skills/skills.module.js";
import { APP_CONFIG } from "../tokens.js";
import { DailyEventsService } from "./daily-events.service.js";
import { PersonalEventsModule } from "./personal-events.module.js";

// Sunucu zarı testte seçilebilsin: `forcedRoll` doluyken 10000'lik zar o sayıyı verir.
let forcedRoll: number | null = null;
vi.mock("node:crypto", async (importOriginal) => {
  const real = await importOriginal<typeof import("node:crypto")>();
  return {
    ...real,
    randomInt: (...args: unknown[]) =>
      forcedRoll !== null && args.length === 1 && args[0] === 10_000
        ? forcedRoll
        : (real.randomInt as (...a: unknown[]) => number)(...args),
  };
});

// Seçimli eventi gerçek veritabanı ve gerçek katalogla dener. DATABASE_URL_TEST yoksa atlanır.
const url = process.env.DATABASE_URL_TEST;
const DAY_MS = 24 * 60 * 60 * 1000;

type Option = {
  kind: string;
  label: { tr: string };
  chancePct: number | null;
  success: Record<string, number>;
  failure: Record<string, number>;
  always: Record<string, number>;
};
type View = {
  id: string;
  date: string;
  eventId: string;
  options: Option[];
  isNew: boolean;
  result: {
    choice: number;
    succeeded: boolean | null;
    change: Record<string, number>;
    collected: Record<string, number> | null;
  } | null;
};

describe.skipIf(!url)("kişisel seçimli event (görev 5.2)", () => {
  const db = new Database({ adapter: new PrismaPg({ connectionString: url }) });
  const clock = new FakeClock();
  // Günün ortak eventi sabitlenir; varsayılan seçimli eventlere etkisi olmayan bir event.
  let dailyEventId = "daily-downpour";
  const dailyEvents = {
    today: async () => ({
      date: clock.today(),
      event: (await db.dailyEvent.findUniqueOrThrow({ where: { id: dailyEventId } })) as DailyEvent,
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
          exports: [Database, Clock, APP_CONFIG],
        },
        SkillsModule,
        PersonalEventsModule,
      ],
    })
      .overrideProvider(DailyEventsService)
      .useValue(dailyEvents)
      .compile();
    app = moduleRef.createNestApplication();
    await app.init();
    await db.$executeRaw`TRUNCATE task_templates, daily_events, personal_events, identity_groups CASCADE`;
    await seedCatalog(db, loadCatalog(), new Date("2026-10-19T00:00:00Z"));
  });

  beforeEach(async () => {
    clock.set("2026-10-19T10:00:00Z"); // pazartesi, karakter bugün doğar: 1. gün, çocukluk
    forcedRoll = null;
    dailyEventId = "daily-downpour";
    await db.$executeRaw`TRUNCATE sessions, characters, seasons, accounts CASCADE`;
  });

  afterAll(async () => {
    await app?.close();
    await db.$disconnect();
  });

  let accounts = 0;
  async function player(distribute = true): Promise<{ email: string; token: string }> {
    accounts += 1;
    const email = `pe${accounts}@example.com`;
    const res = await http()
      .post("/auth/register")
      .send({
        firstName: "Ada",
        lastName: "Yılmaz",
        email,
        password: "gizli-sifre-123",
        ageConfirmed: true,
      })
      .expect(201);
    const token = res.body.accessToken as string;
    await http()
      .post("/characters")
      .set("Authorization", `Bearer ${token}`)
      .send({ name: `Seçen ${accounts}`, avatarId: "fox", gender: "male", skinTone: "tone3" })
      .expect(201);
    if (distribute) {
      await http()
        .post("/skills/start")
        .set("Authorization", `Bearer ${token}`)
        .send({ physical: 750, mental: 750, financial: 0 })
        .expect(200);
    }
    return { email, token };
  }
  const login = async (email: string) =>
    (await http().post("/auth/login").send({ email, password: "gizli-sifre-123" }).expect(200)).body
      .accessToken as string;
  const today = (token: string) =>
    http().get("/events/personal/today").set("Authorization", `Bearer ${token}`);
  const choose = (token: string, id: string, choice: number) =>
    http()
      .post(`/events/personal/${id}/choose`)
      .set("Authorization", `Bearer ${token}`)
      .send({ choice });
  const collect = (token: string, id: string) =>
    http().post(`/events/personal/${id}/collect`).set("Authorization", `Bearer ${token}`);
  const balance = async (kind: "physical" | "mental" | "financial" | "happiness") =>
    (await db.pointWallet.findFirst({ where: { kind } }))?.balance ?? 0;
  /** Bugünün eventini katalogdaki belli bir evente sabitler. */
  async function pin(token: string, eventId: string): Promise<View> {
    const view = (await today(token).expect(200)).body.event as View;
    await db.personalEventDay.update({ where: { id: view.id }, data: { eventId } });
    return (await today(token).expect(200)).body.event as View;
  }

  it("günde bir event, çocukluk eventlerinden; gün içinde aynı kalır", async () => {
    const { token } = await player();
    const first = (await today(token).expect(200)).body.event as View;
    expect(first.date).toBe("2026-10-19");
    const event = await db.personalEvent.findUniqueOrThrow({ where: { id: first.eventId } });
    expect(event.stages).toContain("childhood");
    expect(first.options).toHaveLength(2);
    clock.advance(10 * 60_000);
    expect(((await today(token).expect(200)).body.event as View).id).toBe(first.id);
    expect(await db.personalEventDay.count()).toBe(1);
  });

  it("Ç1 güvenli seçenek: kesin +33 Zihinsel Topla ile gelir; ikinci seçim ve ikinci Topla 409", async () => {
    const { token } = await player();
    const view = await pin(token, "personal-park-race");
    expect(view.options.map((o) => [o.kind, o.chancePct])).toEqual([
      ["risky", 50],
      ["safe", null],
    ]);
    await collect(token, view.id).expect(409, /NOT_CHOSEN/);
    const res = await choose(token, view.id, 1).expect(200);
    expect(res.body.event.result).toEqual({
      choice: 1,
      succeeded: null,
      change: { mental: 33 },
      collected: null,
    });
    expect(await balance("mental")).toBe(750); // seçmek puan vermez
    await choose(token, view.id, 0).expect(409, /ALREADY_CHOSEN/);
    const collected = await collect(token, view.id).expect(200);
    expect(collected.body.event.result.collected).toEqual({ mental: 33 });
    expect(await balance("mental")).toBe(783);
    await collect(token, view.id).expect(409, /ALREADY_COLLECTED/);
    expect(((await today(token).expect(200)).body.event as View).result?.collected).toEqual({
      mental: 33,
    });
  });

  it("riskli seçenek: zar şanstan küçükse +120, değilse −60 (bakiyeden fazlası düşülmez)", async () => {
    const { token } = await player();
    let view = await pin(token, "personal-park-race");
    forcedRoll = 4999; // %49,99 < %50 → başarılı
    let res = await choose(token, view.id, 0).expect(200);
    expect(res.body.event.result).toMatchObject({
      choice: 0,
      succeeded: true,
      change: { physical: 120 },
    });
    await collect(token, view.id).expect(200);
    expect(await balance("physical")).toBe(870);
    const ledger = await db.pointLedger.findMany({ where: { reason: "personal_event" } });
    expect(ledger.map((l) => [l.kind, l.delta, l.idempotencyKey])).toEqual([
      ["physical", 120, `personal-event:${view.id}:physical`],
    ]);

    clock.advance(DAY_MS);
    const fresh = await login((await db.account.findFirstOrThrow()).email);
    view = await pin(fresh, "personal-park-race");
    await db.pointWallet.updateMany({ where: { kind: "physical" }, data: { balance: 40 } });
    forcedRoll = 5000; // %50,00 → başarısız
    res = await choose(fresh, view.id, 0).expect(200);
    expect(res.body.event.result).toMatchObject({
      choice: 0,
      succeeded: false,
      change: { physical: -60 },
    });
    res = await collect(fresh, view.id).expect(200);
    expect(res.body.event.result.collected).toEqual({ physical: -40 });
    expect(await balance("physical")).toBe(0);
  });

  it("aynı anda iki seçim ya da iki Topla: biri uygulanır, diğeri 409", async () => {
    const { token } = await player();
    const view = await pin(token, "personal-park-race");
    const chosen = await Promise.all([choose(token, view.id, 1), choose(token, view.id, 1)]);
    expect(chosen.map((r) => r.status).sort()).toEqual([200, 409]);
    const collected = await Promise.all([collect(token, view.id), collect(token, view.id)]);
    expect(collected.map((r) => r.status).sort()).toEqual([200, 409]);
    expect(await balance("mental")).toBe(783);
  });

  it("seçilmiş sonuç gece yarısından sonra da toplanabilir", async () => {
    const { email, token } = await player();
    const view = await pin(token, "personal-park-race");
    await choose(token, view.id, 1).expect(200);
    clock.set("2026-10-19T21:30:00Z"); // İstanbul 20 Ekim 00:30
    const fresh = await login(email);
    await collect(fresh, view.id).expect(200);
    expect(await balance("mental")).toBe(783);
  });

  it("toplanmamış dünkü sonuç, yeni günün eventi gelirken kendiliğinden toplanır", async () => {
    const { email, token } = await player();
    const view = await pin(token, "personal-park-race");
    await choose(token, view.id, 1).expect(200);
    clock.set("2026-10-19T21:30:00Z");
    const fresh = await login(email);
    const next = (await today(fresh).expect(200)).body.event as View;
    expect(next.date).toBe("2026-10-20");
    expect(await balance("mental")).toBe(783);
    await collect(fresh, view.id).expect(409, /ALREADY_COLLECTED/);
  });

  it("gece yarısından sonraki ilk açılışta event yeni olarak gelir", async () => {
    const { email, token } = await player();
    expect(((await today(token).expect(200)).body.event as View).isNew).toBe(true);
    expect(((await today(token).expect(200)).body.event as View).isNew).toBe(false);
    clock.set("2026-10-19T21:00:00Z");
    const fresh = await login(email);
    expect(((await today(fresh).expect(200)).body.event as View).isNew).toBe(true);
    expect(((await today(fresh).expect(200)).body.event as View).isNew).toBe(false);
  });

  it("gece yarısı hak yanar: dünkü event seçilemez, bugün yeni event gelir", async () => {
    const { email, token } = await player();
    const yesterday = (await today(token).expect(200)).body.event as View;
    clock.set("2026-10-19T21:00:00Z"); // İstanbul 20 Ekim 00:00
    const fresh = await login(email);
    await choose(fresh, yesterday.id, 0).expect(409, /EVENT_EXPIRED/);
    const next = (await today(fresh).expect(200)).body.event as View;
    expect(next.date).toBe("2026-10-20");
    expect(next.id).not.toBe(yesterday.id);
  });

  it("yetişkin Sanatçı: yalnızca herkese açık ve Sanatçı eventleri; yetişkinlik bonusu fiziksel kazanca uygulanmaz", async () => {
    const { email } = await player();
    const character = await db.character.findFirstOrThrow();
    await db.character.update({ where: { id: character.id }, data: { profession: "ARTIST" } });
    clock.set("2026-10-21T10:00:00Z"); // 3. gün, yetişkinlik
    const token = await login(email);
    // Aynı gün 30 kez yeniden seçtirilir (satır silinip): hep uygun eventlerden çıkar.
    const seen = new Set<string>();
    for (let i = 0; i < 30; i++) {
      seen.add(((await today(token).expect(200)).body.event as View).eventId);
      await db.personalEventDay.deleteMany();
    }
    const events = await db.personalEvent.findMany({ where: { id: { in: [...seen] } } });
    for (const e of events) {
      expect(e.stages).toContain("adulthood");
      expect(e.professions.every((p) => p === "ARTIST")).toBe(true);
    }

    const view = await pin(token, "personal-park-race");
    expect(view.options[0]).toMatchObject({
      success: { physical: 120 },
      failure: { physical: -60 },
    });
  });

  it("Sakin Gün: güvenli seçenekler +10 mutluluk; Festival Ayı Açılışı: riskli şans +25", async () => {
    const { token } = await player();
    dailyEventId = "daily-quiet-day";
    let view = await pin(token, "personal-park-race");
    expect(view.options[1]?.always).toEqual({ mental: 33, happiness: 10 });
    dailyEventId = "daily-festival-month";
    view = (await today(token).expect(200)).body.event as View;
    expect(view.options[0]?.chancePct).toBe(75);
    expect(view.options[1]?.always).toEqual({ mental: 33 });
  });

  it("başlangıç puanı dağıtılmadan 409 START_PENDING; 3. gün meslek yoksa PROFESSION_REQUIRED", async () => {
    const { token } = await player(false);
    await today(token).expect(409, /START_PENDING/);
    const second = await player();
    clock.set("2026-10-21T10:00:00Z");
    await today(await login(second.email)).expect(409, /PROFESSION_REQUIRED/);
  });
});
