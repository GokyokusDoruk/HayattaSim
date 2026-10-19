import { LOGIN_LOCK_MINUTES } from "@hayattasim/shared";
import { describe, expect, it } from "vitest";
import { FakeClock } from "../clock/clock.js";
import { loadConfig } from "../config.js";
import { LoginAttempts } from "./login-attempts.js";

const MINUTE = 60_000;
const config = (rateLimit: "on" | "off") =>
  loadConfig({ DATABASE_URL: "postgresql://x", REDIS_URL: "redis://x", RATE_LIMIT: rateLimit });
const locked = (attempts: LoginAttempts, email = "ada@example.com") => {
  try {
    attempts.assertOpen(email);
    return null;
  } catch (err) {
    return (err as { getResponse(): { code: string; retryAfterSeconds: number } }).getResponse();
  }
};

describe("üst üste hatalı şifre (T33)", () => {
  it("3 hatalı şifreden sonra 15 dakika kapanır, sonra yeniden açılır", () => {
    const clock = new FakeClock("2026-10-19T10:00:00Z");
    const attempts = new LoginAttempts(clock, config("on"));
    attempts.failed("ada@example.com");
    attempts.failed("ada@example.com");
    expect(locked(attempts)).toBeNull();
    attempts.failed("ada@example.com");
    expect(locked(attempts)).toEqual(
      expect.objectContaining({ code: "LOGIN_LOCKED", retryAfterSeconds: LOGIN_LOCK_MINUTES * 60 }),
    );
    // Başka e-posta etkilenmez.
    expect(locked(attempts, "can@example.com")).toBeNull();

    clock.advance(LOGIN_LOCK_MINUTES * MINUTE - MINUTE);
    expect(locked(attempts)?.retryAfterSeconds).toBe(60);
    clock.advance(MINUTE);
    expect(locked(attempts)).toBeNull();
    // Kilit bitince sayaç baştan başlar: tek hata yeniden kilitlemez.
    attempts.failed("ada@example.com");
    expect(locked(attempts)).toBeNull();
  });

  it("doğru şifre sayacı sıfırlar; eski hatalar 15 dakika sonra unutulur", () => {
    const clock = new FakeClock("2026-10-19T10:00:00Z");
    const attempts = new LoginAttempts(clock, config("on"));
    attempts.failed("ada@example.com");
    attempts.failed("ada@example.com");
    attempts.succeeded("ada@example.com");
    attempts.failed("ada@example.com");
    expect(locked(attempts)).toBeNull();

    attempts.failed("ada@example.com");
    clock.advance(LOGIN_LOCK_MINUTES * MINUTE);
    attempts.failed("ada@example.com");
    expect(locked(attempts)).toBeNull();
  });

  it("RATE_LIMIT=off iken hiç kapanmaz", () => {
    const attempts = new LoginAttempts(new FakeClock(), config("off"));
    for (let i = 0; i < 10; i += 1) attempts.failed("ada@example.com");
    expect(locked(attempts)).toBeNull();
  });
});
