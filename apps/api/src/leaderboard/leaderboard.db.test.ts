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
import { LeaderboardModule } from "./leaderboard.module.js";

// Canlı sıralama ve profil puanı; gerçek veritabanıyla. DATABASE_URL_TEST yoksa atlanır.
const url = process.env.DATABASE_URL_TEST;

type Board = {
  players: number;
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

describe.skipIf(!url)("canlı sıralama (görev 7.2)", () => {
  const db = new Database({ adapter: new PrismaPg({ connectionString: url }) });
  const clock = new FakeClock();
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
        AuthModule,
        CharactersModule,
        SkillsModule,
        LeaderboardModule,
      ],
    }).compile();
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
  type Player = { token: string; id: string; characterId: string };
  async function player(name: string, start = true): Promise<Player> {
    accounts += 1;
    const email = `lb${accounts}@example.com`;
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
    return { token, id: account.id, characterId: character.id };
  }
  const auth = (token: string) => ({ Authorization: `Bearer ${token}` });
  const board = async (p: Player, scope?: string) =>
    (
      await http()
        .get(`/leaderboard${scope ? `?scope=${scope}` : ""}`)
        .set(auth(p.token))
        .expect(200)
    ).body as Board;
  async function wallets(p: Player, balances: Partial<Record<PointKind, number>>) {
    for (const [kind, balance] of Object.entries(balances)) {
      await db.pointWallet.upsert({
        where: { characterId_kind: { characterId: p.characterId, kind: kind as PointKind } },
        create: { characterId: p.characterId, kind: kind as PointKind, balance },
        update: { balance },
      });
    }
  }
  const invest = (p: Player, groupId: string, amount: number) =>
    db.identityInvestment.create({
      data: { characterId: p.characterId, groupId, amount, reachedAt: clock.now() },
    });

  it("profil puanı: mutluluk + özellik (meslek ×1,2) + kimlik (grup sırası); eşitler aynı sırada", async () => {
    const ada = await player("Ada");
    const can = await player("Can");
    const ece = await player("Ece");
    await player("Başlamadı", false);
    await wallets(ada, { physical: 1000, financial: 500, happiness: 100 });
    await db.character.update({
      where: { id: ada.characterId },
      data: { profession: "WHITE_COLLAR" },
    });
    await wallets(can, { physical: 1500, happiness: 0, religion: 999 }); // harcanmamış kimlik sayılmaz
    await wallets(ece, { physical: 1000 });
    // Din: Mezopotamya 300 (baskın), Anunnaki 200 (orta), Güneş 0 (sonuncu).
    await invest(ada, "identity-mesopotamian-root", 300);
    await invest(ece, "identity-anunnaki-path", 200);

    const view = await board(ada);
    // Ada: 100 + 1000 + 500 × 1,2 + 300 × 1,2 = 2060. Can: 1500. Ece: 1000 + 200 = 1200.
    expect(view.players).toBe(3);
    expect(view.entries.map((e) => [e.rank, e.name, e.score, e.me])).toEqual([
      [1, "Ada", 2060, true],
      [2, "Can", 1500, false],
      [3, "Ece", 1200, false],
    ]);
    expect(view.me).toEqual({
      rank: 1,
      happiness: 100,
      attributes: 1600,
      identity: 360,
      total: 2060,
    });
    const religion = Object.fromEntries(
      view.groups
        .filter(
          (g) =>
            g.id.startsWith("identity-") &&
            [
              "identity-mesopotamian-root",
              "identity-anunnaki-path",
              "identity-solar-mysticism",
            ].includes(g.id),
        )
        .map((g) => [g.id, [g.total, g.standing]]),
    );
    expect(religion).toEqual({
      "identity-mesopotamian-root": [300, "first"],
      "identity-anunnaki-path": [200, "middle"],
      "identity-solar-mysticism": [0, "last"],
    });

    await wallets(can, { physical: 1200 });
    const tie = await board(can);
    expect(tie.entries.map((e) => [e.rank, e.name])).toEqual([
      [1, "Ada"],
      [2, "Can"],
      [2, "Ece"],
    ]);
  });

  it("arkadaşlar sıralaması yalnızca oyuncuyu ve arkadaşlarını gösterir", async () => {
    const ada = await player("Ada");
    const can = await player("Can");
    await player("Ece");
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
    const view = await board(ada, "friends");
    expect(view.entries.map((e) => e.name).sort()).toEqual(["Ada", "Can"]);
    expect((await board(ada)).players).toBe(3);
    await http().get("/leaderboard?scope=x").set(auth(ada.token)).expect(400);
  });

  it("oyuna başlamamış oyuncunun kendi satırı yok", async () => {
    const p = await player("Yeni", false);
    expect((await board(p)).me).toBeNull();
  });
});
