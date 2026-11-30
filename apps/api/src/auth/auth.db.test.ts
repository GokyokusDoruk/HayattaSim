import "reflect-metadata";
import type { INestApplication } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import { PrismaPg } from "@prisma/adapter-pg";
import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { AccountsModule } from "../accounts/accounts.module.js";
import { AccountDeletionService } from "../accounts/account-deletion.service.js";
import { GuestCleanupHandler } from "../accounts/guest-cleanup.handler.js";
import { Clock, FakeClock } from "../clock/clock.js";
import { loadConfig } from "../config.js";
import { Database } from "../infra/infra.module.js";
import { LogMailer, Mailer } from "../mail/mailer.js";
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
  let mailer: LogMailer;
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
      ],
    }).compile();
    mailer = moduleRef.get(Mailer, { strict: false }) as LogMailer;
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
        isGuest: false,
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

  describe("kullanıcı adı + şifre girişi (kayıtsız)", () => {
    const enter = (username: string, password: string, ageConfirmed = true) =>
      http().post("/auth/enter").send({ username, password, ageConfirmed });

    it("ilk girişte hesap açılır, sonra aynı ad ve şifreyle girilir; ad büyük/küçük harf duyarsız", async () => {
      const first = await enter("Deniz Kaya", "1234").expect(200);
      expect(first.body.account).toMatchObject({ firstName: "Deniz Kaya", isGuest: false });
      expect(first.body.refreshToken).toBeTruthy();
      const again = await enter("deniz kaya", "1234").expect(200);
      expect(again.body.account.id).toBe(first.body.account.id);
      expect(await db.account.count()).toBe(1);
    });

    it("alınmış ad yanlış şifreyle girilemez (yeni hesap açılmaz)", async () => {
      await enter("Ece", "dogru-sifre").expect(200);
      expect((await enter("Ece", "yanlis").expect(401)).body.code).toBe("INVALID_CREDENTIALS");
      expect(await db.account.count()).toBe(1);
      await enter("ECE", "dogru-sifre").expect(200);
    });

    it("geçersiz ad, kısa şifre ya da 13 yaş beyanı olmadan girilmez", async () => {
      await enter("a", "1234").expect(400);
      await enter("Ece", "123").expect(400);
      await enter("Ece", "1234", false).expect(400);
      expect(await db.account.count()).toBe(0);
    });
  });

  describe("misafir girişi", () => {
    const guest = (body: object = { name: "Misafir Ada", ageConfirmed: true }) =>
      http().post("/auth/guest").send(body);

    it("yalnızca karakter adıyla hesap açar: yer tutucu e-posta, kullanılamaz şifre, misafir işareti", async () => {
      const res = await guest().expect(201);
      expect(res.body.account).toMatchObject({ isGuest: true, firstName: "Misafir Ada" });
      expect(res.body.account.email).toMatch(/^guest-.+@guest.invalid$/);
      expect(res.body).toMatchObject({ accessToken: expect.any(String) });
      const stored = await db.account.findUniqueOrThrow({ where: { id: res.body.account.id } });
      expect(stored.isGuest).toBe(true);
      // Yer tutucu e-postayla şifreyle giriş yapılamaz.
      await login(stored.email, "herhangi-bir-sifre").expect(401);
      // Giriş yapılmış misafir /me ile kendini görür.
      const me = await http()
        .get("/me")
        .set("Authorization", `Bearer ${res.body.accessToken}`)
        .expect(200);
      expect(me.body.isGuest).toBe(true);
    });

    it("geçersiz ad ya da 13 yaş beyanı olmadan açılmaz", async () => {
      await guest({ name: "ab", ageConfirmed: true }).expect(400);
      await guest({ name: "Misafir Ada", ageConfirmed: false }).expect(400);
      await guest({ name: "Misafir Ada" }).expect(400);
      expect(await db.account.count()).toBe(0);
    });

    it("çıkış yapınca hesap ve oturumlar silinir", async () => {
      const res = await guest().expect(201);
      await http().post("/auth/logout").send({ refreshToken: res.body.refreshToken }).expect(204);
      expect(await db.account.count()).toBe(0);
      expect(await db.session.count()).toBe(0);
    });

    it("kayıtlı oyuncunun çıkışı hesabı silmez", async () => {
      const reg = await register().expect(201);
      await http().post("/auth/logout").send({ refreshToken: reg.body.refreshToken }).expect(204);
      expect(await db.account.count()).toBe(1);
    });

    it("24 saattir kullanılmayan misafir temizlik işiyle silinir, kullanılan ve kayıtlı kalır", async () => {
      const idle = await guest().expect(201);
      await register().expect(201);
      clock.set("2026-10-18T20:00:00Z");
      const active = await guest({ name: "Aktif Misafir", ageConfirmed: true }).expect(201);
      clock.set("2026-10-19T11:00:00Z"); // idle: 25 saat, active: 15 saat
      const handler = new GuestCleanupHandler(db, clock, new AccountDeletionService(db, clock));
      await handler.process();
      const ids = (await db.account.findMany({ select: { id: true } })).map((a) => a.id);
      expect(ids).not.toContain(idle.body.account.id);
      expect(ids).toContain(active.body.account.id);
      expect(await db.account.count()).toBe(2); // kayıtlı + aktif misafir
    });
  });

  describe("şifre sıfırlama (T33)", () => {
    const requestReset = (email: string) =>
      http().post("/auth/password-reset/request").send({ email });
    const resetWith = (token: string, password: string) =>
      http().post("/auth/password-reset/confirm").send({ token, password });
    const lastLinkToken = () => {
      const text = mailer.sent.at(-1)?.text ?? "";
      return /reset-password\?token=([\w-]+)/.exec(text)?.[1] ?? "";
    };

    beforeEach(() => {
      mailer.sent.length = 0;
    });

    it("bağlantı e-postaya gider; yeni şifreyle oturum açılır, eski şifre ve oturumlar geçmez", async () => {
      const { body } = await register().expect(201);
      await requestReset("ADA@example.com ").expect(204);
      expect(mailer.sent).toHaveLength(1);
      expect(mailer.sent[0]).toMatchObject({ to: "ada@example.com" });
      expect(mailer.sent[0]?.text).toContain("http://localhost:8081/reset-password?token=");
      const token = lastLinkToken();

      const res = await resetWith(token, "yeni-sifre-456").expect(200);
      expect(res.body.account.email).toBe("ada@example.com");
      expect(res.body.accessToken).toEqual(expect.any(String));
      await http().post("/auth/refresh").send({ refreshToken: body.refreshToken }).expect(401);
      await login("ada@example.com", "gizli-sifre-123").expect(401);
      await login("ada@example.com", "yeni-sifre-456").expect(200);
      // Bağlantı bir kez kullanılır.
      const again = await resetWith(token, "baska-sifre-789").expect(400);
      expect(again.body.code).toBe("INVALID_RESET_TOKEN");
    });

    it("kayıtlı olmayan e-postaya da 204 döner ama e-posta gitmez", async () => {
      await requestReset("yok@example.com").expect(204);
      expect(mailer.sent).toHaveLength(0);
    });

    it("dakikada bir e-posta; bağlantı 30 dakika sonra geçmez", async () => {
      await register().expect(201);
      await requestReset("ada@example.com").expect(204);
      await requestReset("ada@example.com").expect(204);
      expect(mailer.sent).toHaveLength(1);
      const token = lastLinkToken();
      clock.advance(30 * MINUTE + 1000);
      expect((await resetWith(token, "yeni-sifre-456").expect(400)).body.code).toBe(
        "INVALID_RESET_TOKEN",
      );
      await requestReset("ada@example.com").expect(204);
      expect(mailer.sent).toHaveLength(2);
    });

    it("kısa şifreyi ve geçersiz belirteci reddeder", async () => {
      await register().expect(201);
      await requestReset("ada@example.com").expect(204);
      expect((await resetWith(lastLinkToken(), "kisa").expect(400)).body.fields).toEqual({
        password: "too_small",
      });
      await resetWith("uydurma", "yeni-sifre-456").expect(400);
    });
  });
});
