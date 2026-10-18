import { PrismaPg } from "@prisma/adapter-pg";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { PrismaClient } from "../generated/prisma/client.js";

// Şema kısıtlarını gerçek veritabanında dener. DATABASE_URL_TEST tanımlı değilse atlanır;
// önce test veritabanına migration uygulanmalıdır:
//   DATABASE_URL=$DATABASE_URL_TEST pnpm db:migrate:deploy
const url = process.env.DATABASE_URL_TEST;

describe.skipIf(!url)("veritabanı şeması", () => {
  const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: url }) });

  beforeEach(async () => {
    await db.$executeRaw`TRUNCATE sessions, characters, seasons, accounts CASCADE`;
  });
  afterAll(() => db.$disconnect());

  const createAccount = (email: string) =>
    db.account.create({
      data: {
        email,
        firstName: "Ada",
        lastName: "Yılmaz",
        passwordHash: "test",
        ageConfirmedAt: new Date(),
      },
    });

  const createSeason = (key: string) =>
    db.season.create({
      data: {
        key,
        startsAt: new Date(`${key}-01T00:00:00+03:00`),
        endsAt: new Date(`${key}-28T00:00:00+03:00`),
      },
    });

  const createCharacter = (accountId: string, seasonId: string, displayName: string, key: string) =>
    db.character.create({
      data: {
        accountId,
        seasonId,
        displayName,
        displayNameKey: key,
        avatarId: "avatar-1",
        birthDate: new Date("2026-10-18"),
      },
    });

  it("yeni hesabın dili varsayılan olarak Türkçe", async () => {
    const account = await createAccount("ada@example.com");
    expect(account.language).toBe("tr");
  });

  it("aynı sezonda aynı ad anahtarı ikinci kez alınamaz, başka sezonda alınabilir", async () => {
    const [a, b] = [await createAccount("a@example.com"), await createAccount("b@example.com")];
    const [october, november] = [await createSeason("2026-10"), await createSeason("2026-11")];

    await createCharacter(a.id, october.id, "Işık", "ışık");
    await expect(createCharacter(b.id, october.id, "ışık", "ışık")).rejects.toMatchObject({
      code: "P2002",
    });
    await expect(createCharacter(b.id, november.id, "IŞIK", "ışık")).resolves.toBeDefined();
  });

  it("bir hesabın aynı sezonda ikinci karakteri olamaz", async () => {
    const account = await createAccount("a@example.com");
    const season = await createSeason("2026-10");

    await createCharacter(account.id, season.id, "Deniz", "deniz");
    await expect(createCharacter(account.id, season.id, "Toprak", "toprak")).rejects.toMatchObject({
      code: "P2002",
    });
  });

  it("hesap silinince karakterleri de silinir", async () => {
    const account = await createAccount("a@example.com");
    const season = await createSeason("2026-10");
    await createCharacter(account.id, season.id, "Deniz", "deniz");

    await db.account.delete({ where: { id: account.id } });
    expect(await db.character.count()).toBe(0);
  });
});
