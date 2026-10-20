import { resolve } from "node:path";
import { defineConfig, devices } from "@playwright/test";

// Web smoke testleri (görev 8.2). Önce `pnpm build` (API + Expo web çıktısı), veritabanı
// migration'ları ve seed hazır olmalı; Postgres ve Redis açık olmalı (`pnpm services:up`).
// API ve web sunucusu testten önce kendiliğinden açılır; zaten açıksa (ör. `pnpm dev:web`) onlar
// kullanılır.
const root = resolve(import.meta.dirname, "../..");
const ci = !!process.env.CI;

export default defineConfig({
  testDir: "tests",
  timeout: 60_000,
  expect: { timeout: 10_000 },
  fullyParallel: false,
  workers: 1,
  retries: ci ? 1 : 0,
  forbidOnly: ci,
  reporter: ci ? [["list"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL: "http://localhost:8081",
    locale: "tr-TR",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    ...devices["Desktop Chrome"],
    launchOptions: process.env.PLAYWRIGHT_CHROMIUM_PATH
      ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH }
      : {},
  },
  webServer: [
    {
      command: "node apps/api/dist/main.js",
      cwd: root,
      // Testlerde nadir 4. aday çıkmasın (rastgele kart sayısı).
      env: { RARE_TASKS: "off" },
      url: "http://localhost:3000/health",
      reuseExistingServer: true,
      timeout: 60_000,
    },
    {
      command: "node apps/e2e/scripts/serve-web.mjs apps/mobile/dist 8081",
      cwd: root,
      url: "http://localhost:8081",
      reuseExistingServer: true,
    },
  ],
});
