// `pnpm db:seed`: içerik kataloglarını doğrular ve veritabanına yazar. Katalogda tek bir hata
// varsa hiçbir şey yazılmaz. Tekrar çalıştırmak güvenlidir.

import { existsSync } from "node:fs";
import { loadCatalog } from "@hayattasim/content";
import { PrismaPg } from "@prisma/adapter-pg";
import { seedCatalog } from "./content/seed-catalog.js";
import { PrismaClient } from "./generated/prisma/client.js";

// Kök klasördeki .env dosyası (varsa) okunur; zaten tanımlı değişkenler ezilmez.
const envFile = new URL("../../../.env", import.meta.url);
if (existsSync(envFile)) process.loadEnvFile(envFile);

const url = process.env.DATABASE_URL;
if (!url) throw new Error("DATABASE_URL tanımlı değil (.env dosyasını kontrol et)");

const catalog = loadCatalog();
const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: url }) });
try {
  const summary = await seedCatalog(db, catalog, new Date());
  for (const [table, { upserted, retired }] of Object.entries(summary)) {
    console.log(
      `${table}: ${upserted} yazıldı${retired ? `, ${retired} kullanımdan kaldırıldı` : ""}`,
    );
  }
} finally {
  await db.$disconnect();
}
