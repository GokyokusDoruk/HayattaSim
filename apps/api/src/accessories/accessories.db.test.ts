import "reflect-metadata";
import type { INestApplication } from "@nestjs/common";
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
    clock.set("2026-10-18T10:00:00Z");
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
      .send({ name: `Oyuncu ${accounts}`, avatarId: "fox" })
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
    expect((await view(token).expect(200)).body).toEqual({ owned: [], equipped: {} });
  });

  it("verilen aksesuar envantere girer; ikinci kez verilmez", async () => {
    const { token, characterId } = await player();
    expect(await service.grant(characterId, "beanie", "grant")).toBe(true);
    expect(await service.grant(characterId, "beanie", "grant")).toBe(false);
    const body = (await view(token).expect(200)).body;
    expect(body.owned).toEqual([
      { id: "beanie", source: "grant", acquiredAt: expect.any(String), canWear: true },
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
    const at = new Date("2026-10-18T10:00:00Z");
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
    expect((await playerState(db, character, clock.now())).accessorySuccess).toEqual({
      physical: 4,
    });

    await unequip(token, "hat").expect(200);
    const after = await db.character.findUniqueOrThrow({ where: { id: characterId } });
    expect((await playerState(db, after, clock.now())).accessorySuccess).toEqual({ physical: 1 });
  });

  describe("günlük mağaza", () => {
    const shop = (token: string) => http().get("/shop").set("Authorization", `Bearer ${token}`);
    const buy = (token: string, accessoryId: string) =>
      http().post("/shop/buy").set("Authorization", `Bearer ${token}`).send({ accessoryId });
    const setCoins = (coins: number) => db.account.updateMany({ data: { coins } });

    it("giriş yapınca bugünün teklifi, bakiye ve yenilenme anı gelir", async () => {
      const { token } = await player();
      const body = (await shop(token).expect(200)).body;
      expect(body.date).toBe("2026-10-18");
      expect(body.refreshesAt).toBe("2026-10-18T21:00:00.000Z"); // ertesi gün 00:00 İstanbul
      expect(body.coins).toBe(0);
      // Meslek yok: yalnız herkesin giyebildiği aksesuarlar; katalogda tek nadirlik sıradan.
      expect(body.offers).toHaveLength(1);
      expect(body.offers[0]).toMatchObject({ rarity: "common", price: 150, owned: false });
    });

    it("yeterli coin varsa satın alınır: coin düşer, envantere girer, defterde kayıt olur", async () => {
      const { token, characterId } = await player();
      await setCoins(500);
      const offer = (await shop(token)).body.offers[0];
      const bought = await buy(token, offer.accessoryId).expect(200);
      expect(bought.body.coins).toBe(350);
      expect(bought.body.offers[0]).toMatchObject({ accessoryId: offer.accessoryId, owned: true });
      expect(await db.characterAccessory.findMany({ where: { characterId } })).toMatchObject([
        { accessoryId: offer.accessoryId, source: "shop" },
      ]);
      expect(
        await db.coinLedger.findMany({ where: { reason: "accessory_purchase" } }),
      ).toMatchObject([{ delta: -150, balanceAfter: 350 }]);
    });

    it("coin yetmezse, zaten sahipse ya da teklifte yoksa 409 ve hiçbir şey değişmez", async () => {
      const { token, characterId } = await player();
      const offer = (await shop(token)).body.offers[0];
      const poor = await buy(token, offer.accessoryId);
      expect(poor.status).toBe(409);
      expect(poor.body.code).toBe("NOT_ENOUGH_COINS");
      expect(await db.characterAccessory.count({ where: { characterId } })).toBe(0);

      expect((await buy(token, "worker-iron-man-mask")).body.code).toBe("NOT_IN_SHOP");
      expect((await buy(token, "yok-boyle-bir-sey")).body.code).toBe("NOT_IN_SHOP");

      await setCoins(1000);
      await buy(token, offer.accessoryId).expect(200);
      const again = await buy(token, offer.accessoryId);
      expect(again.body.code).toBe("ALREADY_OWNED");
      expect((await shop(token)).body.coins).toBe(850);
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
      clock.set("2026-10-19T10:00:00Z");
      // Erişim belirtecinin süresi doldu: yeniden giriş.
      const login = await http()
        .post("/auth/login")
        .send({ email: `oyuncu${accounts}@example.com`, password: "gizli-sifre-123" })
        .expect(200);
      const tomorrow = (await shop(login.body.accessToken as string).expect(200)).body;
      expect(tomorrow.date).toBe("2026-10-19");
    });

    it("giriş yapmadan mağaza açılmaz", async () => {
      await http().get("/shop").expect(401);
    });
  });

  it("giriş yapmadan envanter görülmez", async () => {
    await http().get("/accessories/me").expect(401);
  });
});
