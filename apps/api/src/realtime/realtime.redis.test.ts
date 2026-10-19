import "reflect-metadata";
import { randomUUID } from "node:crypto";
import type { INestApplication } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import { io, type Socket } from "socket.io-client";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { TokenService } from "../auth/token.service.js";
import { Clock, SystemClock } from "../clock/clock.js";
import { loadConfig } from "../config.js";
import { Database } from "../infra/infra.module.js";
import { APP_CONFIG } from "../tokens.js";
import { TASK_FINISHED, type TaskFinishedEvent } from "./realtime.js";
import { RealtimeModule } from "./realtime.module.js";
import { RedisIoAdapter } from "./redis-io.adapter.js";
import { RedisNotifier } from "./redis-notifier.js";

// Socket.IO sunucusunu ve worker bildirimini gerçek Redis ile dener. REDIS_URL_TEST yoksa atlanır.
const url = process.env.REDIS_URL_TEST;

describe.skipIf(!url)("anlık bildirimler (görev 4.5)", () => {
  const config = loadConfig({
    DATABASE_URL: "postgresql://unused",
    REDIS_URL: url ?? "redis://unused",
    QUEUE_PREFIX: `test-${randomUUID()}`,
  });
  let app: INestApplication;
  let base: string;
  let tokens: TokenService;
  const notifier = new RedisNotifier(config);
  const sockets: Socket[] = [];

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [
        {
          module: class TestInfraModule {},
          global: true,
          providers: [
            { provide: Database, useValue: {} },
            { provide: Clock, useClass: SystemClock },
            { provide: APP_CONFIG, useValue: config },
          ],
          exports: [Database, Clock, APP_CONFIG],
        },
        RealtimeModule,
      ],
    }).compile();
    app = moduleRef.createNestApplication();
    app.useWebSocketAdapter(new RedisIoAdapter(app, config));
    await app.listen(0);
    base = await app.getUrl();
    tokens = app.get(TokenService);
  });

  afterAll(async () => {
    for (const s of sockets) s.disconnect();
    await notifier.onApplicationShutdown();
    await app?.close();
  });

  function connect(token?: string): Socket {
    const socket = io(base, {
      auth: token ? { token } : {},
      transports: ["websocket"],
      reconnection: false,
    });
    sockets.push(socket);
    return socket;
  }
  const connected = (s: Socket) =>
    new Promise<void>((resolve, reject) => {
      s.once("connect", () => resolve());
      s.once("connect_error", reject);
    });

  it("belirteç yoksa ya da geçersizse bağlantı reddedilir", async () => {
    await expect(connected(connect())).rejects.toThrow("UNAUTHORIZED");
    await expect(connected(connect("bozuk"))).rejects.toThrow("UNAUTHORIZED");
  });

  it("worker'ın bildirimi yalnızca o hesabın cihazlarına gider", async () => {
    const [mine, other] = [randomUUID(), randomUUID()];
    const phone = connect(await tokens.signAccessToken(mine));
    const laptop = connect(await tokens.signAccessToken(mine));
    const stranger = connect(await tokens.signAccessToken(other));
    await Promise.all([connected(phone), connected(laptop), connected(stranger)]);

    const got: string[] = [];
    stranger.on(TASK_FINISHED, () => got.push("stranger"));
    const received = (s: Socket, name: string) =>
      new Promise<TaskFinishedEvent>((resolve) =>
        s.once(TASK_FINISHED, (e: TaskFinishedEvent) => {
          got.push(name);
          resolve(e);
        }),
      );
    const events = Promise.all([received(phone, "phone"), received(laptop, "laptop")]);
    // Adaptör kanala abone olurken ilk yayın kaçmasın.
    await new Promise((r) => setTimeout(r, 200));
    const event = {
      runId: "run-1",
      status: "SUCCEEDED",
      title: { tr: "Koşmak", en: "Running" },
    } as const;
    await notifier.taskFinished(mine, event);

    expect(await events).toEqual([event, event]);
    await new Promise((r) => setTimeout(r, 200));
    expect(got.sort()).toEqual(["laptop", "phone"]);
  });
});
