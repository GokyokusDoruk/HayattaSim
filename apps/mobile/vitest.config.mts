import { defineConfig } from "vitest/config";

// Şimdilik yalnızca saf mantık (React Native bileşeni içermeyen) dosyalar test edilir.
export default defineConfig({
  test: {
    include: ["src/**/*.test.ts"],
  },
});
