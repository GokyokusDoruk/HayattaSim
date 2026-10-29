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
import { seasonBounds } from "@hayattasim/shared";
import { LeaderboardSnapshotHandler } from "./leaderboard-snapshot.handler.js";
import { LeaderboardSnapshotsService } from "./leaderboard-snapshots.service.js";
import { LeaderboardCoreModule } from "./leaderboard-core.module.js";
import { LeaderboardModule } from "./leaderboard.module.js";

// Pazartesi ve sezon sonu sıralama kayıtları (görev 7.3); gerçek veritabanıyla. DATABASE_URL_TEST yoksa atlanır.
const url = process.env.DATABASE_URL_TEST;

type Detail = {
  id: string;
  kind: string;
  key: string;
  seasonKey: string;
  takenAt: string;
  players: number;
  myRank: number | null;
  myScore: number | null;
  entries: { rank: number; name: string; score: number; me: boolean }[];
  me: {
    rank: number;
    happiness: number;
    attributes: number;
    identity: number;
    total: number;
  } | null;
  groups: { id: string; total: number; standing: string }[];
};

describe.skipIf(!url)("sıralama kayıtları (görev 7.3)", () => {
  const db = new Database({ adapter: new PrismaPg({ connectionString: url }) });
  const clock = new FakeClock();
  let app: INestApplication;
  let snapshots: LeaderboardSnapshotsService;
  let handler: LeaderboardSnapshotHandler;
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
        AuthModule,
        CharactersModule,
        SkillsModule,
        LeaderboardModule,
        LeaderboardCoreModule,
      ],
      providers: [LeaderboardSnapshotHandler],
    }).compile();
    snapshots = moduleRef.get(LeaderboardSnapshotsService, { strict: false });
    handler = moduleRef.get(LeaderboardSnapshotHandler);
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
    const email = `snap${accounts}@example.com`;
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
    if (start) {
      await http()
        .post("/skills/start")
        .set(auth(token))
        .send({ physical: 1500, mental: 0, financial: 0 })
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
  // Pazartesi 19 Ekim 2026 00:00 İstanbul = 18 Ekim 21:00 UTC.
  const MONDAY = "2026-10-18T21:00:00Z";

  it("pazartesi 00:00 kaydı biten haftanın sıralamasını değişmez olarak arşivler", async () => {
    const ada = await player("Ada");
    const can = await player("Can");
    const ece = await player("Ece");
    await player("Başlamadı", false);
    await wallets(ada, { physical: 1000, happiness: 100 });
    await wallets(can, { physical: 900 });
    await wallets(ece, { physical: 900 });

    clock.set("2026-10-18T21:00:05Z");
    const due = await snapshots.due();
    expect(due.map((d) => [d.kind, d.key, d.takenAt.toISOString()])).toEqual([
      ["weekly", "2026-10-19", new Date(MONDAY).toISOString()],
    ]);
    expect(await handler.overdue(clock.now())).toEqual([
      expect.objectContaining({ name: "leaderboard-snapshot", key: "weekly-2026-10-19" }),
    ]);
    await handler.process();
    expect(await snapshots.due()).toEqual([]);
    expect(await handler.overdue(clock.now())).toEqual([]);

    // Kayıttan sonra puan değişse de kayıt değişmez; iş yeniden çalışınca ikinci kayıt oluşmaz.
    await wallets(can, { physical: 5000 });
    await handler.process();
    expect(await snapshots.take(due[0]!)).toBe(false);
    expect(await db.leaderboardSnapshot.count()).toBe(1);

    const canNow = await login(can);
    const list = (await get(canNow, "")) as Detail[];
    expect(list.map((s) => [s.kind, s.key, s.seasonKey, s.players, s.myRank])).toEqual([
      ["weekly", "2026-10-19", "2026-10", 3, 2],
    ]);
    const detail = (await get(canNow, `/${list[0]!.id}`)) as Detail;
    expect(detail.takenAt).toBe(new Date(MONDAY).toISOString());
    expect(detail.entries.map((e) => [e.rank, e.name, e.score, e.me])).toEqual([
      [1, "Ada", 1100, false],
      [2, "Can", 900, true],
      [2, "Ece", 900, false],
    ]);
    expect(detail.me).toEqual({
      rank: 2,
      happiness: 0,
      attributes: 900,
      identity: 0,
      total: 900,
    });
    expect(detail.groups.length).toBeGreaterThan(0);

    // Canlı sıralama güncel puanı gösterir.
    const live = await http().get("/leaderboard").set(auth(canNow.token)).expect(200);
    expect(live.body.me.total).toBe(5000);

    const id = list[0]!.id;
    await expect(
      db.leaderboardSnapshot.update({ where: { id }, data: { players: 99 } }),
    ).rejects.toThrow();
    await expect(
      db.leaderboardSnapshotEntry.updateMany({ where: { snapshotId: id }, data: { total: 1 } }),
    ).rejects.toThrow();
    await expect(
      db.leaderboardSnapshotEntry.deleteMany({ where: { snapshotId: id } }),
    ).rejects.toThrow();
  });

  it("sezon sonu kaydında cepteki kimlik puanı ×1 sayılır; ayın 1'i pazartesiyse haftalık kayıt alınmaz", async () => {
    const ada = await player("Ada");
    await wallets(ada, { physical: 1200, religion: 200 });

    // 1 Kasım 2026 pazar 00:00 İstanbul: haftalık 26 Ekim kaydı eksik; sezon sonu kaydını kapanış alır.
    clock.set("2026-10-31T21:00:01Z");
    expect((await snapshots.due()).map((d) => [d.kind, d.key])).toEqual([["weekly", "2026-10-26"]]);
    await handler.process();
    const season = await db.season.findUniqueOrThrow({ where: { key: "2026-10" } });
    expect(await snapshots.takeFinal(season)).toBe(true);
    expect(await snapshots.takeFinal(season)).toBe(false);
    const list = (await get(await login(ada), "")) as Detail[];
    // Haftalıkta cepteki 200 Din sayılmaz (1200), sezon sonunda ×1 sayılır (1400).
    expect(list.map((s) => [s.kind, s.key, s.seasonKey, s.myRank, s.myScore])).toEqual([
      ["final", "2026-10", "2026-10", 1, 1400],
      ["weekly", "2026-10-26", "2026-10", 1, 1200],
    ]);

    // 1 Şubat 2027 pazartesi: haftalık kayıt yok (yerini Ocak sezonunun son kaydı tutar).
    await db.season.create({ data: { ...seasonBounds("2027-01"), status: "CLOSED" } });
    clock.set("2027-01-31T21:00:01Z");
    expect(await snapshots.due()).toEqual([]);
    // Önceki sezonu veritabanında olmayan an için kayıt yoktur.
    clock.set("2026-12-07T21:00:01Z");
    expect(await snapshots.due()).toEqual([]);
  });

  it("bilinmeyen kayıt 404 döner", async () => {
    const ada = await player("Ada");
    const res = await get(ada, "/00000000-0000-4000-8000-000000000000", 404);
    expect(res.code).toBe("SNAPSHOT_NOT_FOUND");
    expect(await get(ada, "")).toEqual([]);
  });
});
