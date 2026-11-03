import "reflect-metadata";
import type { INestApplication } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import { loadCatalog } from "@hayattasim/content";
import { PrismaPg } from "@prisma/adapter-pg";
import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { Clock, FakeClock } from "../clock/clock.js";
import { seedCatalog } from "../content/seed-catalog.js";
import { Database } from "../infra/infra.module.js";
import { DailyEventHandler } from "./daily-event.handler.js";
import { DailyEventsModule } from "./daily-events.module.js";
import { DailyEventsService } from "./daily-events.service.js";

// Günün eventini gerçek veritabanı ve gerçek katalogla dener. DATABASE_URL_TEST yoksa atlanır.
const url = process.env.DATABASE_URL_TEST;

const DAY_MS = 24 * 60 * 60 * 1000;

describe.skipIf(!url)("ortak günlük event (görev 5.1)", () => {
  const db = new Database({ adapter: new PrismaPg({ connectionString: url }) });
  const clock = new FakeClock();
  let app: INestApplication;
  let events: DailyEventsService;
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
          ],
          exports: [Database, Clock],
        },
        DailyEventsModule,
      ],
    }).compile();
    app = moduleRef.createNestApplication();
    await app.init();
    events = app.get(DailyEventsService);
    await db.$executeRaw`TRUNCATE task_templates, daily_events, personal_events, identity_groups CASCADE`;
    await seedCatalog(db, loadCatalog(), new Date("2026-10-18T00:00:00Z"));
  });

  beforeEach(async () => {
    clock.set("2026-10-18T10:00:00Z");
    await db.$executeRaw`TRUNCATE sessions, characters, seasons, accounts CASCADE`;
  });

  afterAll(async () => {
    await app?.close();
    await db.$disconnect();
  });

  it("gün boyu aynı event; İstanbul 00:00'da (UTC 21:00) yeni gün, yeni event", async () => {
    const morning = await events.today();
    expect(morning.date).toBe("2026-10-18");
    clock.set("2026-10-18T20:59:59.999Z"); // İstanbul 23:59:59
    expect(await events.today()).toEqual(morning);

    clock.set("2026-10-18T21:00:00Z"); // İstanbul 19 Ekim 00:00
    const next = await events.today();
    expect(next.date).toBe("2026-10-19");
    expect(next.event.id).not.toBe(morning.event.id);

    // Önceki günün kaydı değişmez.
    const days = await db.dailyEventDay.findMany({ orderBy: { date: "asc" } });
    expect(days.map((d) => [d.date.toISOString().slice(0, 10), d.eventId])).toEqual([
      ["2026-10-18", morning.event.id],
      ["2026-10-19", next.event.id],
    ]);
  });

  it("aynı anda gelen istekler aynı eventi alır, gün için tek satır yazılır", async () => {
    const results = await Promise.all(Array.from({ length: 10 }, () => events.today()));
    expect(new Set(results.map((r) => r.event.id)).size).toBe(1);
    expect(await db.dailyEventDay.count()).toBe(1);
  });

  it("00:00 işi iki kez çalışsa da günün eventi değişmez", async () => {
    clock.set("2026-10-18T21:00:00Z");
    const handler = new DailyEventHandler(events);
    await handler.process();
    const first = await db.dailyEventDay.findMany();
    await handler.process();
    expect(await db.dailyEventDay.findMany()).toEqual(first);
    expect(first).toHaveLength(1);
  });

  it("bir sezonda (7 gün) hiçbir event iki kez çıkmaz; yeni sezonda yine çıkabilir", async () => {
    clock.set("2026-10-18T21:00:00Z"); // 19 Ekim pazartesi 00:00 İstanbul
    const week: string[] = [];
    for (let day = 0; day < 7; day++) {
      week.push((await events.today()).event.id);
      clock.advance(DAY_MS);
    }
    expect(new Set(week).size).toBe(7);
    const rows = await db.dailyEventDay.findMany({ include: { season: true } });
    expect(new Set(rows.map((r) => r.season.key))).toEqual(new Set(["2026-10-19"]));

    // 26 Ekim yeni sezondur: geçen hafta çıkanlar yine seçilebilir, gün yeni sezona yazılır.
    const next = await events.today();
    const row = await db.dailyEventDay.findUniqueOrThrow({
      where: { date: new Date("2026-10-26T00:00:00Z") },
      include: { season: true },
    });
    expect(row).toMatchObject({ eventId: next.event.id, season: { key: "2026-10-26" } });
  });

  it("emekliye ayrılmış event seçilmez", async () => {
    await db.dailyEvent.updateMany({
      where: { id: { not: "daily-quiet-day" } },
      data: { retiredAt: clock.now() },
    });
    try {
      expect((await events.today()).event.id).toBe("daily-quiet-day");
    } finally {
      await db.dailyEvent.updateMany({ data: { retiredAt: null } });
    }
  });

  it("GET /events/today: girişsiz; ad, etkiler ve günün bitişi", async () => {
    clock.set("2026-10-19T08:30:00Z");
    const res = await http().get("/events/today").expect(200);
    const { event } = await events.today();
    expect(res.body).toEqual({
      date: "2026-10-19",
      startsAt: "2026-10-18T21:00:00.000Z",
      endsAt: "2026-10-19T21:00:00.000Z",
      serverTime: "2026-10-19T08:30:00.000Z",
      event: {
        id: event.id,
        size: event.size,
        name: event.name,
        effects: event.effects,
        specials: event.specials,
      },
    });
  });
});
