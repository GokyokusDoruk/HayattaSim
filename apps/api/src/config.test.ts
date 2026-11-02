import { describe, expect, it } from "vitest";
import { AppConfigError, DEV_JWT_SECRET, loadConfig } from "./config.js";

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

describe("loadConfig: kimlik doğrulama", () => {
  it("geliştirmede JWT_SECRET yoksa geliştirme anahtarını kullanır", () => {
    expect(loadConfig(base).jwtSecret).toBe(DEV_JWT_SECRET);
  });

  it("production'da JWT_SECRET zorunlu ve geliştirme anahtarı olamaz", () => {
    expect(() => loadConfig({ ...base, NODE_ENV: "production" })).toThrow(/JWT_SECRET/);
    expect(() =>
      loadConfig({ ...base, NODE_ENV: "production", JWT_SECRET: "x".repeat(32) }),
    ).toThrow(/APP_URL, SMTP_URL/);
    expect(() =>
      loadConfig({ ...base, NODE_ENV: "production", JWT_SECRET: DEV_JWT_SECRET }),
    ).toThrow(AppConfigError);
  });

  it("kısa anahtarı reddeder", () => {
    expect(() => loadConfig({ ...base, JWT_SECRET: "kisa" })).toThrow(/32/);
  });

  it("CORS adreslerini virgülle ayırır, varsayılan Expo web", () => {
    expect(loadConfig(base).corsOrigins).toEqual(["http://localhost:8081"]);
    expect(
      loadConfig({ ...base, CORS_ORIGINS: "http://a.test, http://b.test" }).corsOrigins,
    ).toEqual(["http://a.test", "http://b.test"]);
  });
});

describe("loadConfig: hız sınırı", () => {
  it("varsayılan açık, yalnızca RATE_LIMIT=off kapatır", () => {
    expect(loadConfig(base).rateLimit).toBe(true);
    expect(loadConfig({ ...base, RATE_LIMIT: "off" }).rateLimit).toBe(false);
  });
});

describe("loadConfig: e-posta", () => {
  it("SMTP yoksa e-posta gönderilmez; oyun adresi sondaki / olmadan", () => {
    expect(loadConfig(base)).toMatchObject({ smtpUrl: null, appUrl: "http://localhost:8081" });
    expect(
      loadConfig({ ...base, SMTP_URL: "smtp://mail.test:25", APP_URL: "https://oyun.test/" }),
    ).toMatchObject({ smtpUrl: "smtp://mail.test:25", appUrl: "https://oyun.test" });
  });

  it("FAST_TASKS artık yok: verilse de yok sayılır (hız GAME_SPEED ile ayarlanır)", () => {
    expect(loadConfig({ ...base, FAST_TASKS: "1" })).not.toHaveProperty("fastTasks");
  });

  it("RARE_TASKS=demo nadir task denemesini açar, off kapatır; production'da ikisi de reddedilir", () => {
    expect(loadConfig(base).rareTasks).toBe("normal");
    expect(loadConfig({ ...base, RARE_TASKS: "demo" }).rareTasks).toBe("demo");
    expect(loadConfig({ ...base, RARE_TASKS: "off" }).rareTasks).toBe("off");
    expect(() =>
      loadConfig({
        ...base,
        NODE_ENV: "production",
        JWT_SECRET: "x".repeat(40),
        SMTP_URL: "smtp://mail.test:25",
        APP_URL: "https://oyun.test",
        RARE_TASKS: "demo",
      }),
    ).toThrow(/RARE_TASKS/);
    expect(() =>
      loadConfig({
        ...base,
        NODE_ENV: "production",
        JWT_SECRET: "x".repeat(40),
        SMTP_URL: "smtp://mail.test:25",
        APP_URL: "https://oyun.test",
        RARE_TASKS: "off",
      }),
    ).toThrow(/RARE_TASKS/);
  });
});

describe("MAIL_OFF", () => {
  const prod = {
    DATABASE_URL: "postgresql://x",
    REDIS_URL: "redis://x",
    NODE_ENV: "production",
    JWT_SECRET: "x".repeat(40),
    APP_URL: "https://oyun.test",
  };

  it("production'da SMTP_URL ya da MAIL_OFF=1 zorunlu", () => {
    expect(() => loadConfig(prod)).toThrow(/SMTP_URL/);
    expect(loadConfig({ ...prod, MAIL_OFF: "1" }).mailOff).toBe(true);
    expect(loadConfig({ ...prod, SMTP_URL: "smtp://mail.test:25" }).mailOff).toBe(false);
  });
});
