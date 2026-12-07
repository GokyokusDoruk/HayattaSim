import "reflect-metadata";
import type { INestApplication } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import { loadCatalog } from "@hayattasim/content";
import { ACCESSORY_DROP_TIERS, accessoryById } from "@hayattasim/shared";
import { PrismaPg } from "@prisma/adapter-pg";
import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { AuthModule } from "../auth/auth.module.js";
import { CharactersModule } from "../characters/characters.module.js";
import { Clock, FakeClock } from "../clock/clock.js";
import { loadConfig } from "../config.js";
import { seedCatalog } from "../content/seed-catalog.js";
import { DailyEventsService } from "../events/daily-events.service.js";
import type { DailyEvent } from "../generated/prisma/client.js";
import { Database } from "../infra/infra.module.js";
import { JobsService } from "../jobs/jobs.module.js";
import type { ScheduledJob } from "../jobs/jobs.js";
import { Notifier, type TaskFinishedEvent } from "../realtime/realtime.js";
import { SkillsModule } from "../skills/skills.module.js";
import { APP_CONFIG } from "../tokens.js";
import { TaskResolveHandler } from "./task-resolve.handler.js";
import { TasksModule } from "./tasks.module.js";

// Task adaylarını ve başlatmayı gerçek veritabanı ve gerçek katalogla dener. DATABASE_URL_TEST yoksa atlanır.
const url = process.env.DATABASE_URL_TEST;
/** Aksesuar düşme zarı: şans tutmaz (diğer testlerde rastgele düşme sonucu bozmasın). */
const NO_DROP = () => 9_999;

const MIN = 60_000;

describe.skipIf(!url)("task adayları, başlatma ve bitiş (görev 4.2, 4.3)", () => {
  const db = new Database({ adapter: new PrismaPg({ connectionString: url }) });
  const clock = new FakeClock();
  // Kuyruk yerine eklenen işleri kaydeden sahte; `queueDown` iken Redis yokmuş gibi hata verir.
  const scheduled: ScheduledJob[] = [];
  let queueDown = false;
  const jobs = {
    schedule: async (job: ScheduledJob) => {
      if (queueDown) throw new Error("Redis yok");
      scheduled.push(job);
    },
  };
  // Worker'ın bildirimlerini kaydeden sahte.
  const notified: { accountId: string; event: TaskFinishedEvent }[] = [];
  const notifier = {
    taskFinished: async (accountId: string, event: TaskFinishedEvent) => {
      notified.push({ accountId, event });
    },
    chatMessage: async () => {},
    tradeOffer: async () => {},
    groupTaskInvite: async () => {},
    groupTaskUpdate: async () => {},
  };
  const resolver = new TaskResolveHandler(db, clock, notifier);
  // Günün eventi testlerde sabitlenir: varsayılan etkisiz "Sakin Gün", `dayEvents` ile güne göre başka.
  const dayEvents = new Map<string, string>();
  const dailyEvents = {
    today: async () => ({
      date: clock.today(),
      event: (await db.dailyEvent.findUniqueOrThrow({
        where: { id: dayEvents.get(clock.today()) ?? "daily-quiet-day" },
      })) as DailyEvent,
    }),
  };
  const config = loadConfig({
    DATABASE_URL: url ?? "postgres://unused",
    REDIS_URL: "redis://unused",
    RATE_LIMIT: "off",
    RARE_TASKS: "off",
  });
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
            { provide: JobsService, useValue: jobs },
            { provide: APP_CONFIG, useValue: config },
          ],
          exports: [Database, Clock, JobsService, APP_CONFIG],
        },
        AuthModule,
        CharactersModule,
        SkillsModule,
        TasksModule,
      ],
    })
      .overrideProvider(DailyEventsService)
      .useValue(dailyEvents)
      .overrideProvider(Notifier)
      .useValue(notifier)
      .compile();
    app = moduleRef.createNestApplication();
    await app.init();
    await db.$executeRaw`TRUNCATE task_templates, daily_events, personal_events, identity_groups CASCADE`;
    await seedCatalog(db, loadCatalog(), new Date("2026-10-19T00:00:00Z"));
  });

  beforeEach(async () => {
    resolver.random = NO_DROP;
    clock.set("2026-10-19T10:00:00Z"); // pazartesi, karakter bugün doğar: 1. gün, çocukluk
    scheduled.length = 0;
    notified.length = 0;
    queueDown = false;
    dayEvents.clear();
    await db.$executeRaw`TRUNCATE sessions, characters, seasons, accounts CASCADE`;
  });

  afterAll(async () => {
    await app?.close();
    await db.$disconnect();
  });

  let accounts = 0;
  /** Hesap, karakter ve başlangıç puanı (hepsi Fiziksel). `distribute` false ise puan dağıtılmaz. */
  async function player(distribute = true): Promise<{ email: string; token: string }> {
    accounts += 1;
    const email = `task${accounts}@example.com`;
    const res = await http()
      .post("/auth/register")
      .send({
        firstName: "Ada",
        lastName: "Yılmaz",
        email,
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
    if (distribute) {
      await http()
        .post("/skills/start")
        .set("Authorization", `Bearer ${token}`)
        .send({ physical: 1500, mental: 0, financial: 0 })
        .expect(200);
    }
    return { email, token };
  }

  /** Saat ilerletilince erişim belirteci (15 dk) geçersizleşir; yeniden giriş yapılır. */
  async function login(email: string): Promise<string> {
    const res = await http()
      .post("/auth/login")
      .send({ email, password: "gizli-sifre-123" })
      .expect(200);
    return res.body.accessToken as string;
  }

  const candidates = (token: string, category: string, difficulty: string) =>
    http()
      .get(`/tasks/candidates?category=${category}&difficulty=${difficulty}`)
      .set("Authorization", `Bearer ${token}`);
  const start = (token: string, body: object) =>
    http().post("/tasks/start").set("Authorization", `Bearer ${token}`).send(body);
  const active = (token: string) =>
    http().get("/tasks/active").set("Authorization", `Bearer ${token}`);

  /** Seçimin ilk adayını başlatır ve beklenen durum kodunu doğrular. */
  async function startFirst(token: string, category: string, difficulty: string, status: number) {
    const res = await candidates(token, category, difficulty).expect(200);
    return start(token, {
      category,
      difficulty,
      templateId: res.body.candidates[0].templateId,
    }).expect(status);
  }

  type Card = { templateId: string; mixed: boolean; categories: string[]; title: { tr: string } };

  describe("adaylar", () => {
    it("çocuklukta da 1 saf + 2 karma aday; ana kategori seçilen, kartta bonuslar uygulanmış", async () => {
      const { token } = await player();
      const res = await candidates(token, "physical", "easy").expect(200);
      const cards = res.body.candidates as (Card & Record<string, unknown>)[];
      expect(cards).toHaveLength(3);
      expect(new Set(cards.map((c) => c.templateId)).size).toBe(3);
      expect(cards.map((c) => c.categories.length)).toEqual([1, 2, 2]);
      for (const card of cards) {
        expect(card).toMatchObject({
          difficulty: "easy",
          // Kolay 2 saat ÷ GAME_SPEED(24) = 5 dk (ödül ve kayıp bölünmez); Zihni Açık yalnız zihinsel işi hızlandırır.
          durationMs: 5 * MIN,
          successPct: 75,
          endsAt: "2026-10-19T10:05:00.000Z",
          fitsSeason: true,
        });
        // Ana kategori Fiziksel; kolay task toplamı 60 puan (mutluluk dahil).
        expect(card.categories[0]).toBe("physical");
        const rewards = card.rewards as Record<string, number>;
        expect(Object.values(rewards).reduce((sum, n) => sum + n, 0)).toBe(60);
        expect(rewards.physical).toBeGreaterThan(rewards.mental ?? rewards.happiness ?? 0);
        expect(card.losses).toMatchObject({ physical: Math.ceil(rewards.physical! / 2) });
      }
      expect(res.body.slots).toEqual({ used: 0, total: 3 });
    });

    it("deneme ayarında 4. aday hep nadir ya da efsanevi; ikisi aynı anda çıkmaz, değerler kilitlenir", async () => {
      (config as { rareTasks: string }).rareTasks = "demo";
      try {
        const { token } = await player();
        const res = await candidates(token, "physical", "easy").expect(200);
        const cards = res.body.candidates as (Card & {
          rarity: string;
          rewards: Record<string, number>;
          losses: Record<string, number>;
          successPct: number;
          durationMs: number;
          breakdown: {
            base: { successPct: number };
            parts: { source: string; successPct: number }[];
          };
        })[];
        expect(cards).toHaveLength(4);
        // T47: temel şans + kaynak katkıları = karttaki şans.
        for (const c of cards) {
          const extra = c.breakdown.parts.reduce((sum, p) => sum + p.successPct, 0);
          expect(c.breakdown.base.successPct + extra).toBe(c.successPct);
        }
        expect(cards.slice(0, 3).map((c) => c.rarity)).toEqual(["common", "common", "common"]);
        const rare = cards[3]!;
        expect(["rare", "legendary"]).toContain(rare.rarity);
        // Kolay: 1 saatlik nadir (%50, 120) ya da efsanevi (%40, 480); Mutluluk her zaman var.
        // T69: seçilen zorluğa göre süre; yetenek yok.
        expect([50, 40]).toContain(rare.successPct);
        expect(rare.durationMs).toBe(3 * MIN); // 1 sa ÷ 24 = 2,5 dk, yukarı yuvarlanır
        expect(rare.rewards.happiness).toBeGreaterThan(0);
        expect(rare.losses.happiness).toBeGreaterThan(0);
        const sum = (a: Record<string, number>) => Object.values(a).reduce((x, y) => x + y, 0);
        expect(sum(rare.rewards)).toBeGreaterThanOrEqual(60);
        expect(sum(rare.losses)).toBeLessThan(sum(rare.rewards));
        // Aynı seçim değişmez; başlatılınca slotta aynı parıltı bilgisiyle durur.
        const again = (await candidates(token, "physical", "easy").expect(200)).body
          .candidates as Card[];
        expect(again.map((c) => c.templateId)).toEqual(cards.map((c) => c.templateId));
        const started = await http()
          .post("/tasks/start")
          .set("Authorization", `Bearer ${token}`)
          .send({ category: "physical", difficulty: "easy", templateId: rare.templateId })
          .expect(201);
        expect(started.body.run).toMatchObject({
          rarity: rare.rarity,
          successPct: rare.successPct,
          rewards: rare.rewards,
          losses: rare.losses,
        });
        const run = await db.taskRun.findFirstOrThrow({ where: { id: started.body.run.id } });
        expect(run.rarity).toBe(rare.rarity);
      } finally {
        (config as { rareTasks: string }).rareTasks = "off";
      }
    });

    it("adaylar (4. aday dahil) kategori ve zorluk başına saklanır; iş başlayınca değişmez, toplanınca yenilenir (T69)", async () => {
      (config as { rareTasks: string }).rareTasks = "demo";
      try {
        const { token } = await player();
        const ids = async (category: string, difficulty: string) =>
          (
            (await candidates(token, category, difficulty).expect(200)).body.candidates as Card[]
          ).map((c) => c.templateId);
        const physicalEasy = await ids("physical", "easy");
        expect(physicalEasy).toHaveLength(4); // deneme ayarında 4. aday hep çıkar
        // Başka kategori ve zorluğa bakmak bu seçimi değiştirmez.
        await ids("mental", "easy");
        await ids("physical", "hard");
        expect(await ids("physical", "easy")).toEqual(physicalEasy);
        const characterId = (await db.character.findFirstOrThrow()).id;
        // 4. aday zorluğa göre gelir (T72): Orta'da 2 ya da 4 saat, Zor'da 8 ya da 12 saat.
        const extra = async (category: string, difficulty: string) =>
          (
            (await candidates(token, category, difficulty).expect(200)).body.candidates as {
              durationMs: number;
            }[]
          )[3]!.durationMs / MIN;
        expect([5, 10]).toContain(await extra("financial", "medium"));
        expect([20, 30]).toContain(await extra("physical", "hard"));

        const run = (
          await start(token, {
            category: "physical",
            difficulty: "easy",
            templateId: physicalEasy[0]!,
          }).expect(201)
        ).body.run as { id: string };
        // İş sürerken adaylar silinmez.
        expect(await ids("physical", "easy")).toEqual(physicalEasy);
        const offers = (category: string) =>
          db.taskOffer.count({
            where: { characterId, category: category as "physical", difficulty: "easy" },
          });
        expect(await offers("physical")).toBe(1);
        // Bitirip toplayınca o kategori ve zorluğun adayları silinir; diğerleri kalır.
        await db.taskRun.update({
          where: { id: run.id },
          data: {
            status: "SUCCEEDED",
            roll: 0,
            startedAt: new Date(clock.now().getTime() - 2000),
            endsAt: new Date(clock.now().getTime() - 1000),
            resolvedAt: clock.now(),
          },
        });
        await http()
          .post(`/tasks/${run.id}/collect`)
          .set("Authorization", `Bearer ${token}`)
          .expect(200);
        expect(await offers("physical")).toBe(0);
        expect(await offers("mental")).toBe(1);
      } finally {
        (config as { rareTasks: string }).rareTasks = "off";
      }
    });

    it("aynı seçim için adaylar iş toplanana kadar değişmez", async () => {
      const { token } = await player();
      const ids = async () =>
        ((await candidates(token, "mental", "medium").expect(200)).body.candidates as Card[]).map(
          (c) => c.templateId,
        );
      const first = await ids();
      expect(await ids()).toEqual(first);
      expect(await ids()).toEqual(first);
    });

    it("yetişkinlikte 1 saf + 2 karma; başlıkta mensup olunan grubun adı yazar", async () => {
      const { email } = await player();
      const character = await db.character.findFirstOrThrow();
      await db.character.update({ where: { id: character.id }, data: { profession: "ARTIST" } });
      const group = await db.identityGroup.findFirstOrThrow({ where: { category: "religion" } });
      await db.identityInvestment.create({
        data: { characterId: character.id, groupId: group.id, amount: 100, reachedAt: clock.now() },
      });
      clock.set("2026-10-21T10:00:00Z"); // 3. gün
      const token = await login(email);

      const cards = (await candidates(token, "religion", "easy").expect(200)).body
        .candidates as Card[];
      expect(cards.map((c) => c.mixed)).toEqual([false, true, true]);
      expect(cards.every((c) => c.categories.includes("religion"))).toBe(true);
      const pure = cards[0]!;
      expect(pure.title.tr).toContain((group.name as { tr: string }).tr);
    });

    it("çocuklukta Din, Takım ve İdeoloji kapalı", async () => {
      const { token } = await player();
      for (const category of ["religion", "team", "ideology"]) {
        const res = await candidates(token, category, "easy").expect(409);
        expect(res.body.code).toBe("CATEGORY_LOCKED");
      }
    });

    it("başlangıç puanı dağıtılmadan ya da 3. günden sonra meslek seçilmeden task yok", async () => {
      const pending = await player(false);
      expect((await candidates(pending.token, "physical", "easy").expect(409)).body.code).toBe(
        "START_PENDING",
      );

      const { email } = await player();
      clock.set("2026-10-21T10:00:00Z");
      const token = await login(email);
      expect((await candidates(token, "physical", "easy").expect(409)).body.code).toBe(
        "PROFESSION_REQUIRED",
      );
    });

    it("geçersiz kategori ya da zorluk reddedilir", async () => {
      const { token } = await player();
      await candidates(token, "cooking", "easy").expect(400);
      await candidates(token, "physical", "extreme").expect(400);
    });
  });

  describe("başlatma", () => {
    it("aday başlatılır; değerler kilitlenir, adaylar yenilenir", async () => {
      const { token } = await player();
      const offered = (await candidates(token, "physical", "easy").expect(200)).body
        .candidates as Card[];
      const res = await start(token, {
        category: "physical",
        difficulty: "easy",
        templateId: offered[1]!.templateId,
      }).expect(201);
      expect(res.body.run).toMatchObject({
        templateId: offered[1]!.templateId,
        status: "RUNNING",
        successPct: 75,
        startedAt: "2026-10-19T10:00:00.000Z",
        endsAt: "2026-10-19T10:05:00.000Z",
      });
      expect(res.body.slots).toEqual({ used: 1, total: 3 });

      const list = (await active(token).expect(200)).body;
      expect(list.runs.map((r: { id: string }) => r.id)).toEqual([res.body.run.id]);

      // Aynı kategoriden aynı anda tek task (T69): ikinci Fiziksel başlatılamaz.
      const again = await start(token, {
        category: "physical",
        difficulty: "easy",
        templateId: offered[2]!.templateId,
      }).expect(409);
      expect(again.body.code).toBe("CATEGORY_BUSY");
      const busy = await candidates(token, "physical", "easy").expect(200);
      expect(busy.body.categoryBusy).toBe(true);
      expect((await candidates(token, "mental", "easy").expect(200)).body.categoryBusy).toBe(false);
    });

    it("aynı kategoriden aynı anda tek task: başka kategori başlar, toplayınca yenisi başlar (T69)", async () => {
      const { token } = await player();
      const first = (await startFirst(token, "physical", "easy", 201)).body.run as { id: string };
      // Zorluk fark etmez: Fiziksel Orta da engellenir.
      const refused = await startFirst(token, "physical", "medium", 409);
      expect(refused.body.code).toBe("CATEGORY_BUSY");
      await startFirst(token, "mental", "easy", 201);
      await db.taskRun.update({
        where: { id: first.id },
        data: {
          status: "SUCCEEDED",
          roll: 0,
          startedAt: new Date(clock.now().getTime() - 2000),
          endsAt: new Date(clock.now().getTime() - 1000),
          resolvedAt: clock.now(),
        },
      });
      // Biten ama toplanmamış task da kategoriyi tutar.
      expect((await startFirst(token, "physical", "medium", 409)).body.code).toBe("CATEGORY_BUSY");
      await http()
        .post(`/tasks/${first.id}/collect`)
        .set("Authorization", `Bearer ${token}`)
        .expect(200);
      await startFirst(token, "physical", "medium", 201);
    });

    it("sunulmamış şablon başlatılamaz", async () => {
      const { token } = await player();
      await candidates(token, "physical", "easy").expect(200);
      const res = await start(token, {
        category: "physical",
        difficulty: "easy",
        templateId: "task-not-offered",
      }).expect(409);
      expect(res.body.code).toBe("NOT_OFFERED");
    });

    /** Yetişkin (3. gün) ve meslekli oyuncu: 6 kategori de açık, slot sınırı denenebilir. */
    async function adult(): Promise<string> {
      const { email } = await player();
      const character = await db.character.findFirstOrThrow();
      await db.character.update({ where: { id: character.id }, data: { profession: "ARTIST" } });
      clock.set("2026-10-21T10:00:00Z");
      return login(email);
    }

    it("3 slot dolunca 4. task başlatılamaz", async () => {
      const token = await adult();
      for (const category of ["physical", "mental", "financial"]) {
        await startFirst(token, category, "easy", 201);
      }
      const res = await startFirst(token, "religion", "easy", 409);
      expect(res.body.code).toBe("SLOTS_FULL");
      expect((await active(token).expect(200)).body.slots).toEqual({ used: 3, total: 3 });
    });

    it("aynı anda gelen iki başlatmadan yalnızca biri son slotu alır", async () => {
      const token = await adult();
      await startFirst(token, "physical", "easy", 201);
      await startFirst(token, "mental", "easy", 201);
      const [a, b] = await Promise.all([
        candidates(token, "financial", "easy").expect(200),
        candidates(token, "religion", "easy").expect(200),
      ]);
      const results = await Promise.all([
        start(token, {
          category: "financial",
          difficulty: "easy",
          templateId: a.body.candidates[0].templateId,
        }),
        start(token, {
          category: "religion",
          difficulty: "easy",
          templateId: b.body.candidates[0].templateId,
        }),
      ]);
      expect(results.map((r) => r.status).sort()).toEqual([201, 409]);
      expect(await db.taskRun.count()).toBe(3);
    });

    it("sezon bitmeden bitmeyecek task başlatılamaz", async () => {
      const { email } = await player();
      const character = await db.character.findFirstOrThrow();
      await db.character.update({ where: { id: character.id }, data: { profession: "WORKER" } });
      // İstanbul 31 Ekim 23:55; sezon 1 Kasım 00:00 da biter. Kolay task (8 dk) yetişmez.
      clock.set("2026-10-25T20:55:00Z");
      const token = await login(email);
      const res = await candidates(token, "physical", "easy").expect(200);
      expect(res.body.candidates.every((c: { fitsSeason: boolean }) => !c.fitsSeason)).toBe(true);
      const refused = await start(token, {
        category: "physical",
        difficulty: "easy",
        templateId: res.body.candidates[0].templateId,
      }).expect(409);
      expect(refused.body.code).toBe("SEASON_ENDING");
      expect(await db.taskRun.count()).toBe(0);
    });
  });

  describe("günün eventi (görev 5.1)", () => {
    it("kart günün eventini taşır; gece yarısından sonra başlatılan task yeni günün eventini alır", async () => {
      dayEvents.set("2026-10-19", "daily-lucky-star"); // tüm tasklarda şans +10
      dayEvents.set("2026-10-20", "daily-downpour"); // Fiziksel süre +%10
      const { email } = await player();

      clock.set("2026-10-19T20:59:00Z"); // İstanbul 23:59
      let fresh = await login(email);
      // Finansal: çocuklukta süre bonusu yok; ertesi gün Fiziksel aynı anda başlayabilsin (T69).
      const before = (await candidates(fresh, "financial", "easy").expect(200)).body.candidates[0];
      expect(before).toMatchObject({ successPct: 85, durationMs: 5 * MIN });
      const lucky = await start(fresh, {
        category: "financial",
        difficulty: "easy",
        templateId: before.templateId,
      }).expect(201);
      expect(lucky.body.run.successPct).toBe(85);

      clock.set("2026-10-19T21:01:00Z"); // İstanbul 00:01, ertesi gün
      fresh = await login(email);
      const after = (await candidates(fresh, "physical", "easy").expect(200)).body.candidates[0];
      // Şans eski hâline döner. Yağmur Fiziksel süreyi %10 uzatır, ama 2. gün gençliktir ve
      // Fiziksel süreyi %10 kısaltır: ikisi birbirini götürür, süre 8 dk kalır.
      expect(after).toMatchObject({ successPct: 75, durationMs: 5 * MIN });
      await start(fresh, {
        category: "physical",
        difficulty: "easy",
        templateId: after.templateId,
      }).expect(201);

      const runs = await db.taskRun.findMany({ orderBy: { startedAt: "asc" } });
      expect(runs.map((r) => [r.dailyEventId, r.successPct])).toEqual([
        ["daily-lucky-star", 85],
        ["daily-downpour", 75],
      ]);
      // Gece yarısından önce başlayan task kendi gününün değerlerini korur.
      const shown = (await active(fresh).expect(200)).body.runs as { successPct: number }[];
      expect(shown.map((r) => r.successPct).sort()).toEqual([75, 85]);
    });
  });

  describe("bitiş ve toplama", () => {
    /** Başlangıç puanı dağıtılmış oyuncu için bir task başlatır ve şansını sabitler (100 → hep başarı). */
    async function running(successPct: number) {
      const { email, token } = await player();
      const res = await startFirst(token, "physical", "easy", 201);
      const run = await db.taskRun.update({ where: { id: res.body.run.id }, data: { successPct } });
      return { email, token, run };
    }
    /** Task bitiş anına gelir, iş çalışır; erişim belirteci süresi dolduğu için yeniden giriş yapılır. */
    async function finish(email: string, run: { id: string; endsAt: Date }) {
      clock.set(run.endsAt.toISOString());
      await resolver.process({ runId: run.id });
      return login(email);
    }
    const collect = (token: string, id: string) =>
      http().post(`/tasks/${id}/collect`).set("Authorization", `Bearer ${token}`);
    const wallet = async (characterId: string, kind: "physical" | "happiness") =>
      (await db.pointWallet.findUnique({ where: { characterId_kind: { characterId, kind } } }))
        ?.balance ?? 0;

    it("başarılı task aksesuar bulabilir: envantere girer, bildirimde kimliği gelir", async () => {
      const { email, run } = await running(100);
      resolver.random = () => 0; // şans zarı tutar, ilk aday düşer
      try {
        await finish(email, run);
      } finally {
        resolver.random = NO_DROP;
      }
      const found = await db.characterAccessory.findMany({
        where: { characterId: run.characterId },
      });
      expect(found).toHaveLength(1);
      expect(found[0]).toMatchObject({ source: "task" });
      expect(notified.at(-1)?.event.accessory).toBe(found[0]?.accessoryId);
    });

    it("düşen aksesuarın kademesi taskın nadirliğine göre tablodan seçilir", async () => {
      for (const rarity of ["common", "rare", "legendary"] as const) {
        await db.characterAccessory.deleteMany();
        const { email, run } = await running(100);
        // Nadir ve efsanevi aksesuarlar yalnız meslek ya da kimlik grubu içindir: meslek verilir.
        await db.character.update({
          where: { id: run.characterId },
          data: { profession: "WORKER" },
        });
        await db.taskRun.update({ where: { id: run.id }, data: { rarity } });
        resolver.random = () => 0;
        try {
          await finish(email, run);
        } finally {
          resolver.random = NO_DROP;
        }
        const found = await db.characterAccessory.findMany({
          where: { characterId: run.characterId },
        });
        expect(found).toHaveLength(1);
        // Zar hep 0: tablonun ilk dilimi (işin türüne ve zorluğuna göre).
        const { difficulty } = await db.taskRun.findUniqueOrThrow({ where: { id: run.id } });
        expect(accessoryById(found[0]?.accessoryId ?? "")?.rarity).toBe(
          ACCESSORY_DROP_TIERS[rarity][difficulty][0]?.rarity,
        );
      }
    });

    it("şans zarı tutmazsa ya da task başarısızsa aksesuar bulunmaz", async () => {
      const miss = await running(100);
      resolver.random = () => 9_999;
      const lost = await running(0);
      resolver.random = () => 0;
      try {
        await finish(lost.email, lost.run);
        resolver.random = () => 9_999;
        await finish(miss.email, miss.run);
      } finally {
        resolver.random = NO_DROP;
      }
      expect(await db.characterAccessory.count()).toBe(0);
      expect(notified.at(-1)?.event.accessory).toBeUndefined();
    });

    it("başlatınca bitiş işi bitiş anına kuyruğa eklenir", async () => {
      const { run } = await running(75);
      expect(scheduled).toEqual([
        { name: "task-resolve", key: run.id, data: { runId: run.id }, runAt: run.endsAt },
      ]);
    });

    it("kuyruğa eklenemese de task başlar; kurtarma taraması onu bulur", async () => {
      queueDown = true;
      const { token } = await player();
      const res = await startFirst(token, "physical", "easy", 201);
      expect(scheduled).toEqual([]);
      clock.set(res.body.run.endsAt);
      expect((await resolver.overdue(clock.now())).map((j) => j.key)).toEqual([res.body.run.id]);
    });

    it("bitince sonuç kaydedilir ama puan değişmez; slot toplanana kadar dolu kalır", async () => {
      const { email, run } = await running(100);
      const token = await finish(email, run);
      const rewards = run.rewards as Record<string, number>;

      const done = await db.taskRun.findUniqueOrThrow({ where: { id: run.id } });
      expect(done).toMatchObject({
        status: "SUCCEEDED",
        resolvedAt: run.endsAt,
        collectedAt: null,
      });
      expect(done.roll).toBeGreaterThanOrEqual(0);
      expect(await wallet(run.characterId, "physical")).toBe(1500);
      const list = (await active(token).expect(200)).body;
      expect(list.slots).toEqual({ used: 1, total: 3 });
      expect(list.runs[0]).toMatchObject({ status: "SUCCEEDED", result: rewards, collected: null });
    });

    it("Topla: kazanç bir kez eklenir; aynı anda iki istekten biri reddedilir", async () => {
      const { email, run } = await running(100);
      const token = await finish(email, run);
      // İş tekrar çalışsa da zar yeniden atılmaz, bildirim bir kez gider.
      const { roll } = await db.taskRun.findUniqueOrThrow({ where: { id: run.id } });
      await resolver.process({ runId: run.id });
      expect((await db.taskRun.findUniqueOrThrow({ where: { id: run.id } })).roll).toBe(roll);
      const { accountId } = await db.character.findUniqueOrThrow({
        where: { id: run.characterId },
      });
      expect(notified).toEqual([
        { accountId, event: { runId: run.id, status: "SUCCEEDED", title: run.title } },
      ]);

      const rewards = run.rewards as Record<string, number>;
      const results = await Promise.all([collect(token, run.id), collect(token, run.id)]);
      expect(results.map((r) => r.status).sort()).toEqual([200, 409]);
      const ok = results.find((r) => r.status === 200)!;
      expect(ok.body.run).toMatchObject({ collected: rewards });
      expect(ok.body.slots).toEqual({ used: 0, total: 3 });
      expect(results.find((r) => r.status === 409)!.body.code).toBe("ALREADY_COLLECTED");

      expect(await wallet(run.characterId, "physical")).toBe(1500 + rewards.physical!);
      expect(await wallet(run.characterId, "happiness")).toBe(rewards.happiness ?? 0);
      const ledger = await db.pointLedger.findMany({ where: { reason: "task_reward" } });
      expect(ledger.map((l) => [l.kind, l.delta]).sort()).toEqual(Object.entries(rewards).sort());
      expect(ledger.map((l) => l.idempotencyKey)).toContain(`task-reward:${run.id}:physical`);
      expect((await active(token).expect(200)).body.runs).toEqual([]);
    });

    it("Topla: başarısızlıkta kayıp düşülür; bakiye yetmezse bakiye kadar", async () => {
      const { email, run } = await running(0);
      await db.pointWallet.update({
        where: { characterId_kind: { characterId: run.characterId, kind: "physical" } },
        data: { balance: 15 },
      });
      const loss = Math.ceil((run.rewards as Record<string, number>).physical! / 2);
      const token = await finish(email, run);
      const list = (await active(token).expect(200)).body;
      expect(list.runs[0]).toMatchObject({
        status: "FAILED",
        result: { physical: -loss },
      });

      // Kart kaybı ödülün yarısı (30 ya da ★'ta 25); cepte 15 var, 15 düşülür.
      const res = await collect(token, run.id).expect(200);
      expect(res.body.run.collected).toEqual({ physical: -15 });
      expect(await wallet(run.characterId, "physical")).toBe(0);
      const ledger = await db.pointLedger.findMany({ where: { reason: "task_loss" } });
      expect(ledger.map((l) => [l.kind, l.delta, l.idempotencyKey])).toEqual([
        ["physical", -15, `task-loss:${run.id}:physical`],
      ]);
    });

    it("süren task toplanamaz; başkasının taskı bulunamaz", async () => {
      const { token, run } = await running(100);
      expect((await collect(token, run.id).expect(409)).body.code).toBe("TASK_RUNNING");
      const other = await player();
      expect((await collect(other.token, run.id).expect(404)).body.code).toBe("TASK_NOT_FOUND");
      await collect(token, "not-a-uuid").expect(400);
    });

    it("bitiş anından önce gelen iş hata verir, task sürer", async () => {
      const { run } = await running(100);
      await expect(resolver.process({ runId: run.id })).rejects.toThrow(/henüz bitmedi/);
      expect((await db.taskRun.findUniqueOrThrow({ where: { id: run.id } })).status).toBe(
        "RUNNING",
      );
    });

    it("kurtarma: yalnızca zamanı geçmiş ve bitmemiş tasklar döner", async () => {
      const { token, run } = await running(100);
      const later = await startFirst(token, "mental", "medium", 201); // T69: aynı kategori meşgulken başlatılamaz
      clock.set(run.endsAt.toISOString());
      expect((await resolver.overdue(clock.now())).map((j) => j.key)).toEqual([run.id]);
      await resolver.process({ runId: run.id });
      expect(await resolver.overdue(clock.now())).toEqual([]);
      expect(later.body.run.id).not.toBe(run.id);
    });

    it("silinmiş task için iş hiçbir şey yapmaz", async () => {
      await expect(
        resolver.process({ runId: "00000000-0000-7000-8000-000000000000" }),
      ).resolves.toBeUndefined();
    });
  });
});
