import "reflect-metadata";
import type { INestApplication } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import { PrismaPg } from "@prisma/adapter-pg";
import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { AuthModule } from "../auth/auth.module.js";
import { CharactersModule } from "../characters/characters.module.js";
import { Clock, FakeClock } from "../clock/clock.js";
import { loadConfig } from "../config.js";
import type { PointKind } from "../generated/prisma/client.js";
import { Database } from "../infra/infra.module.js";
import { APP_CONFIG } from "../tokens.js";
import { SkillsModule } from "./skills.module.js";

// Puan, beceri ve kimlik yatırımını gerçek veritabanıyla dener. DATABASE_URL_TEST yoksa atlanır.
const url = process.env.DATABASE_URL_TEST;

describe.skipIf(!url)("puanlar ve beceriler", () => {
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
      ],
    }).compile();
    app = moduleRef.createNestApplication();
    await app.init();
  });

  beforeEach(async () => {
    clock.set("2026-10-18T10:00:00Z");
    await db.$executeRaw`TRUNCATE sessions, characters, seasons, accounts, identity_groups CASCADE`;
    await db.identityGroup.createMany({
      data: ["a", "b", "c"].map((id) => ({
        id: `identity-religion-${id}`,
        category: "religion",
        name: { tr: `Din ${id}`, en: `Faith ${id}` },
      })),
    });
  });

  afterAll(async () => {
    await app?.close();
    await db.$disconnect();
  });

  let accounts = 0;
  /** Hesap açar, karakter oluşturur ve erişim belirtecini döner. */
  async function player(): Promise<string> {
    accounts += 1;
    const res = await http()
      .post("/auth/register")
      .send({
        firstName: "Ada",
        lastName: "Yılmaz",
        email: `puan${accounts}@example.com`,
        password: "gizli-sifre-123",
        ageConfirmed: true,
      })
      .expect(201);
    const token = res.body.accessToken as string;
    await http()
      .post("/characters")
      .set("Authorization", `Bearer ${token}`)
      .send({ name: `Oyuncu ${accounts}`, avatarId: "fox", gender: "male", skinTone: "tone3" })
      .expect(201);
    return token;
  }

  const get = (token: string) => http().get("/skills/me").set("Authorization", `Bearer ${token}`);
  const post = (token: string, path: string, body: object) =>
    http().post(`/skills/${path}`).set("Authorization", `Bearer ${token}`).send(body);

  /** Testte puan vermek için cüzdanı doğrudan ayarlar (ödüller görev 4.3'te gelecek). */
  async function setBalance(kind: PointKind, balance: number) {
    const { id: characterId } = await db.character.findFirstOrThrow({
      orderBy: { createdAt: "desc" },
    });
    await db.pointWallet.upsert({
      where: { characterId_kind: { characterId, kind } },
      create: { characterId, kind, balance },
      update: { balance },
    });
  }

  const ALL_PHYSICAL = { physical: 1500, mental: 0, financial: 0 };

  /** Başlangıç puanının hepsini Fiziksel'e verir: 1500 Fiziksel. */
  async function started(): Promise<string> {
    const token = await player();
    await post(token, "start", ALL_PHYSICAL).expect(200);
    return token;
  }

  describe("başlangıç 1500 puanı", () => {
    it("karakter açılınca 1500 puan dağıtılmayı bekler", async () => {
      const token = await player();
      const res = await get(token).expect(200);
      expect(res.body).toMatchObject({
        startingPoints: 1500,
        wallets: { physical: 0, mental: 0, financial: 0, religion: 0, team: 0, ideology: 0 },
        skills: [],
      });
      expect(res.body.identity[0]).toEqual({
        category: "religion",
        groups: ["a", "b", "c"].map((id) => ({
          id: `identity-religion-${id}`,
          name: { tr: `Din ${id}`, en: `Faith ${id}` },
          invested: 0,
        })),
        affiliation: null,
      });
    });

    it("1500 puan üç alana dilediği gibi bölünür; ikinci kez dağıtılmaz", async () => {
      const token = await player();
      const res = await post(token, "start", { physical: 900, mental: 600, financial: 0 }).expect(
        200,
      );
      expect(res.body).toMatchObject({
        startingPoints: null,
        wallets: { physical: 900, mental: 600, financial: 0 },
        skills: [],
      });
      const me = await http().get("/characters/me").set("Authorization", `Bearer ${token}`);
      expect(me.body.character.startingPointsPending).toBe(false);
      expect(
        await db.pointLedger.findMany({
          orderBy: { kind: "asc" },
          select: { kind: true, delta: true },
        }),
      ).toEqual([
        { kind: "physical", delta: 900 },
        { kind: "mental", delta: 600 },
      ]);

      const again = await post(token, "start", { physical: 0, mental: 0, financial: 1500 });
      expect(again.status).toBe(409);
      expect(again.body.code).toBe("START_ALREADY_DONE");
      expect((await get(token)).body.wallets.financial).toBe(0);
    });

    it("toplamı 1500 olmayan ya da eksi miktarlı dağıtım reddedilir, hiçbir şey değişmez", async () => {
      const token = await player();
      const short = await post(token, "start", { physical: 1000, mental: 400, financial: 0 });
      expect(short.status).toBe(409);
      expect(short.body.code).toBe("START_INVALID_SPLIT");
      const over = await post(token, "start", { physical: 1500, mental: 400, financial: 0 });
      expect(over.body.code).toBe("START_INVALID_SPLIT");
      await post(token, "start", { physical: 2100, mental: -100, financial: 0 }).expect(400);
      await post(token, "start", { physical: 1500 }).expect(400);
      expect((await get(token)).body).toMatchObject({ startingPoints: 1500, skills: [] });
    });

    it("başlangıç puanı dağıtılmadan beceri açılamaz", async () => {
      const token = await player();
      const res = await post(token, "unlock", { branch: "strength" }).expect(409);
      expect(res.body.code).toBe("START_PENDING");
    });
  });

  describe("beceri açma", () => {
    it("maliyet düşer, dal sırayla açılır, yetersiz puanda hiçbir şey değişmez", async () => {
      const token = await started();
      let res = await post(token, "unlock", { branch: "strength" }).expect(200);
      // Maliyetler 4'e bölünür (GAME_SPEED): S1 63, S2 250, S3 500.
      expect(res.body.wallets.physical).toBe(1437);

      await setBalance("physical", 200);
      res = await post(token, "unlock", { branch: "strength" }).expect(409);
      expect(res.body.code).toBe("INSUFFICIENT_POINTS");
      expect((await get(token)).body.wallets.physical).toBe(200);

      await setBalance("physical", 813);
      res = await post(token, "unlock", { branch: "strength" }).expect(200);
      expect(res.body.wallets.physical).toBe(563);
      res = await post(token, "unlock", { branch: "strength" }).expect(200);
      expect(res.body.wallets.physical).toBe(63);
      expect(res.body.skills.map((s: { level: number }) => s.level)).toEqual([1, 2, 3]);

      res = await post(token, "unlock", { branch: "strength" }).expect(409);
      expect(res.body.code).toBe("SKILL_MAX_LEVEL");
      expect(
        await db.pointLedger.findMany({
          where: { reason: "skill_unlock" },
          orderBy: { createdAt: "asc" },
          select: { delta: true },
        }),
      ).toEqual([{ delta: -63 }, { delta: -250 }, { delta: -500 }]);
    });

    it("dal kendi kategorisinin puanıyla ödenir", async () => {
      const token = await started();
      const res = await post(token, "unlock", { branch: "educator" }).expect(409);
      expect(res.body.code).toBe("INSUFFICIENT_POINTS");
      await setBalance("team", 63);
      const team = await post(token, "unlock", { branch: "fanaticism" }).expect(200);
      expect(team.body.wallets).toMatchObject({ physical: 1500, team: 0 });
    });

    it("aynı anda gelen iki harcamadan yalnızca parası yeten geçer", async () => {
      const token = await started();
      await setBalance("physical", 100);
      const results = await Promise.all([
        post(token, "unlock", { branch: "strength" }),
        post(token, "unlock", { branch: "health" }),
      ]);
      expect(results.map((r) => r.status).sort()).toEqual([200, 409]);
      const res = await get(token);
      expect(res.body.wallets.physical).toBe(37);
      expect(res.body.skills).toHaveLength(1);
    });

    it("aynı seviyeyi aynı anda iki kez açmak tek kez ödenir", async () => {
      const token = await started();
      await setBalance("physical", 100);
      const results = await Promise.all([
        post(token, "unlock", { branch: "strength" }),
        post(token, "unlock", { branch: "strength" }),
      ]);
      const statuses = results.map((r) => r.status);
      // İkinci istek ya ilkini görüp S2'yi dener (puan yetmez) ya da aynı S1'de yarışı kaybeder.
      expect(statuses.sort()).toEqual([200, 409]);
      const res = await get(token);
      expect(res.body.wallets.physical).toBe(37);
      expect(res.body.skills).toEqual([{ branch: "strength", level: 1, upgraded: false }]);
    });
  });

  describe("beceri geliştirme", () => {
    it("açılmış beceri bir kez geliştirilir (S1+ 100)", async () => {
      const token = await started();
      await post(token, "unlock", { branch: "strength" }).expect(200);

      await setBalance("physical", 50);
      let res = await post(token, "upgrade", { branch: "strength", level: 1 }).expect(409);
      expect(res.body.code).toBe("INSUFFICIENT_POINTS");
      await setBalance("physical", 100);
      res = await post(token, "upgrade", { branch: "strength", level: 1 }).expect(200);
      expect(res.body.wallets.physical).toBe(0);
      expect(res.body.skills).toEqual([{ branch: "strength", level: 1, upgraded: true }]);

      await setBalance("physical", 5000);
      res = await post(token, "upgrade", { branch: "strength", level: 1 }).expect(409);
      expect(res.body.code).toBe("SKILL_ALREADY_UPGRADED");
      res = await post(token, "upgrade", { branch: "health", level: 1 }).expect(409);
      expect(res.body.code).toBe("SKILL_NOT_OWNED");
      expect((await get(token)).body.wallets.physical).toBe(5000);
    });
  });

  describe("kimlik yatırımı ve mensubiyet", () => {
    const A = "identity-religion-a";
    const B = "identity-religion-b";

    it("puan gruplara dağıtılır, cepten çıkar; en çok yatırılan grup mensubiyettir", async () => {
      const token = await started();
      await setBalance("religion", 1000);
      await post(token, "invest", { groupId: A, amount: 750 }).expect(200);
      const res = await post(token, "invest", { groupId: B, amount: 250 }).expect(200);
      expect(res.body.wallets.religion).toBe(0);
      const religion = res.body.identity[0];
      expect(religion.groups.map((g: { invested: number }) => g.invested)).toEqual([750, 250, 0]);
      expect(religion.affiliation).toBe(A);

      const more = await post(token, "invest", { groupId: B, amount: 1 }).expect(409);
      expect(more.body.code).toBe("INSUFFICIENT_POINTS");
    });

    it("eşitlikte o puana ilk ulaşılan grup kazanır", async () => {
      const token = await started();
      await setBalance("religion", 1000);
      await post(token, "invest", { groupId: A, amount: 300 }).expect(200);
      clock.set("2026-10-18T10:01:00Z");
      await post(token, "invest", { groupId: B, amount: 500 }).expect(200);
      clock.set("2026-10-18T10:02:00Z");
      // A da 500'e çıkar ama B 500'e daha önce ulaşmıştı.
      const res = await post(token, "invest", { groupId: A, amount: 200 }).expect(200);
      expect(res.body.identity[0].affiliation).toBe(B);
    });

    it("bilinmeyen grup ve sıfır/eksi miktar reddedilir", async () => {
      const token = await started();
      await setBalance("religion", 100);
      const unknown = await post(token, "invest", { groupId: "identity-x", amount: 10 });
      expect(unknown.body.code).toBe("UNKNOWN_GROUP");
      await post(token, "invest", { groupId: A, amount: 0 }).expect(400);
      await post(token, "invest", { groupId: A, amount: 1.5 }).expect(400);
      expect((await get(token)).body.wallets.religion).toBe(100);
    });
  });
});
