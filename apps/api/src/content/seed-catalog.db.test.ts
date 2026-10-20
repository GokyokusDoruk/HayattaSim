import { type Catalog, loadCatalog } from "@hayattasim/content";
import { PrismaPg } from "@prisma/adapter-pg";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { PrismaClient } from "../generated/prisma/client.js";
import { seedCatalog } from "./seed-catalog.js";

// Katalog seed'ini gerçek veritabanında dener. DATABASE_URL_TEST yoksa atlanır.
const url = process.env.DATABASE_URL_TEST;

describe.skipIf(!url)("katalog seed'i", () => {
  const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: url }) });
  const catalog = loadCatalog();
  const t1 = new Date("2026-10-18T10:00:00Z");
  const t2 = new Date("2026-10-19T10:00:00Z");

  /** updatedAt dışında tüm tabloların içeriği. */
  const snapshot = async () => {
    const strip = <T extends { updatedAt: Date }>(rows: T[]) =>
      rows.map(({ updatedAt: _, ...r }) => r);
    const order = { orderBy: { id: "asc" } } as const;
    return {
      tasks: strip(await db.taskTemplate.findMany(order)),
      daily: strip(await db.dailyEvent.findMany(order)),
      personal: strip(await db.personalEvent.findMany(order)),
      groups: strip(await db.identityGroup.findMany(order)),
    };
  };

  beforeEach(async () => {
    await db.$executeRaw`TRUNCATE task_templates, daily_events, personal_events, identity_groups CASCADE`;
  });
  afterAll(() => db.$disconnect());

  it("kataloğu yazar; iki kez çalıştırmak aynı sonucu verir", async () => {
    const first = await seedCatalog(db, catalog, t1);
    expect(first.tasks).toEqual({ upserted: catalog.tasks.length, retired: 0 });
    const before = await snapshot();
    expect(before.tasks).toHaveLength(
      catalog.tasks.length + catalog.groupTasks.length + catalog.rareTasks.length,
    );
    expect(before.groups).toHaveLength(catalog.identityGroups.length);

    const second = await seedCatalog(db, catalog, t2);
    expect(second).toEqual(first);
    expect(await snapshot()).toEqual(before);
  });

  it("değişen metni günceller", async () => {
    await seedCatalog(db, catalog, t1);
    const [first, ...rest] = catalog.tasks;
    const renamed: Catalog = {
      ...catalog,
      tasks: [{ ...first!, title: { tr: "Yeni ad", en: "New name" } }, ...rest],
    };
    await seedCatalog(db, renamed, t2);
    const row = await db.taskTemplate.findUniqueOrThrow({ where: { id: first!.id } });
    expect(row.title).toEqual({ tr: "Yeni ad", en: "New name" });
  });

  it("katalogdan çıkan öğe silinmez, kullanımdan kalkar; geri gelince yeniden etkinleşir", async () => {
    await seedCatalog(db, catalog, t1);
    const [removed, ...rest] = catalog.dailyEvents;
    const summary = await seedCatalog(db, { ...catalog, dailyEvents: rest }, t2);
    expect(summary.dailyEvents).toEqual({ upserted: rest.length, retired: 1 });
    expect(summary.tasks.retired).toBe(0);
    const row = await db.dailyEvent.findUniqueOrThrow({ where: { id: removed!.id } });
    expect(row.retiredAt).toEqual(t2);

    await seedCatalog(db, catalog, t2);
    expect(
      (await db.dailyEvent.findUniqueOrThrow({ where: { id: removed!.id } })).retiredAt,
    ).toBeNull();
  });

  it("grup taskları ile normal tasklar birbirini kaldırmaz", async () => {
    await seedCatalog(db, catalog, t1);
    const summary = await seedCatalog(db, { ...catalog, groupTasks: [] }, t2);
    expect(summary.groupTasks).toEqual({ upserted: 0, retired: catalog.groupTasks.length });
    expect(summary.tasks.retired).toBe(0);
    expect(await db.taskTemplate.count({ where: { kind: "normal", retiredAt: null } })).toBe(
      catalog.tasks.length,
    );
  });
});
