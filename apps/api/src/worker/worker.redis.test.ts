import "reflect-metadata";
import { randomUUID } from "node:crypto";
import { Test } from "@nestjs/testing";
import type { INestApplicationContext } from "@nestjs/common";
import { afterEach, describe, expect, it } from "vitest";
import { Clock, SystemClock } from "../clock/clock.js";
import { loadConfig } from "../config.js";
import { GameQueue, JobsModule, JobsService } from "../jobs/jobs.module.js";
import { JOB_HANDLERS, type JobHandler, type ScheduledJob } from "../jobs/jobs.js";
import { APP_CONFIG } from "../tokens.js";
import { WorkerService } from "./worker.service.js";

// Worker'ı gerçek Redis ile dener. REDIS_URL_TEST yoksa atlanır. Her test kendi ön ekini kullanır.
const url = process.env.REDIS_URL_TEST;

/** Çağrıları sayan deneme işleyicisi; `pending` kurtarma taramasının "bitmemiş işler" listesidir. */
class CountingHandler implements JobHandler<{ n: number }> {
  readonly name = "test-job";
  readonly calls: number[] = [];
  pending: ScheduledJob<{ n: number }>[] = [];
  failTimes = 0;

  async process(data: { n: number }): Promise<void> {
    if (this.failTimes > 0) {
      this.failTimes -= 1;
      throw new Error("geçici hata");
    }
    this.calls.push(data.n);
  }

  async overdue(): Promise<ScheduledJob<{ n: number }>[]> {
    return this.pending;
  }
}

const job = (n: number, runAt = new Date()): ScheduledJob<{ n: number }> => ({
  name: "test-job",
  key: String(n),
  data: { n },
  runAt,
});

async function until(check: () => boolean, ms = 5000): Promise<void> {
  const end = Date.now() + ms;
  while (!check()) {
    if (Date.now() > end) throw new Error("Süre doldu");
    await new Promise((r) => setTimeout(r, 25));
  }
}

const settle = () => new Promise((r) => setTimeout(r, 400));

describe.skipIf(!url)("worker (BullMQ)", () => {
  const prefix = `test-${randomUUID()}`;
  const config = loadConfig({
    DATABASE_URL: "postgresql://unused",
    REDIS_URL: url ?? "redis://unused",
    QUEUE_PREFIX: prefix,
  });
  const open: INestApplicationContext[] = [];

  /** Bir worker süreci gibi: aynı Redis ön ekiyle kuyruğa bağlanır; `start` false ise işlemez. */
  async function boot(handler: CountingHandler, start = true) {
    const moduleRef = await Test.createTestingModule({
      imports: [
        {
          module: class TestInfraModule {},
          global: true,
          providers: [
            { provide: APP_CONFIG, useValue: config },
            { provide: Clock, useClass: SystemClock },
          ],
          exports: [APP_CONFIG, Clock],
        },
        JobsModule,
      ],
      providers: [
        { provide: JOB_HANDLERS, useValue: [handler] },
        ...(start ? [WorkerService] : []),
      ],
    }).compile();
    const app = await moduleRef.init();
    open.push(app);
    return { app, jobs: app.get(JobsService), queue: app.get(GameQueue) };
  }

  async function shutdown(app: INestApplicationContext) {
    await app.close();
    open.splice(open.indexOf(app), 1);
  }

  afterEach(async () => {
    const [first] = open;
    if (first) await first.get(GameQueue).obliterate({ force: true });
    for (const app of [...open]) await shutdown(app);
  });

  it("aynı anahtarlı iş iki kez kuyruğa girse de bir kez işlenir", async () => {
    const handler = new CountingHandler();
    const { jobs } = await boot(handler);
    await jobs.schedule(job(1));
    await jobs.schedule(job(1));
    await jobs.schedule(job(2));
    await until(() => handler.calls.length >= 2);
    await settle();
    expect(handler.calls.sort()).toEqual([1, 2]);
  });

  it("worker kapalıyken zamanı gelen iş, worker yeniden açılınca işlenir", async () => {
    const producer = await boot(new CountingHandler(), false);
    await producer.jobs.schedule(job(7, new Date(Date.now() + 300)));
    await new Promise((r) => setTimeout(r, 500));

    const handler = new CountingHandler();
    await boot(handler);
    await until(() => handler.calls.length === 1);
    expect(handler.calls).toEqual([7]);
  });

  it("zamanı gelmeden kapanan worker'ın işi, yeniden açılışta bir kez işlenir", async () => {
    const first = new CountingHandler();
    const { app, jobs } = await boot(first);
    await jobs.schedule(job(3, new Date(Date.now() + 200)));
    await shutdown(app); // iş daha zamanı gelmeden worker kapanır

    const second = new CountingHandler();
    await boot(second);
    await until(() => second.calls.length === 1);
    await settle();
    expect([...first.calls, ...second.calls]).toEqual([3]);
  });

  it("kurtarma taraması kuyruktan kaybolmuş işi yeniden ekler, bekleyeni çoğaltmaz", async () => {
    const handler = new CountingHandler();
    // 4 kuyrukta hiç yok (ör. Redis verisi kayboldu); 5 zaten kuyrukta bekliyor.
    handler.pending = [job(4), job(5, new Date(Date.now() + 300))];
    const producer = await boot(new CountingHandler(), false);
    await producer.jobs.schedule(job(5, new Date(Date.now() + 300)));

    const { app } = await boot(handler);
    await until(() => handler.calls.length === 2);
    await settle();
    expect(handler.calls.sort()).toEqual([4, 5]);

    // Bitmiş görünen ama veritabanında hâlâ bitmemiş iş açılışta yeniden işlenir.
    handler.pending = [job(4)];
    expect(await app.get(WorkerService).recover()).toBe(1);
    await until(() => handler.calls.length === 3);
  });

  it("geçici hatada iş yeniden denenir", async () => {
    const handler = new CountingHandler();
    handler.failTimes = 1;
    const { jobs } = await boot(handler);
    await jobs.schedule(job(9));
    await until(() => handler.calls.length === 1, 8000);
    expect(handler.calls).toEqual([9]);
  });
});
