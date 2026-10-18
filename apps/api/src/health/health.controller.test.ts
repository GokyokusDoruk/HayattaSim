import "reflect-metadata";
import type { INestApplication } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import request from "supertest";
import { afterEach, describe, expect, it } from "vitest";
import { Clock, FakeClock } from "../clock/clock.js";
import { Database, Redis } from "../infra/infra.module.js";
import { HealthController } from "./health.controller.js";

async function createApp(opts: { dbUp: boolean; redisUp: boolean }): Promise<INestApplication> {
  const fail = () => Promise.reject(new Error("bağlantı yok"));
  const moduleRef = await Test.createTestingModule({
    controllers: [HealthController],
    providers: [
      { provide: Clock, useValue: new FakeClock("2026-10-18T21:30:00Z") },
      { provide: Database, useValue: { $queryRaw: opts.dbUp ? () => Promise.resolve() : fail } },
      { provide: Redis, useValue: { ping: opts.redisUp ? () => Promise.resolve("PONG") : fail } },
    ],
  }).compile();
  const app = moduleRef.createNestApplication();
  await app.init();
  return app;
}

describe("GET /health", () => {
  let app: INestApplication | undefined;
  afterEach(() => app?.close());

  it("iki servis de açıkken 200 ve İstanbul tarihi döner", async () => {
    app = await createApp({ dbUp: true, redisUp: true });
    const res = await request(app.getHttpServer()).get("/health").expect(200);
    expect(res.body).toEqual({
      status: "ok",
      checks: { database: "up", redis: "up" },
      time: "2026-10-18T21:30:00.000Z",
      gameDate: "2026-10-19",
    });
  });

  it("veritabanı kapalıysa 503 döner", async () => {
    app = await createApp({ dbUp: false, redisUp: true });
    const res = await request(app.getHttpServer()).get("/health").expect(503);
    expect(res.body.checks).toEqual({ database: "down", redis: "up" });
  });

  it("Redis kapalıysa 503 döner", async () => {
    app = await createApp({ dbUp: true, redisUp: false });
    const res = await request(app.getHttpServer()).get("/health").expect(503);
    expect(res.body.checks).toEqual({ database: "up", redis: "down" });
  });
});
