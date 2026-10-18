import swc from "unplugin-swc";
import { defineConfig } from "vitest/config";

// NestJS bağımlılık enjeksiyonu decorator metadata'sına ihtiyaç duyar; esbuild bunu
// üretmediği için testler SWC ile derlenir.
export default defineConfig({
  plugins: [swc.vite({ module: { type: "es6" } })],
  test: {
    include: ["src/**/*.test.ts"],
    // Veritabanı testleri aynı test veritabanını boşaltıp doldurur; dosyalar sırayla çalışsın.
    fileParallelism: false,
  },
});
