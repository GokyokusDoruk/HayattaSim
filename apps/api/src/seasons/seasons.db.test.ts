import "reflect-metadata";
import type { INestApplication } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import { PrismaPg } from "@prisma/adapter-pg";
import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { Clock, FakeClock } from "../clock/clock.js";
import { Database } from "../infra/infra.module.js";
import { SeasonsModule } from "./seasons.module.js";
import { SeasonsService } from "./seasons.service.js";

// Sezon servisini gerçek veritabanıyla dener. DATABASE_URL_TEST yoksa atlanır.
const url = process.env.DATABASE_URL_TEST;

describe.skipIf(!url)("sezon servisi", () => {
  const db = new Database({ adapter: new PrismaPg({ connectionString: url }) });
  const clock = new FakeClock();
  let app: INestApplication;
  let seasons: SeasonsService;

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
        SeasonsModule,
      ],
    }).compile();
    app = moduleRef.createNestApplication();
    await app.init();
    seasons = app.get(SeasonsService);
  });

  beforeEach(async () => {
    clock.set("2026-10-18T10:00:00Z");
    await db.$executeRaw`TRUNCATE sessions, characters, seasons, accounts CASCADE`;
  });

  afterAll(async () => {
    await app?.close();
    await db.$disconnect();
  });

  it("ilk çağrıda bu haftanın sezonunu İstanbul sınırlarıyla oluşturur, sonra aynısını döner", async () => {
    const first = await seasons.current();
    expect(first).toMatchObject({
      key: "2026-10-12",
      status: "ACTIVE",
      startsAt: new Date("2026-10-11T21:00:00Z"),
      endsAt: new Date("2026-10-18T21:00:00Z"),
      closedAt: null,
    });
    clock.set("2026-10-14T10:00:00Z"); // aynı hafta
    expect((await seasons.current()).id).toBe(first.id);
    expect(await db.season.count()).toBe(1);
  });

  it("İstanbul gece yarısında yeni sezona geçer ve eskisini kapatır", async () => {
    clock.set("2026-10-18T20:59:59Z"); // İstanbul pazar 23:59:59
    const first = await seasons.current();
    expect(first.key).toBe("2026-10-12");

    clock.set("2026-10-18T21:00:00Z"); // İstanbul pazartesi 00:00
    const next = await seasons.current();
    expect(next.key).toBe("2026-10-19");
    expect(next.status).toBe("ACTIVE");

    const closed = await db.season.findUniqueOrThrow({ where: { id: first.id } });
    expect(closed.status).toBe("CLOSED");
    expect(closed.closedAt).toEqual(new Date("2026-10-18T21:00:00Z"));
    expect(await db.season.count({ where: { status: "ACTIVE" } })).toBe(1);
  });

  it("aynı anda gelen istekler tek sezon oluşturur", async () => {
    const results = await Promise.all(Array.from({ length: 8 }, () => seasons.current()));
    expect(new Set(results.map((s) => s.id)).size).toBe(1);
    expect(await db.season.count()).toBe(1);
  });

  it("GET /seasons/current sezonu ve sunucu saatini döner", async () => {
    const res = await request(app.getHttpServer()).get("/seasons/current").expect(200);
    expect(res.body).toEqual({
      key: "2026-10-12",
      startsAt: "2026-10-11T21:00:00.000Z",
      endsAt: "2026-10-18T21:00:00.000Z",
      serverTime: "2026-10-18T10:00:00.000Z",
    });
  });
});
