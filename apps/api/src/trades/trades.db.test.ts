import "reflect-metadata";
import type { INestApplication } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import type { TradeOfferEvent } from "@hayattasim/shared";
import { PrismaPg } from "@prisma/adapter-pg";
import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { Clock, FakeClock } from "../clock/clock.js";
import { loadConfig } from "../config.js";
import type { PointKind } from "../generated/prisma/client.js";
import { Database } from "../infra/infra.module.js";
import { Notifier } from "../realtime/realtime.js";
import { APP_CONFIG } from "../tokens.js";
import { TradesModule } from "./trades.module.js";

// Puan takasını gerçek veritabanıyla dener. DATABASE_URL_TEST yoksa atlanır.
const url = process.env.DATABASE_URL_TEST;

type Side = { kind: string; amount: number; received: number };
type TradeView = {
  id: string;
  player: { playerId: string; name: string };
  mine: boolean;
  give: Side;
  want: Side;
  status: string;
};
type Overview = {
  date: string;
  remainingToday: number;
  taxFree: boolean;
  wallets: Record<string, number>;
  incoming: TradeView[];
  outgoing: TradeView | null;
  completed: TradeView | null;
  friendsTradedToday: string[];
};

describe.skipIf(!url)("puan takası (görev 6.4)", () => {
  const db = new Database({ adapter: new PrismaPg({ connectionString: url }) });
  const clock = new FakeClock();
  const offers: { accountId: string; event: TradeOfferEvent }[] = [];
  const notifier = {
    taskFinished: async () => {},
    chatMessage: async () => {},
    tradeOffer: async (accountId: string, event: TradeOfferEvent) => {
      offers.push({ accountId, event });
    },
    groupTaskInvite: async () => {},
    groupTaskUpdate: async () => {},
  };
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
        TradesModule,
      ],
    })
      .overrideProvider(Notifier)
      .useValue(notifier)
      .compile();
    app = moduleRef.createNestApplication();
    await app.init();
  });

  beforeEach(async () => {
    clock.set("2026-10-19T10:00:00Z");
    offers.length = 0;
    await db.$executeRaw`TRUNCATE sessions, characters, seasons, accounts CASCADE`;
  });

  afterAll(async () => {
    await app?.close();
    await db.$disconnect();
  });

  let accounts = 0;
  type Player = { token: string; id: string; email: string; characterId: string };
  /** Karakteri olan, başlangıç puanını dağıtmış oyuncu ve bakiyeleri. */
  async function player(
    name: string,
    wallets: Partial<Record<PointKind, number>>,
  ): Promise<Player> {
    accounts += 1;
    const email = `tr${accounts}@example.com`;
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
    const account = await db.account.findUniqueOrThrow({ where: { email } });
    const character = await db.character.update({
      where: {
        accountId_seasonId: {
          accountId: account.id,
          seasonId: (await db.season.findFirstOrThrow()).id,
        },
      },
      data: { startingPointsAt: clock.now() },
    });
    await db.pointWallet.createMany({
      data: Object.entries(wallets).map(([kind, balance]) => ({
        characterId: character.id,
        kind: kind as PointKind,
        balance,
      })),
    });
    return { token, id: account.id, email, characterId: character.id };
  }
  const auth = (token: string) => ({ Authorization: `Bearer ${token}` });
  const login = async (email: string) =>
    (await http().post("/auth/login").send({ email, password: "gizli-sifre-123" }).expect(200)).body
      .accessToken as string;
  async function befriend(a: Player, b: Player, bName: string) {
    await http().post("/friends/requests").set(auth(a.token)).send({ name: bName }).expect(200);
    const incoming = (await http().get("/friends").set(auth(b.token)).expect(200)).body.incoming;
    await http().post(`/friends/requests/${incoming[0].id}/accept`).set(auth(b.token)).expect(200);
  }
  const overview = async (p: Player) =>
    (await http().get("/trades").set(auth(p.token)).expect(200)).body as Overview;
  const propose = (p: Player, to: Player, give: [string, number], want: [string, number]) =>
    http().post("/trades").set(auth(p.token)).send({
      playerId: to.id,
      giveKind: give[0],
      giveAmount: give[1],
      wantKind: want[0],
      wantAmount: want[1],
    });
  const accept = (p: Player, id: string) => http().post(`/trades/${id}/accept`).set(auth(p.token));
  const balances = async (p: Player) =>
    Object.fromEntries(
      (await db.pointWallet.findMany({ where: { characterId: p.characterId } })).map((w) => [
        w.kind,
        w.balance,
      ]),
    );

  async function pair() {
    const ada = await player("Ada", { physical: 500, mental: 50 });
    const can = await player("Can", { ideology: 300 });
    await befriend(ada, can, "Can");
    return { ada, can };
  }

  it("iki tarafa ulaşan puandan %25 vergi keser (100 → 75)", async () => {
    const { ada, can } = await pair();
    const sent = (await propose(ada, can, ["physical", 100], ["ideology", 100]).expect(200))
      .body as Overview;
    expect(sent.outgoing).toMatchObject({
      mine: true,
      give: { kind: "physical", amount: 100, received: 75 },
      want: { kind: "ideology", amount: 100, received: 75 },
    });
    expect(offers).toEqual([
      { accountId: can.id, event: { tradeId: sent.outgoing!.id, fromName: "Ada" } },
    ]);

    const incoming = (await overview(can)).incoming;
    expect(incoming).toHaveLength(1);
    expect(incoming[0]).toMatchObject({ mine: false, player: { name: "Ada" } });
    const done = (await accept(can, incoming[0]!.id).expect(200)).body as Overview;
    expect(done.completed?.status).toBe("ACCEPTED");
    expect(done.remainingToday).toBe(0);
    expect(done.wallets).toMatchObject({ physical: 75, ideology: 200 });

    expect(await balances(ada)).toEqual({ physical: 400, mental: 50, ideology: 75 });
    expect(await balances(can)).toEqual({ ideology: 200, physical: 75 });
    const ledger = await db.pointLedger.findMany({ where: { reason: "trade" } });
    expect(ledger.map((l) => l.delta).sort((a, b) => a - b)).toEqual([-100, -100, 75, 75]);
  });

  it("vergisi sıfırlanmış oyuncunun verdiği puan eksiksiz ulaşır; öteki taraf yine vergilenir", async () => {
    const { ada, can } = await pair();
    await db.account.update({ where: { id: ada.id }, data: { tradeTaxFree: true } });
    const sent = (await propose(ada, can, ["physical", 100], ["ideology", 100]).expect(200))
      .body as Overview;
    expect(sent.taxFree).toBe(true);
    expect(sent.outgoing).toMatchObject({
      give: { amount: 100, received: 100 },
      want: { amount: 100, received: 75 },
    });
    await accept(can, (await overview(can)).incoming[0]!.id).expect(200);
    expect(await balances(can)).toEqual({ ideology: 200, physical: 100 });
    expect(await balances(ada)).toEqual({ physical: 400, mental: 50, ideology: 75 });
  });

  it("vergiyi yukarı yuvarlar: 10 verene 7 ulaşır; miktarlar farklı olabilir", async () => {
    const { ada, can } = await pair();
    const { outgoing } = (await propose(ada, can, ["mental", 10], ["ideology", 30]).expect(200))
      .body as Overview;
    await accept(can, outgoing!.id).expect(200);
    expect(await balances(ada)).toMatchObject({ mental: 40, ideology: 22 });
    expect(await balances(can)).toMatchObject({ ideology: 270, mental: 7 });
  });

  it("karşı teklif: ilk teklif kapanır, yerine ilk oyuncuya yeni teklif gider; kabulde takas olur", async () => {
    const { ada, can } = await pair();
    const first = (await propose(ada, can, ["physical", 100], ["ideology", 100]).expect(200))
      .body as Overview;
    const counter = (id: string, p: Player, give: [string, number], want: [string, number]) =>
      http().post(`/trades/${id}/counter`).set(auth(p.token)).send({
        giveKind: give[0],
        giveAmount: give[1],
        wantKind: want[0],
        wantAmount: want[1],
      });
    // Aynı türü ver-iste ve teklif sahibinin kendi teklifine karşılık vermesi reddedilir.
    await counter(first.outgoing!.id, can, ["ideology", 50], ["ideology", 50]).expect(409);
    await counter(first.outgoing!.id, ada, ["physical", 50], ["ideology", 50]).expect(404);

    offers.length = 0;
    const back = (
      await counter(first.outgoing!.id, can, ["ideology", 80], ["physical", 60]).expect(200)
    ).body as Overview;
    expect(back.incoming).toHaveLength(0);
    expect(back.outgoing).toMatchObject({
      mine: true,
      give: { kind: "ideology", amount: 80, received: 60 },
      want: { kind: "physical", amount: 60, received: 45 },
    });
    expect(offers).toEqual([
      { accountId: ada.id, event: { tradeId: back.outgoing!.id, fromName: "Can" } },
    ]);
    expect(
      await db.tradeOffer.findUniqueOrThrow({ where: { id: first.outgoing!.id } }),
    ).toMatchObject({ status: "COUNTERED" });
    // İlk teklif artık kabul edilemez.
    await accept(can, first.outgoing!.id).expect(404);

    const adaView = await overview(ada);
    expect(adaView.incoming).toHaveLength(1);
    const done = (await accept(ada, adaView.incoming[0]!.id).expect(200)).body as Overview;
    expect(done.completed?.status).toBe("ACCEPTED");
    expect(await balances(ada)).toEqual({ physical: 440, mental: 50, ideology: 60 });
    expect(await balances(can)).toEqual({ ideology: 220, physical: 45 });
  });

  it("aynı tür, Mutluluk Sayısı ve 4'ten az puan takas edilmez", async () => {
    const { ada, can } = await pair();
    expect(
      (await propose(ada, can, ["physical", 100], ["physical", 100]).expect(409)).body.code,
    ).toBe("TRADE_SAME_KIND");
    await propose(ada, can, ["happiness", 100], ["ideology", 100]).expect(400);
    await propose(ada, can, ["physical", 3], ["ideology", 100]).expect(400);
  });

  it("yalnızca arkadaşla takas edilir", async () => {
    const ada = await player("Ada", { physical: 500 });
    const can = await player("Can", { ideology: 300 });
    expect(
      (await propose(ada, can, ["physical", 100], ["ideology", 100]).expect(409)).body.code,
    ).toBe("NOT_FRIENDS");
  });

  it("bakiye teklifte ve kabulde kontrol edilir", async () => {
    const { ada, can } = await pair();
    expect(
      (await propose(ada, can, ["physical", 501], ["ideology", 100]).expect(409)).body.code,
    ).toBe("INSUFFICIENT_POINTS");
    const { outgoing } = (await propose(ada, can, ["physical", 400], ["ideology", 301]).expect(200))
      .body as Overview;
    expect((await accept(can, outgoing!.id).expect(409)).body.code).toBe("INSUFFICIENT_POINTS");
    // Teklif puanı ayırmaz: Ada sonradan harcarsa kabul edilemez.
    await db.pointWallet.update({
      where: { characterId_kind: { characterId: can.characterId, kind: "ideology" } },
      data: { balance: 400 },
    });
    await db.pointWallet.update({
      where: { characterId_kind: { characterId: ada.characterId, kind: "physical" } },
      data: { balance: 100 },
    });
    expect((await accept(can, outgoing!.id).expect(409)).body.code).toBe(
      "INSUFFICIENT_POINTS_OTHER",
    );
    expect((await overview(can)).incoming).toHaveLength(1);
  });

  it("günde 1 takas: ikinci teklif ve kabul reddedilir, öteki teklifler iptal olur", async () => {
    const { ada, can } = await pair();
    const ece = await player("Ece", { team: 300 });
    await befriend(ece, ada, "Ada");
    await befriend(ece, can, "Can");
    const fromAda = (await propose(ada, can, ["physical", 100], ["ideology", 100]).expect(200)).body
      .outgoing as TradeView;
    const fromEce = (await propose(ece, ada, ["team", 100], ["physical", 100]).expect(200)).body
      .outgoing as TradeView;
    expect((await propose(ada, ece, ["mental", 10], ["team", 10]).expect(409)).body.code).toBe(
      "TRADE_PENDING_EXISTS",
    );

    await accept(can, fromAda.id).expect(200);
    // Ece, iki arkadaşının da bugünkü hakkının bittiğini görür.
    expect((await overview(ece)).friendsTradedToday.sort()).toEqual([ada.id, can.id].sort());
    // Ece'nin Ada'ya teklifi iptal oldu; Ada bugün başka takas yapamaz.
    expect((await overview(ada)).incoming).toEqual([]);
    expect((await accept(ada, fromEce.id).expect(404)).body.code).toBe("TRADE_NOT_FOUND");
    expect((await propose(ada, ece, ["mental", 10], ["team", 10]).expect(409)).body.code).toBe(
      "TRADE_DAILY_LIMIT",
    );
    expect((await propose(ece, can, ["team", 10], ["ideology", 10]).expect(409)).body.code).toBe(
      "TRADE_DAILY_LIMIT_OTHER",
    );

    // Ertesi gün hak yenilenir.
    clock.set("2026-10-19T21:00:00Z");
    ada.token = await login(ada.email);
    ece.token = await login(ece.email);
    expect((await overview(ada)).remainingToday).toBe(1);
    expect((await overview(ece)).friendsTradedToday).toEqual([]);
    await propose(ece, ada, ["team", 10], ["physical", 10]).expect(200);
  });

  it("aynı anda gelen iki kabulden yalnızca biri geçer", async () => {
    const { ada, can } = await pair();
    const ece = await player("Ece", { team: 300 });
    await befriend(ece, ada, "Ada");
    const a = (await propose(can, ada, ["ideology", 100], ["physical", 100]).expect(200)).body
      .outgoing as TradeView;
    const b = (await propose(ece, ada, ["team", 100], ["physical", 100]).expect(200)).body
      .outgoing as TradeView;
    const results = await Promise.all([accept(ada, a.id), accept(ada, b.id)]);
    // Kaybeden teklif, kazanan takas olunca iptal edilmiş olur.
    expect(results.map((r) => r.status).sort()).toEqual([200, 404]);
    expect(await db.tradeOffer.count({ where: { status: "ACCEPTED" } })).toBe(1);
    expect((await balances(ada)).physical).toBe(400);
  });

  it("dünkü teklif kabul edilemez; reddetme ve geri alma", async () => {
    const { ada, can } = await pair();
    const first = (await propose(ada, can, ["physical", 100], ["ideology", 100]).expect(200)).body
      .outgoing as TradeView;
    await http().post(`/trades/${first.id}/decline`).set(auth(can.token)).expect(200);
    expect((await overview(ada)).outgoing).toBeNull();

    const second = (await propose(ada, can, ["physical", 100], ["ideology", 100]).expect(200)).body
      .outgoing as TradeView;
    // Teklifi alan geri alamaz, veren alır.
    await http().delete(`/trades/${second.id}`).set(auth(can.token)).expect(404);
    await http().delete(`/trades/${second.id}`).set(auth(ada.token)).expect(200);

    const third = (await propose(ada, can, ["physical", 100], ["ideology", 100]).expect(200)).body
      .outgoing as TradeView;
    clock.set("2026-10-19T21:00:00Z");
    can.token = await login(can.email);
    expect((await overview(can)).incoming).toEqual([]);
    expect((await accept(can, third.id).expect(409)).body.code).toBe("TRADE_EXPIRED");
  });

  it("arkadaşlık bitince bekleyen teklif kabul edilemez", async () => {
    const { ada, can } = await pair();
    const offer = (await propose(ada, can, ["physical", 100], ["ideology", 100]).expect(200)).body
      .outgoing as TradeView;
    const friends = (await http().get("/friends").set(auth(ada.token)).expect(200)).body.friends;
    await http().delete(`/friends/${friends[0].friendshipId}`).set(auth(ada.token)).expect(200);
    expect((await accept(can, offer.id).expect(409)).body.code).toBe("NOT_FRIENDS");
  });
});
