import { existsSync } from "node:fs";
import { defineConfig } from "prisma/config";

// Kök klasördeki .env dosyası (varsa) okunur; zaten tanımlı değişkenler ezilmez.
const envFile = new URL("../../.env", import.meta.url);
if (existsSync(envFile)) process.loadEnvFile(envFile);

export default defineConfig({
  schema: "prisma/schema.prisma",
  // `prisma migrate reset` sonunda katalogları yeniden yazar (önce `pnpm build` gerekir).
  migrations: { path: "prisma/migrations", seed: "node dist/seed.js" },
  // `prisma generate` veritabanına bağlanmaz; adres yalnızca migrate komutlarında gerekir.
  datasource: { url: process.env.DATABASE_URL ?? "" },
});
