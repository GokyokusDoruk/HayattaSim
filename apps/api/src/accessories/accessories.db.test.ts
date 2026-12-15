import "reflect-metadata";
import type { INestApplication } from "@nestjs/common";
import { accessoryById } from "@hayattasim/shared";
import { Test } from "@nestjs/testing";
import { PrismaPg } from "@prisma/adapter-pg";
import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { AuthModule } from "../auth/auth.module.js";
import { playerState } from "../characters/player-state.js";
import { CharactersModule } from "../characters/characters.module.js";
import { Clock, FakeClock } from "../clock/clock.js";
import { loadConfig } from "../config.js";
import { Database } from "../infra/infra.module.js";
import { APP_CONFIG } from "../tokens.js";
import { AccessoriesModule } from "./accessories.module.js";
import { AccessoriesService } from "./accessories.service.js";

// Aksesuar envanteri ve giyme kuralları gerçek veritabanıyla. DATABASE_URL_TEST yoksa atlanır.
const url = process.env.DATABASE_URL_TEST;

describe.skipIf(!url)("aksesuar envanteri", () => {
  const db = new Database({ adapter: new PrismaPg({ connectionString: url }) });
  const clock = new FakeClock();
  let app: INestApplication;
  let service: AccessoriesService;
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
        AccessoriesModule,
      ],
    }).compile();
    app = moduleRef.createNestApplication();
    await app.init();
    service = moduleRef.get(AccessoriesService);
  });

  beforeEach(async () => {
    clock.set("2026-10-19T10:00:00Z");
    await db.$executeRaw`TRUNCATE sessions, characters, seasons, accounts CASCADE`;
  });

  afterAll(async () => {
    await app?.close();
    await db.$disconnect();
  });

  let accounts = 0;
  /** Hesap + karakter açar; erişim belirteci ve karakter kimliğini döner. */
  async function player() {
    accounts += 1;
    const reg = await http()
      .post("/auth/register")
      .send({
        firstName: "Ada",
        lastName: "Yılmaz",
        email: `oyuncu${accounts}@example.com`,
        password: "gizli-sifre-123",
        ageConfirmed: true,
      })
      .expect(201);
    const token = reg.body.accessToken as string;
    const created = await http()
      .post("/characters")
      .set("Authorization", `Bearer ${token}`)
      .send({ name: `Oyuncu ${accounts}`, avatarId: "fox", gender: "male", skinTone: "tone3" })
      .expect(201);
    return { token, characterId: created.body.id as string };
  }

  const view = (token: string) =>
    http().get("/accessories/me").set("Authorization", `Bearer ${token}`);
  const equip = (token: string, accessoryId: string) =>
    http().post("/accessories/equip").set("Authorization", `Bearer ${token}`).send({ accessoryId });
  const unequip = (token: string, slot: string) =>
    http().post("/accessories/unequip").set("Authorization", `Bearer ${token}`).send({ slot });

  it("yeni karakterin envanteri boştur ve hiçbir şey giymez", async () => {
    const { token } = await player();
    expect((await view(token).expect(200)).body).toEqual({
      owned: [],
      equipped: {},
      outfits: [{}, {}, {}],
    });
  });

  it("verilen aksesuar envantere girer; aynısı tekrar verilirse adedi artar", async () => {
    const { token, characterId } = await player();
    expect(await service.grant(characterId, "beanie", "grant")).toBe(true);
    expect(await service.grant(characterId, "beanie", "grant")).toBe(false);
    const body = (await view(token).expect(200)).body;
    expect(body.owned).toEqual([
      {
        id: "beanie",
        quantity: 2,
        source: "grant",
        acquiredAt: expect.any(String),
        canWear: true,
      },
    ]);
    await expect(service.grant(characterId, "yok-boyle-bir-sey", "grant")).rejects.toThrow();
  });

  it("giyilir, aynı slottakinin yerine geçer ve çıkarılır", async () => {
    const { token, characterId } = await player();
    await service.grant(characterId, "beanie", "grant");
    await service.grant(characterId, "silver-earring", "grant");
    expect((await equip(token, "beanie").expect(200)).body.equipped).toEqual({ hat: "beanie" });
    expect((await equip(token, "silver-earring").expect(200)).body.equipped).toEqual({
      hat: "beanie",
      earring: "silver-earring",
    });

    expect((await unequip(token, "hat").expect(200)).body.equipped).toEqual({
      earring: "silver-earring",
    });
    expect((await unequip(token, "hat")).status).toBe(409);
    expect((await unequip(token, "hat")).body.code).toBe("NOT_WORN");
    await unequip(token, "kemer").expect(400);
  });

  it("kombin kaydedilir ve giyilir; elde kalmayan parça atlanır", async () => {
    const { token, characterId } = await player();
    const outfit = (path: string, index: number) =>
      http()
        .post(`/accessories/outfits/${path}`)
        .set("Authorization", `Bearer ${token}`)
        .send({ index });
    await service.grant(characterId, "beanie", "grant");
    await service.grant(characterId, "silver-earring", "grant");
    await equip(token, "beanie").expect(200);
    await equip(token, "silver-earring").expect(200);
    const saved = (await outfit("save", 1).expect(200)).body;
    expect(saved.outfits).toEqual([{}, { hat: "beanie", earring: "silver-earring" }, {}]);

    // Boş kombini giymek her şeyi çıkarır.
    expect((await outfit("wear", 0).expect(200)).body).toMatchObject({ equipped: {}, skipped: 0 });

    // Küpe satılınca kombin onsuz giyilir.
    await db.characterAccessory.delete({
      where: { characterId_accessoryId: { characterId, accessoryId: "silver-earring" } },
    });
    expect((await outfit("wear", 1).expect(200)).body).toMatchObject({
      equipped: { hat: "beanie" },
      skipped: 1,
    });
    await outfit("wear", 3).expect(400);
  });

  it("sahip olunmayan ya da bilinmeyen aksesuar giyilemez", async () => {
    const { token } = await player();
    expect((await equip(token, "beanie")).body.code).toBe("NOT_OWNED");
    expect((await equip(token, "yok-boyle-bir-sey")).body.code).toBe("UNKNOWN_ACCESSORY");
  });

  it("meslek aksesuarını yalnız o meslekteki oyuncu giyer", async () => {
    const { token, characterId } = await player();
    await service.grant(characterId, "worker-hardhat", "grant");
    expect((await view(token)).body.owned[0].canWear).toBe(false);
    const refused = await equip(token, "worker-hardhat");
    expect(refused.status).toBe(409);
    expect(refused.body.code).toBe("CANNOT_WEAR");

    await db.character.update({ where: { id: characterId }, data: { profession: "WORKER" } });
    expect((await view(token)).body.owned[0].canWear).toBe(true);
    expect((await equip(token, "worker-hardhat").expect(200)).body.equipped).toEqual({
      hat: "worker-hardhat",
    });
  });

  it("kimlik grubu aksesuarını yalnız o gruba en çok puan yatıran (mensup) oyuncu giyer", async () => {
    const { token, characterId } = await player();
    await db.identityGroup.createMany({
      skipDuplicates: true,
      data: [
        { id: "identity-solar-mysticism", category: "religion", name: { tr: "Güneş", en: "Sun" } },
        {
          id: "identity-mesopotamian-root",
          category: "religion",
          name: { tr: "Mezopotamya", en: "Mesopotamia" },
        },
      ],
    });
    await service.grant(characterId, "solar-hat", "grant");
    expect((await view(token)).body.owned[0].canWear).toBe(false);
    expect((await equip(token, "solar-hat")).body.code).toBe("CANNOT_WEAR");

    // Başka gruba yatırım: hâlâ giyemez. Güneş grubuna daha çok yatırınca mensup olur.
    const at = new Date("2026-10-19T10:00:00Z");
    await db.identityInvestment.create({
      data: { characterId, groupId: "identity-mesopotamian-root", amount: 100, reachedAt: at },
    });
    expect((await equip(token, "solar-hat")).status).toBe(409);
    await db.identityInvestment.create({
      data: { characterId, groupId: "identity-solar-mysticism", amount: 200, reachedAt: at },
    });
    expect((await equip(token, "solar-hat").expect(200)).body.equipped).toEqual({
      hat: "solar-hat",
    });
  });

  it("giyilenler görev başarı bonusuna girer; çıkarılınca kalkar", async () => {
    const { token, characterId } = await player();
    await db.character.update({ where: { id: characterId }, data: { profession: "WORKER" } });
    await service.grant(characterId, "worker-iron-man-mask", "grant");
    await service.grant(characterId, "sneakers", "grant");
    await equip(token, "worker-iron-man-mask").expect(200);
    await equip(token, "sneakers").expect(200);

    const character = await db.character.findUniqueOrThrow({ where: { id: characterId } });
    // Efsanevi +5, sıradan +1 (10 kademe, 2026-11-30).
    expect((await playerState(db, character, clock.now())).accessorySuccess).toEqual({
      physical: 6,
    });

    await unequip(token, "hat").expect(200);
    const after = await db.character.findUniqueOrThrow({ where: { id: characterId } });
    expect((await playerState(db, after, clock.now())).accessorySuccess).toEqual({ physical: 1 });
  });

  describe("satma", () => {
    const sell = (token: string, accessoryId: string) =>
      http()
        .post("/accessories/sell")
        .set("Authorization", `Bearer ${token}`)
        .send({ accessoryId });
    const coinsOf = async () => (await db.account.findFirstOrThrow()).coins;

    it("alış fiyatına satılır (eski değerin iki katı): bere 10'a alınır, 10'a satılır; adet düşer", async () => {
      const { token, characterId } = await player();
      await service.grant(characterId, "beanie", "grant");
      await service.grant(characterId, "beanie", "grant");
      const sold = await sell(token, "beanie").expect(200);
      expect(sold.body.coins).toBe(10);
      expect(sold.body.owned[0]).toMatchObject({ id: "beanie", quantity: 1 });
      expect(await coinsOf()).toBe(10);
      expect(await db.coinLedger.findMany({ where: { reason: "accessory_sale" } })).toMatchObject([
        { delta: 10, balanceAfter: 10 },
      ]);
      // Son kopya da satılır; satır silinir.
      const last = await sell(token, "beanie").expect(200);
      expect(last.body.owned).toEqual([]);
      expect(last.body.coins).toBe(20);
    });

    it("nadir ve efsanevi alış fiyatına satılır (30 / 100)", async () => {
      const { token, characterId } = await player();
      await db.character.update({ where: { id: characterId }, data: { profession: "WORKER" } });
      await service.grant(characterId, "worker-hat-rare", "grant").catch(() => {});
      await service.grant(characterId, "worker-welder-mask", "grant");
      await service.grant(characterId, "worker-iron-man-mask", "grant");
      expect((await sell(token, "worker-welder-mask").expect(200)).body.coins).toBe(30);
      expect((await sell(token, "worker-iron-man-mask").expect(200)).body.coins).toBe(130);
    });

    it("giyilen aksesuarın son kopyası satılamaz; fazlası satılır", async () => {
      const { token, characterId } = await player();
      await service.grant(characterId, "beanie", "grant");
      await equip(token, "beanie").expect(200);
      const refused = await sell(token, "beanie");
      expect(refused.status).toBe(409);
      expect(refused.body.code).toBe("WORN_LAST_COPY");
      expect(await coinsOf()).toBe(0);

      await service.grant(characterId, "beanie", "grant");
      await sell(token, "beanie").expect(200);
      expect((await view(token)).body.equipped).toEqual({ hat: "beanie" });
    });

    it("sahip olunmayan ya da bilinmeyen aksesuar satılamaz", async () => {
      const { token } = await player();
      expect((await sell(token, "beanie")).body.code).toBe("NOT_OWNED");
      expect((await sell(token, "yok-boyle-bir-sey")).body.code).toBe("UNKNOWN_ACCESSORY");
    });
  });

  describe("birleştirme", () => {
    const merge = (token: string, accessoryId: string) =>
      http()
        .post("/accessories/merge")
        .set("Authorization", `Bearer ${token}`)
        .send({ accessoryId });

    async function workerWith(accessoryId: string, copies: number) {
      const { token, characterId } = await player();
      await db.character.update({ where: { id: characterId }, data: { profession: "WORKER" } });
      for (let i = 0; i < copies; i += 1) await service.grant(characterId, accessoryId, "grant");
      return { token, characterId };
    }

    it("3 aynı aksesuar bir üst kademede (aynı slottan) bir aksesuara dönüşür", async () => {
      const { token } = await workerWith("worker-hardhat", 4);
      const res = await merge(token, "worker-hardhat").expect(200);
      // Sıradan baret → seyrek (Kaliteli) bir şapka.
      const result = accessoryById(res.body.result)!;
      expect([result.rarity, result.slot]).toEqual(["uncommon", "hat"]);
      const owned = Object.fromEntries(
        res.body.owned.map((o: { id: string; quantity: number }) => [o.id, o.quantity]),
      );
      expect(owned).toEqual({ "worker-hardhat": 1, [result.id]: 1 });
    });

    it("2 tane yetmez; egzotik birleştirilemez; giyilen son kopya harcanamaz", async () => {
      const { token } = await workerWith("worker-hardhat", 2);
      const few = await merge(token, "worker-hardhat");
      expect(few.status).toBe(409);
      expect(few.body.code).toBe("NOT_ENOUGH_COPIES");

      const top = await workerWith("worker-iron-man-mask~exotic", 3);
      expect((await merge(top.token, "worker-iron-man-mask~exotic")).body.code).toBe(
        "CANNOT_MERGE",
      );

      const worn = await workerWith("worker-hardhat", 3);
      await http()
        .post("/accessories/equip")
        .set("Authorization", `Bearer ${worn.token}`)
        .send({ accessoryId: "worker-hardhat" })
        .expect(200);
      expect((await merge(worn.token, "worker-hardhat")).body.code).toBe("WORN_LAST_COPY");
    });

    it("mitik eşya birleştirilince egzotik olur; mesleksiz oyuncu da üst kademeye çıkabilir", async () => {
      const mythic = await workerWith("worker-iron-man-mask~mythic", 3);
      const res = await merge(mythic.token, "worker-iron-man-mask~mythic").expect(200);
      expect(accessoryById(res.body.result)?.rarity).toBe("exotic");

      const { token, characterId } = await player();
      for (let i = 0; i < 3; i += 1) await service.grant(characterId, "sneakers", "grant");
      expect((await merge(token, "sneakers").expect(200)).body.result).toBe("sneakers~uncommon");
    });
  });

  describe("günlük mağaza", () => {
    const shop = (token: string) => http().get("/shop").set("Authorization", `Bearer ${token}`);
    const buy = (token: string, accessoryId: string) =>
      http().post("/shop/buy").set("Authorization", `Bearer ${token}`).send({ accessoryId });
    const setCoins = (coins: number) => db.account.updateMany({ data: { coins } });

    it("giriş yapınca bugünün teklifi, bakiye ve yenilenme anı gelir", async () => {
      const { token } = await player();
      const body = (await shop(token).expect(200)).body;
      expect(body.date).toBe("2026-10-19");
      expect(body.refreshesAt).toBe("2026-10-19T21:00:00.000Z"); // ertesi gün 00:00 İstanbul
      expect(body.coins).toBe(0);
      // Meslek yok: yalnız herkesin giyebildiği aksesuarlar; katalogda tek nadirlik sıradan.
      expect(body.offers).toHaveLength(1);
      expect(body.offers[0]).toMatchObject({ rarity: "common", price: 10, owned: 0 });
    });

    it("yeterli coin varsa satın alınır: coin düşer, envantere girer, defterde kayıt olur", async () => {
      const { token, characterId } = await player();
      await setCoins(500);
      const offer = (await shop(token)).body.offers[0];
      const bought = await buy(token, offer.accessoryId).expect(200);
      expect(bought.body.coins).toBe(490);
      expect(bought.body.offers[0]).toMatchObject({ accessoryId: offer.accessoryId, owned: 1 });
      expect(await db.characterAccessory.findMany({ where: { characterId } })).toMatchObject([
        { accessoryId: offer.accessoryId, source: "shop", quantity: 1 },
      ]);
      expect(
        await db.coinLedger.findMany({ where: { reason: "accessory_purchase" } }),
      ).toMatchObject([{ delta: -10, balanceAfter: 490 }]);
    });

    it("aynı ürün tekrar alınabilir; adet artar", async () => {
      const { token } = await player();
      await setCoins(100);
      const offer = (await shop(token)).body.offers[0];
      await buy(token, offer.accessoryId).expect(200);
      const second = await buy(token, offer.accessoryId).expect(200);
      expect(second.body.coins).toBe(80);
      expect(second.body.offers[0]).toMatchObject({ owned: 2 });
    });

    it("coin yetmezse ya da teklifte yoksa 409 ve hiçbir şey değişmez", async () => {
      const { token, characterId } = await player();
      const offer = (await shop(token)).body.offers[0];
      const poor = await buy(token, offer.accessoryId);
      expect(poor.status).toBe(409);
      expect(poor.body.code).toBe("NOT_ENOUGH_COINS");
      expect(await db.characterAccessory.count({ where: { characterId } })).toBe(0);

      expect((await buy(token, "worker-iron-man-mask")).body.code).toBe("NOT_IN_SHOP");
      expect((await buy(token, "yok-boyle-bir-sey")).body.code).toBe("NOT_IN_SHOP");

      expect((await shop(token)).body.coins).toBe(0);
    });

    it("İşçi'nin mağazasında meslek aksesuarları da çıkar; teklif ertesi gün yenilenir", async () => {
      const { token, characterId } = await player();
      await db.character.update({ where: { id: characterId }, data: { profession: "WORKER" } });
      const today = (await shop(token)).body.offers;
      expect(today.map((o: { rarity: string }) => o.rarity)).toEqual([
        "common",
        "rare",
        "legendary",
      ]);
      expect(today[2].accessoryId).toMatch(/^worker-/); // efsanevi işçi aksesuarı
      expect((await shop(token)).body.offers).toEqual(today); // aynı gün aynı teklif
      clock.set("2026-10-20T10:00:00Z");
      // Erişim belirtecinin süresi doldu: yeniden giriş.
      const login = await http()
        .post("/auth/login")
        .send({ email: `oyuncu${accounts}@example.com`, password: "gizli-sifre-123" })
        .expect(200);
      const tomorrow = (await shop(login.body.accessToken as string).expect(200)).body;
      expect(tomorrow.date).toBe("2026-10-20");
    });

    it("giriş yapmadan mağaza açılmaz", async () => {
      await http().get("/shop").expect(401);
    });
  });

  it("giriş yapmadan envanter görülmez", async () => {
    await http().get("/accessories/me").expect(401);
  });
});
