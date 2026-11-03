import "reflect-metadata";
import type { INestApplication } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import { PrismaPg } from "@prisma/adapter-pg";
import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { AuthModule } from "../auth/auth.module.js";
import { Clock, FakeClock } from "../clock/clock.js";
import { loadConfig } from "../config.js";
import { Database } from "../infra/infra.module.js";
import { APP_CONFIG } from "../tokens.js";
import { CharactersModule } from "./characters.module.js";
import { CharactersService } from "./characters.service.js";

// Karakter oluşturmayı gerçek veritabanıyla dener. DATABASE_URL_TEST yoksa atlanır.
const url = process.env.DATABASE_URL_TEST;

describe.skipIf(!url)("karakter oluşturma", () => {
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
      ],
    }).compile();
    app = moduleRef.createNestApplication();
    await app.init();
  });

  beforeEach(async () => {
    clock.set("2026-10-19T10:00:00Z"); // pazartesi: sezonun 1. günü
    await db.$executeRaw`TRUNCATE sessions, characters, seasons, accounts CASCADE`;
  });

  afterAll(async () => {
    await app?.close();
    await db.$disconnect();
  });

  /** Yeni bir hesap açar ve erişim belirtecini döner. */
  let accounts = 0;
  async function signUp(): Promise<string> {
    accounts += 1;
    const res = await http()
      .post("/auth/register")
      .send({
        firstName: "Ada",
        lastName: "Yılmaz",
        email: `oyuncu${accounts}@example.com`,
        password: "gizli-sifre-123",
        ageConfirmed: true,
      })
      .expect(201);
    return res.body.accessToken as string;
  }

  const create = (token: string, body: object) =>
    http().post("/characters").set("Authorization", `Bearer ${token}`).send(body);
  const me = (token: string) =>
    http().get("/characters/me").set("Authorization", `Bearer ${token}`);

  it("karakter yokken null, oluşturduktan sonra karakteri döner", async () => {
    const token = await signUp();
    expect((await me(token).expect(200)).body).toEqual({ character: null });

    const res = await create(token, {
      name: "  Işık   34 ",
      avatarId: "fox",
      gender: "male",
      skinTone: "tone3",
    }).expect(201);
    const expected = {
      id: expect.any(String),
      name: "Işık 34",
      avatarId: "fox",
      gender: "male",
      skinTone: "tone3",
      seasonKey: "2026-10-19",
      birthDate: "2026-10-19",
      profession: null,
      startingPointsPending: true,
    };
    expect(res.body).toEqual(expected);
    expect((await me(token).expect(200)).body).toEqual({ character: expected });

    const stored = await db.character.findFirstOrThrow();
    expect(stored.displayNameKey).toBe("ışık 34");
  });

  it("cinsiyet ve ten rengi oluştururken seçilir, zorunludur ve sonra değişmez", async () => {
    const token = await signUp();
    // Seçim yapılmadan ya da geçersiz değerle karakter açılmaz.
    await create(token, { name: "Defne", avatarId: "owl" }).expect(400);
    await create(token, { name: "Defne", avatarId: "owl", gender: "x", skinTone: "tone5" }).expect(
      400,
    );
    await create(token, {
      name: "Defne",
      avatarId: "owl",
      gender: "female",
      skinTone: "tone9",
    }).expect(400);
    expect(await db.character.count()).toBe(0);

    const res = await create(token, {
      name: "Defne",
      avatarId: "owl",
      gender: "female",
      skinTone: "tone5",
    }).expect(201);
    expect(res.body).toMatchObject({ gender: "female", skinTone: "tone5" });
    // Görünümü değiştirecek bir uç nokta yoktur.
    await http()
      .patch("/characters/me/appearance")
      .set("Authorization", `Bearer ${token}`)
      .send({ gender: "male", skinTone: "tone1" })
      .expect(404);
    expect((await me(token)).body.character).toMatchObject({ gender: "female", skinTone: "tone5" });
  });

  it("doğum günü İstanbul takvimine göre yazılır", async () => {
    clock.set("2026-10-19T21:30:00Z"); // İstanbul 20 Ekim 00:30
    const res = await create(await signUp(), {
      name: "Gece Kuşu",
      avatarId: "owl",
      gender: "male",
      skinTone: "tone3",
    }).expect(201);
    expect(res.body.birthDate).toBe("2026-10-20");
  });

  it('"Işık" alınmışsa "ışık" ve "IŞIK" alınamaz', async () => {
    await create(await signUp(), {
      name: "Işık",
      avatarId: "fox",
      gender: "male",
      skinTone: "tone3",
    }).expect(201);
    for (const name of ["ışık", "IŞIK"]) {
      const res = await create(await signUp(), {
        name,
        avatarId: "owl",
        gender: "male",
        skinTone: "tone3",
      }).expect(409);
      expect(res.body.code).toBe("NAME_TAKEN");
    }
    // Türkçe kurala göre "Isik" ("ısik") farklı bir addır.
    await create(await signUp(), {
      name: "Isik",
      avatarId: "owl",
      gender: "male",
      skinTone: "tone3",
    }).expect(201);
  });

  it("bir hesap aynı sezonda ikinci karakteri açamaz", async () => {
    const token = await signUp();
    await create(token, { name: "Ada", avatarId: "fox", gender: "male", skinTone: "tone3" }).expect(
      201,
    );
    const res = await create(token, {
      name: "Başka Ad",
      avatarId: "fox",
      gender: "male",
      skinTone: "tone3",
    }).expect(409);
    expect(res.body.code).toBe("CHARACTER_EXISTS");
  });

  it("yeni sezonda karakter yoktur ve geçen sezonun adı yeniden alınabilir", async () => {
    const first = await signUp();
    await create(first, {
      name: "Işık",
      avatarId: "fox",
      gender: "male",
      skinTone: "tone3",
    }).expect(201);

    clock.set("2026-10-25T21:00:00Z"); // İstanbul pazartesi 26 Ekim 00:00: yeni sezon
    // Erişim belirteci 15 dakikalık; aynı hesapla yeniden giriş yapılır.
    const login = await http()
      .post("/auth/login")
      .send({ email: `oyuncu${accounts}@example.com`, password: "gizli-sifre-123" })
      .expect(200);
    expect((await me(login.body.accessToken).expect(200)).body).toEqual({ character: null });
    const res = await create(await signUp(), {
      name: "ışık",
      avatarId: "owl",
      gender: "male",
      skinTone: "tone3",
    }).expect(201);
    expect(res.body).toMatchObject({ seasonKey: "2026-10-26", birthDate: "2026-10-26" });
  });

  it("aynı anda aynı adı isteyen iki oyuncudan yalnızca biri alır", async () => {
    const [a, b] = await Promise.all([signUp(), signUp()]);
    const results = await Promise.all([
      create(a, { name: "Işık", avatarId: "fox", gender: "male", skinTone: "tone3" }),
      create(b, { name: "IŞIK", avatarId: "owl", gender: "male", skinTone: "tone3" }),
    ]);
    expect(results.map((r) => r.status).sort()).toEqual([201, 409]);
    expect(await db.character.count()).toBe(1);
  });

  it("geçersiz ad ve avatar alan hatasıyla reddedilir", async () => {
    const token = await signUp();
    const cases: [object, Record<string, string>][] = [
      [{ name: "Al", avatarId: "fox", gender: "male", skinTone: "tone3" }, { name: "tooShort" }],
      [
        { name: "Ada!", avatarId: "dragon", gender: "male", skinTone: "tone3" },
        { name: "invalidCharacters", avatarId: "invalid_value" },
      ],
      [{ name: "   ", avatarId: "fox", gender: "male", skinTone: "tone3" }, { name: "required" }],
      [
        {},
        {
          name: "invalid_type",
          avatarId: "invalid_value",
          gender: "invalid_value",
          skinTone: "invalid_value",
        },
      ],
    ];
    for (const [body, fields] of cases) {
      const res = await create(token, body).expect(400);
      expect(res.body).toMatchObject({ code: "VALIDATION_FAILED", fields });
    }
    expect(await db.character.count()).toBe(0);
  });

  it("giriş yapmadan karakter açılamaz", async () => {
    await http()
      .post("/characters")
      .send({ name: "Ada", avatarId: "fox", gender: "male", skinTone: "tone3" })
      .expect(401);
    await http().get("/characters/me").expect(401);
  });

  describe("zorunlu meslek (görev 3.6)", () => {
    // Karakter 19 Ekim'de doğar: 20 Ekim 2. gün (gençlik), 21 Ekim 3. gün (yetişkinlik).
    const DAY_10 = "2026-10-20T09:00:00Z";
    const DAY_11 = "2026-10-21T09:00:00Z";
    const choose = (token: string, body: object) =>
      http().post("/characters/me/profession").set("Authorization", `Bearer ${token}`).send(body);

    /** Karakter açar; erişim belirteci 15 dakikalık olduğundan saat ilerletilince yeniden girilir. */
    async function characterOn(day: string): Promise<{ token: string; accountId: string }> {
      const token = await signUp();
      await create(token, {
        name: `Oyuncu ${accounts}`,
        avatarId: "fox",
        gender: "male",
        skinTone: "tone3",
      }).expect(201);
      clock.set(day);
      const login = await http()
        .post("/auth/login")
        .send({ email: `oyuncu${accounts}@example.com`, password: "gizli-sifre-123" })
        .expect(200);
      const { accountId } = await db.character.findFirstOrThrow({ orderBy: { createdAt: "desc" } });
      return { token: login.body.accessToken as string, accountId };
    }

    const startCode = (accountId: string) =>
      app
        .get(CharactersService)
        .characterForTaskStart(accountId)
        .then(
          () => null,
          (err: { response?: { code?: string } }) => err.response?.code,
        );

    it("3. gün ve sonrasında meslek yokken task başlatma reddedilir", async () => {
      const { accountId } = await characterOn(DAY_11);
      expect(await startCode(accountId)).toBe("PROFESSION_REQUIRED");
    });

    it("gençlikte meslek istenmez ve seçilemez", async () => {
      const { token, accountId } = await characterOn(DAY_10);
      expect(await startCode(accountId)).toBeNull();
      const res = await choose(token, { profession: "ARTIST" }).expect(409);
      expect(res.body.code).toBe("PROFESSION_TOO_EARLY");
    });

    it("meslek seçilince task başlatılabilir; meslek bir daha değişmez", async () => {
      const { token, accountId } = await characterOn(DAY_11);
      const res = await choose(token, { profession: "WORKER" }).expect(200);
      expect(res.body.profession).toBe("WORKER");
      expect((await me(token).expect(200)).body.character.profession).toBe("WORKER");
      expect(await startCode(accountId)).toBeNull();
      const again = await choose(token, { profession: "ARTIST" }).expect(409);
      expect(again.body.code).toBe("PROFESSION_ALREADY_CHOSEN");
      const stored = await db.character.findFirstOrThrow({ where: { accountId } });
      expect(stored.professionChosenAt?.toISOString()).toBe("2026-10-21T09:00:00.000Z");
    });

    it("aynı anda iki seçimden yalnızca biri yazılır", async () => {
      const { token } = await characterOn(DAY_11);
      const results = await Promise.all([
        choose(token, { profession: "WORKER" }),
        choose(token, { profession: "ARTIST" }),
      ]);
      expect(results.map((r) => r.status).sort()).toEqual([200, 409]);
    });

    it("geçersiz meslek ve karaktersiz seçim reddedilir", async () => {
      const { token } = await characterOn(DAY_11);
      await choose(token, { profession: "PILOT" }).expect(400);
      await choose(token, {}).expect(400);
      await choose(await signUp(), { profession: "ARTIST" }).expect(404);
    });
  });
});
