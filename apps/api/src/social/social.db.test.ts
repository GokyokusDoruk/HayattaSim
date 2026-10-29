import "reflect-metadata";
import type { INestApplication } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import { loadCatalog } from "@hayattasim/content";
import { PrismaPg } from "@prisma/adapter-pg";
import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { Clock, FakeClock } from "../clock/clock.js";
import { loadConfig } from "../config.js";
import { seedCatalog } from "../content/seed-catalog.js";
import { Database } from "../infra/infra.module.js";
import { APP_CONFIG } from "../tokens.js";
import { SocialModule } from "./social.module.js";

// Arkadaşlık ve engellemeyi gerçek veritabanıyla dener. DATABASE_URL_TEST yoksa atlanır.
const url = process.env.DATABASE_URL_TEST;

type Player = {
  playerId: string;
  name: string;
  avatarId: string;
  activeThisSeason: boolean;
  harmonyPct: number | null;
};
type Overview = {
  slots: number;
  friends: (Player & { friendshipId: string })[];
  incoming: { id: string; player: Player }[];
  outgoing: { id: string; player: Player }[];
};

describe.skipIf(!url)("arkadaşlık ve engelleme (görev 6.1)", () => {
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
        SocialModule,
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
  /** Kayıt olup karakter oluşturan oyuncu; `name` karakter adıdır. */
  async function player(name: string): Promise<{ token: string; id: string; email: string }> {
    accounts += 1;
    const email = `so${accounts}@example.com`;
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
    await createCharacter(token, name);
    const account = await db.account.findUniqueOrThrow({ where: { email } });
    return { token, id: account.id, email };
  }
  const createCharacter = (token: string, name: string) =>
    http()
      .post("/characters")
      .set("Authorization", `Bearer ${token}`)
      .send({ name, avatarId: "owl", gender: "male", skinTone: "tone3" })
      .expect(201);
  const auth = (token: string) => ({ Authorization: `Bearer ${token}` });
  const overview = async (token: string) =>
    (await http().get("/friends").set(auth(token)).expect(200)).body as Overview;
  const ask = (token: string, name: string) =>
    http().post("/friends/requests").set(auth(token)).send({ name });
  const accept = (token: string, id: string) =>
    http().post(`/friends/requests/${id}/accept`).set(auth(token));
  const remove = (token: string, id: string) => http().delete(`/friends/${id}`).set(auth(token));
  const block = (token: string, playerId: string) =>
    http().post("/blocks").set(auth(token)).send({ playerId });
  /** İki oyuncuyu arkadaş yapar. */
  async function befriend(a: { token: string }, b: { token: string }, bName: string) {
    await ask(a.token, bName).expect(200);
    const [incoming] = (await overview(b.token)).incoming.slice(-1);
    await accept(b.token, incoming!.id).expect(200);
  }
  async function invest(accountId: string, groupIds: string[]) {
    const character = await db.character.findFirstOrThrow({ where: { accountId } });
    await db.identityInvestment.createMany({
      data: groupIds.map((groupId) => ({
        characterId: character.id,
        groupId,
        amount: 100,
        reachedAt: clock.now(),
      })),
    });
  }

  it("adla istek, kabul; iki taraf da arkadaşını uyum yüzdesiyle görür; özel bilgi yok", async () => {
    const ada = await player("Ada");
    const can = await player("Can Işık");
    let res = await ask(ada.token, "  can ışık ").expect(200);
    expect((res.body as Overview).outgoing.map((r) => r.player.name)).toEqual(["Can Işık"]);
    const incoming = (await overview(can.token)).incoming;
    expect(incoming.map((r) => r.player)).toEqual([
      { playerId: ada.id, name: "Ada", avatarId: "owl", activeThisSeason: true, harmonyPct: 0 },
    ]);
    res = await accept(can.token, incoming[0]!.id).expect(200);
    expect((res.body as Overview).friends.map((f) => f.name)).toEqual(["Ada"]);
    expect((await overview(ada.token)).friends.map((f) => f.name)).toEqual(["Can Işık"]);
    expect(JSON.stringify(res.body)).not.toMatch(/Gizli|Soyad|example\.com/);

    // Din ve takımda aynı grup, ideolojide farklı → %67.
    await invest(ada.id, ["identity-mesopotamian-root", "identity-galactic-athletic"]);
    await invest(can.id, [
      "identity-mesopotamian-root",
      "identity-galactic-athletic",
      "identity-romantic-drama",
    ]);
    expect((await overview(ada.token)).friends[0]?.harmonyPct).toBe(67);
  });

  it("arkadaş sayfası: dönem, sezon puanı ve sırası, uyum; arkadaş olmayan görünmez; yetenek puanı yok", async () => {
    const ada = await player("Ada");
    const can = await player("Can Işık");
    const eda = await player("Eda");
    await befriend(ada, can, "Can Işık");
    const profile = (token: string, id: string) =>
      http().get(`/friends/profile/${id}`).set(auth(token));

    // Can oyuna başladı ve 70 mutluluk puanı var; Ada henüz başlamadı.
    const character = await db.character.findFirstOrThrow({ where: { accountId: can.id } });
    await db.character.update({
      where: { id: character.id },
      data: { startingPointsAt: clock.now() },
    });
    await db.pointWallet.create({
      data: { characterId: character.id, kind: "happiness", balance: 70 },
    });
    const res = await profile(ada.token, can.id).expect(200);
    expect(res.body).toMatchObject({
      playerId: can.id,
      name: "Can Işık",
      avatarId: "owl",
      activeThisSeason: true,
      harmonyPct: 0,
      stage: "childhood",
      score: 70,
      rank: 1,
      players: 1,
    });
    expect(JSON.stringify(res.body)).not.toMatch(/physical|mental|financial|Gizli|example\.com/);

    // Oyuna başlamamış arkadaşın puanı ve sırası yok.
    expect((await profile(can.token, ada.id).expect(200)).body).toMatchObject({
      score: null,
      rank: null,
    });
    // Arkadaş olmayan ve kendisi bulunamaz.
    await profile(ada.token, eda.id).expect(404);
    await profile(ada.token, ada.id).expect(404);
  });

  it("bulunamayan ad, kendine istek, tekrar istek, zaten arkadaş; karşılıklı istek kabul sayılır", async () => {
    const ada = await player("Ada");
    const can = await player("Can");
    await ask(ada.token, "Yok Böyle").expect(404, /PLAYER_NOT_FOUND/);
    await ask(ada.token, "ada").expect(409, /SELF_REQUEST/);
    await ask(ada.token, "Can").expect(200);
    await ask(ada.token, "Can").expect(409, /REQUEST_EXISTS/);
    const res = await ask(can.token, "Ada").expect(200);
    expect((res.body as Overview).friends.map((f) => f.name)).toEqual(["Ada"]);
    await ask(ada.token, "Can").expect(409, /ALREADY_FRIENDS/);
    expect(await db.friendship.count()).toBe(1);
  });

  it("arkadaş yeri 4: dolunca istek gönderilemez, dolu oyuncunun isteği kabul edilemez", async () => {
    const ada = await player("Ada");
    for (const name of ["Bora", "Burak", "Berk", "Bilge"])
      await befriend(ada, await player(name), name);
    expect((await overview(ada.token)).friends).toHaveLength(4);
    await player("Ece");
    await ask(ada.token, "Ece").expect(409, /FRIEND_LIMIT/);

    // Ada'nın isteği beklerken Ada dolarsa, karşı taraf kabul edemez.
    await db.friendship.deleteMany({ where: { status: "ACCEPTED", requesterId: ada.id } });
    const fen = await player("Fen");
    await ask(ada.token, "Fen").expect(200);
    for (const name of ["Cemal", "Cansu", "Ceren", "Cihan"])
      await befriend(ada, await player(name), name);
    const pending = (await overview(fen.token)).incoming[0]!;
    await accept(fen.token, pending.id).expect(409, /FRIEND_LIMIT_OTHER/);

    // Coinle alınan 5. yer (görev 7.1) kabulü açar.
    await db.account.update({ where: { id: ada.id }, data: { friendSlots: 5 } });
    await accept(fen.token, pending.id).expect(200);
    expect((await overview(ada.token)).friends).toHaveLength(5);
  });

  it("aynı anda iki kabul son yeri aşamaz", async () => {
    const ada = await player("Ada");
    for (const name of ["Bora", "Burak", "Berk"]) await befriend(ada, await player(name), name);
    for (const name of ["Can", "Ece"]) await ask((await player(name)).token, "Ada").expect(200);
    const incoming = (await overview(ada.token)).incoming;
    const results = await Promise.all(incoming.map((r) => accept(ada.token, r.id)));
    expect(results.map((r) => r.status).sort()).toEqual([200, 409]);
    expect((await overview(ada.token)).friends).toHaveLength(4);
  });

  it("arkadaşı çıkarma, isteği reddetme ve geri alma; başkasının satırı silinemez", async () => {
    const ada = await player("Ada");
    const can = await player("Can");
    const ece = await player("Ece");
    await befriend(ada, can, "Can");
    const friendshipId = (await overview(ada.token)).friends[0]!.friendshipId;
    await remove(ece.token, friendshipId).expect(404, /REQUEST_NOT_FOUND/);
    await remove(can.token, friendshipId).expect(200);
    expect((await overview(ada.token)).friends).toEqual([]);

    await ask(ada.token, "Ece").expect(200);
    await remove(ece.token, (await overview(ece.token)).incoming[0]!.id).expect(200); // ret
    await ask(ada.token, "Ece").expect(200);
    await remove(ada.token, (await overview(ada.token)).outgoing[0]!.id).expect(200); // geri al
    expect(await db.friendship.count()).toBe(0);
  });

  it("engelleme: arkadaşlık silinir, engellenen engelleyeni bulamaz; engel kalkınca istek olur", async () => {
    const ada = await player("Ada");
    const can = await player("Can");
    await befriend(ada, can, "Can");
    const res = await block(ada.token, can.id).expect(200);
    expect(res.body.blocked).toEqual([
      { playerId: can.id, name: "Can", avatarId: "owl", activeThisSeason: true },
    ]);
    expect((await overview(can.token)).friends).toEqual([]);
    await ask(can.token, "Ada").expect(404, /PLAYER_NOT_FOUND/);
    await ask(ada.token, "Can").expect(409, /BLOCKED_BY_YOU/);
    await block(ada.token, ada.id).expect(409, /SELF_BLOCK/);
    await block(ada.token, can.id).expect(200); // ikinci kez engellemek bir şey değiştirmez

    await http().delete(`/blocks/${can.id}`).set(auth(ada.token)).expect(200, { blocked: [] });
    await ask(can.token, "Ada").expect(200);
  });

  it("arkadaşlık sezonlar arasında korunur; bu sezon oynamayanın uyumu yok", async () => {
    const ada = await player("Ada");
    const can = await player("Can");
    await befriend(ada, can, "Can");
    clock.set("2026-11-02T10:00:00Z"); // yeni sezon
    const fresh = (
      await http()
        .post("/auth/login")
        .send({ email: ada.email, password: "gizli-sifre-123" })
        .expect(200)
    ).body.accessToken as string;
    await createCharacter(fresh, "Ada Yeni");
    expect((await overview(fresh)).friends).toMatchObject([
      { name: "Can", activeThisSeason: false, harmonyPct: null },
    ]);
    await ask(fresh, "Can").expect(404, /PLAYER_NOT_FOUND/); // bu sezon karakteri yok
  });
});
