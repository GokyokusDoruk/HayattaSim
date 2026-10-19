import "reflect-metadata";
import type { INestApplication } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import { PrismaPg } from "@prisma/adapter-pg";
import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { AccountsModule } from "../accounts/accounts.module.js";
import { Clock, FakeClock } from "../clock/clock.js";
import { loadConfig } from "../config.js";
import { Database } from "../infra/infra.module.js";
import { APP_CONFIG } from "../tokens.js";
import { AuthModule } from "./auth.module.js";

// Kayıt/giriş akışını gerçek veritabanıyla uçtan uca dener. DATABASE_URL_TEST yoksa atlanır.
const url = process.env.DATABASE_URL_TEST;

const MINUTE = 60 * 1000;
const DAY = 24 * 60 * MINUTE;

const validRegistration = {
  firstName: "Ada",
  lastName: "Yılmaz",
  email: "  Ada@Example.com ",
  password: "gizli-sifre-123",
  ageConfirmed: true,
};

describe.skipIf(!url)("kayıt, giriş, oturum", () => {
  const db = new Database({ adapter: new PrismaPg({ connectionString: url }) });
  const clock = new FakeClock("2026-10-18T10:00:00Z");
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
              }),
            },
          ],
          exports: [Database, Clock, APP_CONFIG],
        },
        AuthModule,
        AccountsModule,
      ],
    }).compile();
    app = moduleRef.createNestApplication();
    await app.init();
  });

  beforeEach(async () => {
    clock.set("2026-10-18T10:00:00Z");
    await db.$executeRaw`TRUNCATE sessions, characters, seasons, accounts CASCADE`;
  });

  afterAll(async () => {
    await app?.close();
    await db.$disconnect();
  });

  const register = (body: object = validRegistration) => http().post("/auth/register").send(body);
  const login = (email: string, password: string) =>
    http().post("/auth/login").send({ email, password });

  describe("kayıt", () => {
    it("hesabı açar, belirteçleri ve yalnızca özel hesap bilgisini döner", async () => {
      const res = await register().expect(201);
      expect(res.body.account).toEqual({
        id: expect.any(String),
        email: "ada@example.com",
        firstName: "Ada",
        lastName: "Yılmaz",
        language: "tr",
      });
      expect(res.body).toMatchObject({
        accessToken: expect.any(String),
        refreshToken: expect.any(String),
        accessTokenExpiresIn: 900,
      });

      const stored = await db.account.findUniqueOrThrow({ where: { email: "ada@example.com" } });
      expect(stored.passwordHash).toMatch(/^\$argon2id\$/);
      expect(stored.ageConfirmedAt.toISOString()).toBe("2026-10-18T10:00:00.000Z");
      // Yenileme belirtecinin kendisi değil, özeti saklanır.
      const session = await db.session.findFirstOrThrow();
      expect(session.tokenHash).not.toBe(res.body.refreshToken);
    });

    it("seçilen dili hesaba yazar", async () => {
      const res = await register({ ...validRegistration, language: "en" }).expect(201);
      expect(res.body.account.language).toBe("en");
    });

    it("aynı e-posta (büyük/küçük harf farkıyla bile) ikinci kez kullanılamaz", async () => {
      await register().expect(201);
      const res = await register({ ...validRegistration, email: "ADA@example.com" }).expect(409);
      expect(res.body.code).toBe("EMAIL_TAKEN");
    });

    it("13 yaş beyanı, geçerli e-posta ve en az 8 karakterli şifre zorunlu", async () => {
      const res = await register({
        ...validRegistration,
        ageConfirmed: false,
        email: "ada@",
        password: "1234567",
        firstName: "  ",
      }).expect(400);
      expect(res.body.code).toBe("VALIDATION_FAILED");
      expect(Object.keys(res.body.fields).sort()).toEqual([
        "ageConfirmed",
        "email",
        "firstName",
        "password",
      ]);
      expect(await db.account.count()).toBe(0);
    });
  });

  describe("giriş", () => {
    beforeEach(() => register().expect(201));

    it("doğru şifreyle girer (e-postada büyük harf ve boşluk önemsiz)", async () => {
      const res = await login(" ADA@example.com", "gizli-sifre-123").expect(200);
      expect(res.body.account.email).toBe("ada@example.com");
      expect(await db.session.count()).toBe(2);
    });

    it("yanlış şifre ve olmayan e-posta aynı hatayı verir", async () => {
      const wrong = await login("ada@example.com", "yanlis-sifre").expect(401);
      const unknown = await login("yok@example.com", "gizli-sifre-123").expect(401);
      expect(wrong.body).toEqual(unknown.body);
      expect(wrong.body.code).toBe("INVALID_CREDENTIALS");
    });
  });

  describe("hesabım (/me)", () => {
    it("erişim belirteciyle özel hesap bilgisini döner, belirteçsiz 401", async () => {
      const { body } = await register().expect(201);
      const me = await http()
        .get("/me")
        .set("Authorization", `Bearer ${body.accessToken}`)
        .expect(200);
      expect(me.body).toEqual(body.account);
      await http().get("/me").expect(401);
      await http().get("/me").set("Authorization", "Bearer bozuk").expect(401);
    });

    it("erişim belirteci 15 dakika sonra geçersiz olur", async () => {
      const { body } = await register().expect(201);
      clock.advance(15 * MINUTE + 1000);
      const res = await http()
        .get("/me")
        .set("Authorization", `Bearer ${body.accessToken}`)
        .expect(401);
      expect(res.body.code).toBe("UNAUTHORIZED");
    });

    it("dil tercihini hesaba yazar; sonraki giriş bu dille gelir", async () => {
      const { body } = await register().expect(201);
      const res = await http()
        .patch("/me")
        .set("Authorization", `Bearer ${body.accessToken}`)
        .send({ language: "en" })
        .expect(200);
      expect(res.body.language).toBe("en");
      const again = await login("ada@example.com", "gizli-sifre-123").expect(200);
      expect(again.body.account.language).toBe("en");

      await http()
        .patch("/me")
        .set("Authorization", `Bearer ${body.accessToken}`)
        .send({ language: "de" })
        .expect(400);
    });
  });

  describe("oturum yenileme ve çıkış", () => {
    it("yenileme yeni belirteç verir; eski yenileme belirteci bir daha kullanılamaz", async () => {
      const { body } = await register().expect(201);
      clock.advance(20 * MINUTE);
      const refreshed = await http()
        .post("/auth/refresh")
        .send({ refreshToken: body.refreshToken })
        .expect(200);
      expect(refreshed.body.refreshToken).not.toBe(body.refreshToken);
      await http()
        .get("/me")
        .set("Authorization", `Bearer ${refreshed.body.accessToken}`)
        .expect(200);

      const reused = await http()
        .post("/auth/refresh")
        .send({ refreshToken: body.refreshToken })
        .expect(401);
      expect(reused.body.code).toBe("INVALID_SESSION");
    });

    it("oturum 30 gün kullanılmazsa düşer, her yenilemede 30 gün baştan başlar", async () => {
      const { body } = await register().expect(201);
      clock.advance(29 * DAY);
      const r1 = await http()
        .post("/auth/refresh")
        .send({ refreshToken: body.refreshToken })
        .expect(200);
      clock.advance(29 * DAY);
      const r2 = await http()
        .post("/auth/refresh")
        .send({ refreshToken: r1.body.refreshToken })
        .expect(200);
      clock.advance(30 * DAY + 1000);
      await http().post("/auth/refresh").send({ refreshToken: r2.body.refreshToken }).expect(401);
      expect(await db.session.count()).toBe(0);
    });

    it("çıkış oturumu kapatır; aynı belirteçle yenileme yapılamaz", async () => {
      const { body } = await register().expect(201);
      await http().post("/auth/logout").send({ refreshToken: body.refreshToken }).expect(204);
      await http().post("/auth/refresh").send({ refreshToken: body.refreshToken }).expect(401);
      // Tekrar çıkış yapmak hata vermez.
      await http().post("/auth/logout").send({ refreshToken: body.refreshToken }).expect(204);
    });

    it("hesap silinince oturumları da silinir", async () => {
      const { body } = await register().expect(201);
      await db.account.delete({ where: { id: body.account.id } });
      expect(await db.session.count()).toBe(0);
    });
  });
});
