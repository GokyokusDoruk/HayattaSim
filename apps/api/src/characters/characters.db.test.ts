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
              useValue: loadConfig({ DATABASE_URL: url, REDIS_URL: "redis://unused" }),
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
    clock.set("2026-10-18T10:00:00Z");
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

    const res = await create(token, { name: "  Işık   34 ", avatarId: "fox" }).expect(201);
    const expected = {
      id: expect.any(String),
      name: "Işık 34",
      avatarId: "fox",
      seasonKey: "2026-10",
      birthDate: "2026-10-18",
      profession: null,
      startingPointsPending: true,
    };
    expect(res.body).toEqual(expected);
    expect((await me(token).expect(200)).body).toEqual({ character: expected });

    const stored = await db.character.findFirstOrThrow();
    expect(stored.displayNameKey).toBe("ışık 34");
  });

  it("doğum günü İstanbul takvimine göre yazılır", async () => {
    clock.set("2026-10-18T21:30:00Z"); // İstanbul 19 Ekim 00:30
    const res = await create(await signUp(), { name: "Gece Kuşu", avatarId: "owl" }).expect(201);
    expect(res.body.birthDate).toBe("2026-10-19");
  });

  it('"Işık" alınmışsa "ışık" ve "IŞIK" alınamaz', async () => {
    await create(await signUp(), { name: "Işık", avatarId: "fox" }).expect(201);
    for (const name of ["ışık", "IŞIK"]) {
      const res = await create(await signUp(), { name, avatarId: "owl" }).expect(409);
      expect(res.body.code).toBe("NAME_TAKEN");
    }
    // Türkçe kurala göre "Isik" ("ısik") farklı bir addır.
    await create(await signUp(), { name: "Isik", avatarId: "owl" }).expect(201);
  });

  it("bir hesap aynı sezonda ikinci karakteri açamaz", async () => {
    const token = await signUp();
    await create(token, { name: "Ada", avatarId: "fox" }).expect(201);
    const res = await create(token, { name: "Başka Ad", avatarId: "fox" }).expect(409);
    expect(res.body.code).toBe("CHARACTER_EXISTS");
  });

  it("yeni sezonda karakter yoktur ve geçen sezonun adı yeniden alınabilir", async () => {
    const first = await signUp();
    await create(first, { name: "Işık", avatarId: "fox" }).expect(201);

    clock.set("2026-10-31T21:00:00Z"); // İstanbul 1 Kasım 00:00
    // Erişim belirteci 15 dakikalık; aynı hesapla yeniden giriş yapılır.
    const login = await http()
      .post("/auth/login")
      .send({ email: `oyuncu${accounts}@example.com`, password: "gizli-sifre-123" })
      .expect(200);
    expect((await me(login.body.accessToken).expect(200)).body).toEqual({ character: null });
    const res = await create(await signUp(), { name: "ışık", avatarId: "owl" }).expect(201);
    expect(res.body).toMatchObject({ seasonKey: "2026-11", birthDate: "2026-11-01" });
  });

  it("aynı anda aynı adı isteyen iki oyuncudan yalnızca biri alır", async () => {
    const [a, b] = await Promise.all([signUp(), signUp()]);
    const results = await Promise.all([
      create(a, { name: "Işık", avatarId: "fox" }),
      create(b, { name: "IŞIK", avatarId: "owl" }),
    ]);
    expect(results.map((r) => r.status).sort()).toEqual([201, 409]);
    expect(await db.character.count()).toBe(1);
  });

  it("geçersiz ad ve avatar alan hatasıyla reddedilir", async () => {
    const token = await signUp();
    const cases: [object, Record<string, string>][] = [
      [{ name: "Al", avatarId: "fox" }, { name: "tooShort" }],
      [
        { name: "Ada!", avatarId: "dragon" },
        { name: "invalidCharacters", avatarId: "invalid_value" },
      ],
      [{ name: "   ", avatarId: "fox" }, { name: "required" }],
      [{}, { name: "invalid_type", avatarId: "invalid_value" }],
    ];
    for (const [body, fields] of cases) {
      const res = await create(token, body).expect(400);
      expect(res.body).toMatchObject({ code: "VALIDATION_FAILED", fields });
    }
    expect(await db.character.count()).toBe(0);
  });

  it("giriş yapmadan karakter açılamaz", async () => {
    await http().post("/characters").send({ name: "Ada", avatarId: "fox" }).expect(401);
    await http().get("/characters/me").expect(401);
  });
});
