import type { Catalog, CatalogName } from "@hayattasim/content";
import { rareDifficulty } from "@hayattasim/shared";
import { Prisma, type PrismaClient } from "../generated/prisma/client.js";

/** Katalog başına yazılan (eklenen ya da güncellenen) ve kullanımdan kaldırılan öğe sayısı. */
export type SeedSummary = Record<CatalogName, { upserted: number; retired: number }>;

type Tx = Prisma.TransactionClient;

/** Katalogda artık olmayan etkin öğelerin koşulu (geri gelenler upsert'te yeniden etkinleşir). */
const missing = (ids: string[]) => ({ id: { notIn: ids }, retiredAt: null });

/**
 * Katalogları kimliğe göre veritabanına yazar (upsert). Tekrar çalıştırılabilir: aynı katalogla
 * ikinci çalıştırma aynı tabloları üretir. Tek işlemde çalışır; hata olursa hiçbir şey yazılmaz.
 */
export async function seedCatalog(
  db: PrismaClient,
  catalog: Catalog,
  now: Date,
): Promise<SeedSummary> {
  return db.$transaction(
    async (tx: Tx) => {
      const summary = {} as SeedSummary;

      for (const [kind, items] of [
        ["normal", catalog.tasks],
        ["group", catalog.groupTasks],
      ] as const) {
        for (const t of items) {
          const data = {
            kind,
            pattern: t.pattern,
            categories: [...t.categories],
            difficulty: t.difficulty,
            stages: t.stages,
            happiness: t.happiness,
            title: t.title,
            skills: t.skills ?? Prisma.DbNull,
            retiredAt: null,
          };
          await tx.taskTemplate.upsert({
            where: { id: t.id },
            create: { id: t.id, ...data },
            update: data,
          });
        }
        const { count: retired } = await tx.taskTemplate.updateMany({
          where: { kind, ...missing(items.map((t) => t.id)) },
          data: { retiredAt: now },
        });
        summary[kind === "normal" ? "tasks" : "groupTasks"] = { upserted: items.length, retired };
      }

      for (const t of catalog.rareTasks) {
        const data = {
          kind: t.rarity,
          pattern: "C" as const,
          categories: [...t.categories],
          difficulty: rareDifficulty(t.hours),
          stages: t.stages,
          happiness: true,
          hours: t.hours,
          title: t.title,
          skills: t.skills ?? Prisma.DbNull,
          retiredAt: null,
        };
        await tx.taskTemplate.upsert({
          where: { id: t.id },
          create: { id: t.id, ...data },
          update: data,
        });
      }
      summary.rareTasks = {
        upserted: catalog.rareTasks.length,
        retired: (
          await tx.taskTemplate.updateMany({
            where: {
              kind: { in: ["rare", "legendary"] },
              ...missing(catalog.rareTasks.map((t) => t.id)),
            },
            data: { retiredAt: now },
          })
        ).count,
      };

      for (const e of catalog.dailyEvents) {
        const data = {
          size: e.size,
          name: e.name,
          effects: e.effects,
          specials: e.specials ?? [],
          retiredAt: null,
        };
        await tx.dailyEvent.upsert({
          where: { id: e.id },
          create: { id: e.id, ...data },
          update: data,
        });
      }
      summary.dailyEvents = {
        upserted: catalog.dailyEvents.length,
        retired: (
          await tx.dailyEvent.updateMany({
            where: missing(catalog.dailyEvents.map((e) => e.id)),
            data: { retiredAt: now },
          })
        ).count,
      };

      for (const e of catalog.personalEvents) {
        const data = {
          stages: e.stages,
          professions: e.professions ?? [],
          situation: e.situation,
          options: e.options as unknown as Prisma.InputJsonValue,
          retiredAt: null,
        };
        await tx.personalEvent.upsert({
          where: { id: e.id },
          create: { id: e.id, ...data },
          update: data,
        });
      }
      summary.personalEvents = {
        upserted: catalog.personalEvents.length,
        retired: (
          await tx.personalEvent.updateMany({
            where: missing(catalog.personalEvents.map((e) => e.id)),
            data: { retiredAt: now },
          })
        ).count,
      };

      for (const g of catalog.identityGroups) {
        const data = { category: g.category, name: g.name, retiredAt: null };
        await tx.identityGroup.upsert({
          where: { id: g.id },
          create: { id: g.id, ...data },
          update: data,
        });
      }
      summary.identityGroups = {
        upserted: catalog.identityGroups.length,
        retired: (
          await tx.identityGroup.updateMany({
            where: missing(catalog.identityGroups.map((g) => g.id)),
            data: { retiredAt: now },
          })
        ).count,
      };

      return summary;
    },
    { timeout: 60_000 },
  );
}
