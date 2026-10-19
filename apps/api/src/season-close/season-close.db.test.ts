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
import type { PointKind } from "../generated/prisma/client.js";
import { Database } from "../infra/infra.module.js";
import { SkillsModule } from "../skills/skills.module.js";
import { APP_CONFIG } from "../tokens.js";
import { LeaderboardModule } from "../leaderboard/leaderboard.module.js";
import { SeasonCloseHandler } from "./season-close.handler.js";
import { SeasonCloseModule } from "./season-close.module.js";
import { SeasonCloseService } from "./season-close.service.js";

// Sezon kapanışı ve yeni sezon (görev 7.4); gerçek veritabanıyla. DATABASE_URL_TEST yoksa atlanır.
const url = process.env.DATABASE_URL_TEST;

describe.skipIf(!url)("sezon kapanışı ve açılışı (görev 7.4)", () => {
  const db = new Database({ adapter: new PrismaPg({ connectionString: url }) });
  const clock = new FakeClock();
  let app: INestApplication;
  let close: SeasonCloseService;
  let handler: SeasonCloseHandler;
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
              useValue: loadConfig({ DATABASE_URL: url, REDIS_URL: "redis://unused" }),
            },
          ],
          exports: [Database, Clock, APP_CONFIG],
        },
        AuthModule,
        CharactersModule,
        SkillsModule,
        LeaderboardModule,
        SeasonCloseModule,
      ],
    }).compile();
    close = moduleRef.get(SeasonCloseService, { strict: false });
    handler = moduleRef.get(SeasonCloseHandler, { strict: false });
    app = moduleRef.createNestApplication();
    await app.init();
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

  let accounts = 0;
  type Player = { token: string; id: string; characterId: string; email: string };
  async function player(name: string, start = true): Promise<Player> {
    accounts += 1;
    const email = `close${accounts}@example.com`;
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
    if (start) {
      await http()
        .post("/skills/start")
        .set(auth(token))
        .send({ physical: 2000, mental: 0, financial: 0 })
        .expect(200);
    }
    const account = await db.account.findUniqueOrThrow({ where: { email } });
    const character = await db.character.findFirstOrThrow({ where: { accountId: account.id } });
    return { token, id: account.id, characterId: character.id, email };
  }
  const auth = (token: string) => ({ Authorization: `Bearer ${token}` });
  // Saat ileri alınınca 15 dakikalık erişim anahtarı geçersiz olur: yeniden giriş yapılır.
  async function login(p: Player): Promise<Player> {
    const res = await http()
      .post("/auth/login")
      .send({ email: p.email, password: "gizli-sifre-123" })
      .expect(200);
    return { ...p, token: res.body.accessToken as string };
  }
  const get = async (p: Player, path: string, status = 200) =>
    (await http().get(`/leaderboard/snapshots${path}`).set(auth(p.token)).expect(status)).body;
  async function wallets(p: Player, balances: Partial<Record<PointKind, number>>) {
    for (const [kind, balance] of Object.entries(balances)) {
      await db.pointWallet.upsert({
        where: { characterId_kind: { characterId: p.characterId, kind: kind as PointKind } },
        create: { characterId: p.characterId, kind: kind as PointKind, balance },
        update: { balance },
      });
    }
  }
  const run = (p: Player, status: "RUNNING" | "SUCCEEDED" | "FAILED", endsAt: string) =>
    db.taskRun.create({
      data: {
        characterId: p.characterId,
        templateId: "task-crawl",
        categories: ["physical"],
        difficulty: "easy",
        title: { tr: "x", en: "x" },
        successPct: 75,
        rewards: { physical: 120, happiness: 10 },
        losses: { physical: 60 },
        status,
        startedAt: new Date(new Date(endsAt).getTime() - 3_600_000),
        endsAt: new Date(endsAt),
        ...(status === "RUNNING" ? {} : { resolvedAt: new Date(endsAt), roll: 0 }),
      },
    });
  const balance = async (p: Player, kind: PointKind) =>
    (
      await db.pointWallet.findUnique({
        where: { characterId_kind: { characterId: p.characterId, kind } },
      })
    )?.balance ?? 0;

  // 1 Kasım 2026 00:00 İstanbul = 31 Ekim 21:00 UTC: Ekim sezonu biter.
  const SEASON_END = "2026-10-31T21:00:00Z";

  it("toplanmamış sonuçları ekler, süren task bitene kadar bekler, sonra son sıralamayı kaydeder", async () => {
    const ada = await player("Ada");
    const can = await player("Can");
    await wallets(ada, { physical: 1000 });
    await wallets(can, { physical: 1050 });
    await run(ada, "SUCCEEDED", "2026-10-31T20:00:00Z"); // toplanmadı: +120 Fiziksel, +10 mutluluk
    await run(can, "FAILED", "2026-10-31T20:30:00Z"); // toplanmadı: -60 Fiziksel
    const pending = await run(can, "RUNNING", SEASON_END); // sonucu henüz yazılmadı
    await db.personalEventDay.create({
      data: {
        characterId: ada.characterId,
        date: new Date("2026-10-31T00:00:00Z"),
        eventId: "personal-park-race",
        choice: 0,
        roll: 100,
        succeeded: true,
        change: { mental: 30 },
        chosenAt: new Date("2026-10-31T09:00:00Z"),
        createdAt: new Date("2026-10-31T08:00:00Z"),
      },
    });

    // Sezon bitmeden kapanmaz.
    clock.set("2026-10-31T20:59:00Z");
    expect(await close.unsettled()).toEqual([]);
    expect(await handler.overdue(clock.now())).toEqual([]);

    clock.set("2026-10-31T21:00:05Z");
    expect(await handler.overdue(clock.now())).toEqual([
      expect.objectContaining({ name: "season-close", key: "2026-10" }),
    ]);
    await handler.process();
    // Süren task yüzünden bekler: sonuçlar eklenmedi, son kayıt alınmadı.
    expect(await balance(ada, "physical")).toBe(1000);
    expect(await db.leaderboardSnapshot.count({ where: { kind: "final" } })).toBe(0);

    await db.taskRun.update({
      where: { id: pending.id },
      data: { status: "SUCCEEDED", resolvedAt: clock.now(), roll: 0 },
    });
    await handler.process();
    expect(await balance(ada, "physical")).toBe(1120);
    expect(await balance(ada, "happiness")).toBe(10);
    expect(await balance(ada, "mental")).toBe(30);
    // Can: 1050 - 60 + 120 = 1110.
    expect(await balance(can, "physical")).toBe(1110);
    expect(await db.taskRun.count({ where: { collectedAt: null } })).toBe(0);
    const season = await db.season.findUniqueOrThrow({ where: { key: "2026-10" } });
    expect(season.status).toBe("CLOSED");
    expect(season.settledAt).not.toBeNull();
    expect(await handler.overdue(clock.now())).toEqual([]);

    const final = await db.leaderboardSnapshot.findFirstOrThrow({
      where: { kind: "final", key: "2026-10" },
      include: { entries: { orderBy: { position: "asc" } } },
    });
    expect(final.takenAt.toISOString()).toBe(new Date(SEASON_END).toISOString());
    expect(final.entries.map((e) => [e.rank, e.name, e.total])).toEqual([
      [1, "Ada", 1160],
      [2, "Can", 1120], // 1110 Fiziksel + 10 mutluluk
    ]);

    // Tekrar çalışınca bir şey değişmez.
    await handler.process();
    expect(await balance(ada, "physical")).toBe(1120);
    expect(await db.leaderboardSnapshot.count({ where: { kind: "final" } })).toBe(1);
    const ledger = await db.pointLedger.count({ where: { characterId: ada.characterId } });
    await close.settle(season.id);
    expect(await db.pointLedger.count({ where: { characterId: ada.characterId } })).toBe(ledger);
  });

  it("yeni sezonda oyuncu yeni karakter açar; hesap, coin ve arkadaşlık kalır", async () => {
    const ada = await player("Ada");
    const can = await player("Can");
    await wallets(ada, { physical: 2500, happiness: 40 });
    await db.account.update({ where: { id: ada.id }, data: { coins: 120, taskSlots: 4 } });
    const [a, b] = [ada.id, can.id].sort();
    await db.friendship.create({
      data: {
        requesterId: ada.id,
        addresseeId: can.id,
        pairKey: `${a}:${b}`,
        status: "ACCEPTED",
        createdAt: clock.now(),
        acceptedAt: clock.now(),
      },
    });

    clock.set("2026-10-31T21:10:00Z");
    await handler.process();
    const next = await login(ada);
    const me = await http().get("/characters/me").set(auth(next.token)).expect(200);
    expect(me.body.character).toBeNull();
    // Aynı ad yeni sezonda yeniden alınabilir; yeni karakter sıfırdan başlar.
    const created = await http()
      .post("/characters")
      .set(auth(next.token))
      .send({ name: "Ada", avatarId: "owl" })
      .expect(201);
    expect(created.body.seasonKey).toBe("2026-11");
    expect(created.body.startingPointsPending).toBe(true);
    const fresh = await db.character.findFirstOrThrow({
      where: { accountId: ada.id, season: { key: "2026-11" } },
      include: { wallets: true },
    });
    expect(fresh.wallets).toEqual([]);
    const account = await db.account.findUniqueOrThrow({ where: { id: ada.id } });
    expect([account.coins, account.taskSlots]).toEqual([120, 4]);
    expect(await db.friendship.count({ where: { status: "ACCEPTED" } })).toBe(1);
    // Eski sezonun karakteri ve son kaydı arşivde kalır.
    expect(await db.character.count({ where: { accountId: ada.id } })).toBe(2);
    const archive = (await get(next, "")) as { kind: string; myRank: number }[];
    expect(archive.map((s) => [s.kind, s.myRank])).toEqual([
      ["final", 1],
      ["weekly", 1],
    ]);
  });
});
