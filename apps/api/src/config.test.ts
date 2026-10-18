import { describe, expect, it } from "vitest";
import { AppConfigError, loadConfig } from "./config.js";

const base = { DATABASE_URL: "postgresql://x", REDIS_URL: "redis://x" };

describe("loadConfig", () => {
  it("varsayılan port 3000", () => {
    expect(loadConfig(base).port).toBe(3000);
  });

  it("eksik değişkeni adıyla bildirir", () => {
    expect(() => loadConfig({ DATABASE_URL: "postgresql://x" })).toThrow(/REDIS_URL/);
  });

  it("geçersiz portu reddeder", () => {
    expect(() => loadConfig({ ...base, API_PORT: "abc" })).toThrow(AppConfigError);
  });
});
