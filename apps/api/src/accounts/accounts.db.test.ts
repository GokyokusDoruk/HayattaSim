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
import { Database } from "../infra/infra.module.js";
import { APP_CONFIG } from "../tokens.js";
import { AccountsModule } from "./accounts.module.js";

// Hesap silme (görev 8.1); gerçek veritabanıyla. DATABASE_URL_TEST yoksa atlanır.
const url = process.env.DATABASE_URL_TEST;
const PASSWORD = "gizli-sifre-123";

describe.skipIf(!url)("hesap silme (görev 8.1)", () => {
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
        AccountsModule,
        CharactersModule,
      ],
    }).compile();
    app = moduleRef.createNestApplication();
    await app.init();
    await db.$executeRaw`TRUNCATE task_templates, daily_events, personal_events, identity_groups CASCADE`;
    await seedCatalog(db, loadCatalog(), new Date("2026-10-18T00:00:00Z"));
  });

  beforeEach(async () => {
    clock.set("2026-10-18T10:00:00Z");
    await db.$executeRaw`TRUNCATE sessions, characters, seasons, accounts, conversations CASCADE`;
  });

  afterAll(async () => {
    await app?.close();
    await db.$disconnect();
  });

  let accounts = 0;
  type Player = { token: string; id: string; characterId: string; email: string };
  async function player(name: string): Promise<Player> {
    accounts += 1;
    const email = `delete${accounts}@example.com`;
    const res = await http()
      .post("/auth/register")
      .send({
        firstName: "Gizli",
        lastName: "Soyad",
        email,
        password: PASSWORD,
        ageConfirmed: true,
      })
      .expect(201);
    const token = res.body.accessToken as string;
    const character = await http()
      .post("/characters")
      .set(auth(token))
      .send({ name, avatarId: "owl", gender: "male", skinTone: "tone3" })
      .expect(201);
    return { token, id: res.body.account.id, characterId: character.body.id, email };
  }
  const auth = (token: string) => ({ Authorization: `Bearer ${token}` });
  const remove = (p: Player, password = PASSWORD) =>
    http().post("/me/delete").set(auth(p.token)).send({ password });

  it("yanlış şifreyle silmez", async () => {
    const ada = await player("Ada");
    const res = await remove(ada, "yanlis-sifre-1").expect(403);
    expect(res.body.code).toBe("WRONG_PASSWORD");
    await remove(ada, "").expect(400);
    expect(await db.account.count({ where: { id: ada.id } })).toBe(1);
  });

  it("hesabı ve karakterini siler; eski belirteçler ve giriş artık çalışmaz", async () => {
    const ada = await player("Ada");
    const refreshToken = (
      await http().post("/auth/login").send({ email: ada.email, password: PASSWORD }).expect(200)
    ).body.refreshToken as string;
    await remove(ada).expect(204);

    expect(await db.account.count({ where: { id: ada.id } })).toBe(0);
    expect(await db.character.count({ where: { id: ada.characterId } })).toBe(0);
    expect(await db.session.count({ where: { accountId: ada.id } })).toBe(0);
    // 15 dakikalık erişim belirteci henüz dolmadı ama hesap yok: geçersiz.
    await http().get("/me").set(auth(ada.token)).expect(401);
    await http().get("/characters/me").set(auth(ada.token)).expect(401);
    await http().post("/auth/refresh").send({ refreshToken }).expect(401);
    await http().post("/auth/login").send({ email: ada.email, password: PASSWORD }).expect(401);
    // Ad boşa çıkar; aynı e-postayla yeni hesap açılabilir.
    const again = await player("Ada");
    expect(again.id).not.toBe(ada.id);
  });

  it("arşivdeki sıralama satırı kalır; arkadaşlık ve bire bir sohbet silinir", async () => {
    const ada = await player("Ada");
    const can = await player("Can");
    const now = clock.now();
    await db.friendship.create({
      data: {
        pairKey: [ada.id, can.id].sort().join(":"),
        requesterId: ada.id,
        addresseeId: can.id,
        status: "ACCEPTED",
        createdAt: now,
        acceptedAt: now,
      },
    });
    const direct = await db.conversation.create({
      data: {
        kind: "DIRECT",
        pairKey: [ada.id, can.id].sort().join(":"),
        createdAt: now,
        members: { create: [ada.id, can.id].map((accountId) => ({ accountId, joinedAt: now })) },
        messages: { create: [{ senderId: can.id, body: "selam", createdAt: now }] },
      },
    });
    const season = await db.character.findUniqueOrThrow({ where: { id: ada.characterId } });
    const snapshot = await db.leaderboardSnapshot.create({
      data: {
        seasonId: season.seasonId,
        kind: "weekly",
        key: "2026-10-12",
        takenAt: now,
        players: 1,
        groups: [],
        createdAt: now,
      },
    });
    await db.leaderboardSnapshotEntry.create({
      data: {
        snapshotId: snapshot.id,
        characterId: ada.characterId,
        accountId: ada.id,
        position: 1,
        rank: 1,
        name: "Ada",
        avatarId: "owl",
        happiness: 0,
        attributes: 100,
        identity: 0,
        total: 100,
      },
    });

    await remove(ada).expect(204);

    expect(await db.friendship.count()).toBe(0);
    expect(await db.conversation.count({ where: { id: direct.id } })).toBe(0);
    const entries = await db.leaderboardSnapshotEntry.findMany();
    expect(entries.map((e) => e.name)).toEqual(["Ada"]);
    expect(await db.account.count({ where: { id: can.id } })).toBe(1);
  });

  it("kurduğu grup sohbeti dağılır; üye olduğu grup sürer", async () => {
    const ada = await player("Ada");
    const can = await player("Can");
    const ece = await player("Ece");
    const now = clock.now();
    const group = (ownerId: string, name: string) =>
      db.conversation.create({
        data: {
          kind: "GROUP",
          name,
          ownerId,
          createdAt: now,
          members: {
            create: [ada.id, can.id, ece.id].map((accountId) => ({ accountId, joinedAt: now })),
          },
        },
      });
    const owned = await group(ada.id, "Ada grubu");
    const other = await group(can.id, "Can grubu");

    await remove(ada).expect(204);

    const after = await db.conversation.findUniqueOrThrow({
      where: { id: owned.id },
      include: { members: true },
    });
    expect(after.ownerId).toBeNull();
    expect(after.closedAt).not.toBeNull();
    expect(after.members.map((m) => m.accountId).sort()).toEqual([can.id, ece.id].sort());
    const kept = await db.conversation.findUniqueOrThrow({ where: { id: other.id } });
    expect(kept.closedAt).toBeNull();
  });

  it("bekleyen grup taskı iptal olur; başlamış grup taskında diğer üyenin taskı sürer", async () => {
    const ada = await player("Ada");
    const can = await player("Can");
    const ece = await player("Ece");
    const now = clock.now();
    const lobby = await db.groupTask.create({
      data: {
        creatorId: can.characterId,
        templateId: "group-picnic",
        createdAt: now,
        members: {
          create: [
            { characterId: can.characterId, status: "JOINED", invitedAt: now, respondedAt: now },
            { characterId: ada.characterId, status: "INVITED", invitedAt: now },
          ],
        },
      },
    });
    const started = await db.groupTask.create({
      data: {
        creatorId: ada.characterId,
        templateId: "group-picnic",
        status: "STARTED",
        createdAt: now,
        startedAt: now,
        harmonyPct: 0,
        successPct: 60,
        members: {
          create: [ada, ece].map((p) => ({
            characterId: p.characterId,
            status: "JOINED" as const,
            invitedAt: now,
            respondedAt: now,
          })),
        },
      },
    });
    for (const p of [ada, ece]) {
      await db.taskRun.create({
        data: {
          characterId: p.characterId,
          templateId: "group-picnic",
          groupTaskId: started.id,
          categories: ["physical"],
          difficulty: "easy",
          title: { tr: "x", en: "x" },
          successPct: 60,
          rewards: { physical: 60 },
          losses: {},
          status: "RUNNING",
          startedAt: now,
          endsAt: new Date(now.getTime() + 4 * 3_600_000),
        },
      });
    }

    await remove(ada).expect(204);

    expect((await db.groupTask.findUniqueOrThrow({ where: { id: lobby.id } })).status).toBe(
      "CANCELLED",
    );
    const kept = await db.groupTask.findUniqueOrThrow({
      where: { id: started.id },
      include: { runs: true },
    });
    expect(kept.creatorId).toBe(ece.characterId);
    expect(kept.runs.map((r) => r.characterId)).toEqual([ece.characterId]);
  });
});
