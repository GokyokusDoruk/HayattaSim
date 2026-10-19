import "reflect-metadata";
import { Controller, type INestApplication, Post } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import { RATE_LIMITS } from "@hayattasim/shared";
import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { Clock, FakeClock } from "../clock/clock.js";
import { loadConfig } from "../config.js";
import { APP_CONFIG } from "../tokens.js";
import { RateLimit, RateLimiter, RateLimitModule } from "./rate-limit.js";

const config = (rateLimit: "on" | "off") =>
  loadConfig({ DATABASE_URL: "postgresql://x", REDIS_URL: "redis://x", RATE_LIMIT: rateLimit });

describe("RateLimiter", () => {
  const clock = new FakeClock("2026-10-19T10:00:00Z");

  it("pencere dolunca kalan saniyeyi döner, pencere bitince sıfırlanır", () => {
    const limiter = new RateLimiter(clock, config("on"));
    const { limit, windowSeconds } = RATE_LIMITS.deleteAccount;
    for (let i = 0; i < limit; i += 1) expect(limiter.hit("deleteAccount", "ada")).toBeNull();
    expect(limiter.hit("deleteAccount", "ada")).toBe(windowSeconds);
    // Başka hesap ve başka kural ayrı sayılır.
    expect(limiter.hit("deleteAccount", "can")).toBeNull();
    expect(limiter.hit("messageReport", "ada")).toBeNull();

    clock.advance(60_000);
    expect(limiter.hit("deleteAccount", "ada")).toBe(windowSeconds - 60);
    clock.advance((windowSeconds - 60) * 1000);
    expect(limiter.hit("deleteAccount", "ada")).toBeNull();
  });

  it("RATE_LIMIT=off iken hiç sınırlamaz", () => {
    const limiter = new RateLimiter(clock, config("off"));
    for (let i = 0; i < 100; i += 1) expect(limiter.hit("friendRequest", "ada")).toBeNull();
  });
});

@Controller("limited")
class LimitedController {
  @Post("delete")
  @RateLimit("deleteAccount")
  remove(): { ok: true } {
    return { ok: true };
  }
}

describe("@RateLimit uç noktada", () => {
  const clock = new FakeClock();
  let app: INestApplication;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [
        {
          module: class TestInfraModule {},
          global: true,
          providers: [
            { provide: Clock, useValue: clock },
            { provide: APP_CONFIG, useValue: config("on") },
          ],
          exports: [Clock, APP_CONFIG],
        },
        RateLimitModule,
      ],
      controllers: [LimitedController],
    }).compile();
    app = moduleRef.createNestApplication();
    await app.init();
  });

  beforeEach(() => clock.set("2026-10-19T10:00:00Z"));

  afterAll(async () => {
    await app?.close();
  });

  it("sınır aşılınca 429 RATE_LIMITED ve Retry-After", async () => {
    const { limit, windowSeconds } = RATE_LIMITS.deleteAccount;
    for (let i = 0; i < limit; i += 1) {
      await request(app.getHttpServer()).post("/limited/delete").expect(201);
    }
    const res = await request(app.getHttpServer()).post("/limited/delete").expect(429);
    expect(res.body).toMatchObject({ code: "RATE_LIMITED", retryAfterSeconds: windowSeconds });
    expect(res.headers["retry-after"]).toBe(String(windowSeconds));

    clock.advance(windowSeconds * 1000);
    await request(app.getHttpServer()).post("/limited/delete").expect(201);
  });
});
