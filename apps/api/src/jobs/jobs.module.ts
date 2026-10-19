import { Global, Inject, Injectable, Module, type OnApplicationShutdown } from "@nestjs/common";
import { Queue } from "bullmq";
import { Redis } from "ioredis";
import { Clock } from "../clock/clock.js";
import type { AppConfig } from "../config.js";
import { APP_CONFIG } from "../tokens.js";
import { GAME_QUEUE, jobId, type ScheduledJob } from "./jobs.js";

const DAY_S = 24 * 60 * 60;

/** BullMQ bağlantısı: komutlar Redis gelene kadar bekler (BullMQ bunu ister). */
export function queueConnection(config: AppConfig): Redis {
  return new Redis(config.redisUrl, { maxRetriesPerRequest: null });
}

/** Oyun kuyruğu (API iş ekler, worker işler). */
export class GameQueue extends Queue {}

/** İşleri kuyruğa ekler. Aynı ad + anahtar zaten kuyruktaysa ya da yakın zamanda bittiyse eklenmez. */
@Injectable()
export class JobsService {
  constructor(
    @Inject(GameQueue) private readonly queue: GameQueue,
    @Inject(Clock) private readonly clock: Clock,
  ) {}

  async schedule<T>(job: ScheduledJob<T>): Promise<void> {
    await this.queue.add(job.name, job.data, {
      jobId: jobId(job.name, job.key),
      delay: Math.max(0, job.runAt.getTime() - this.clock.now().getTime()),
    });
  }

  /**
   * Kuyrukta bekleyen işin zamanını değiştirir (ör. süre kısaltınca task hemen biter); iş yoksa
   * kuyruğa ekler. Çalışmakta ya da bitmiş işe dokunmaz.
   */
  async reschedule<T>(job: ScheduledJob<T>): Promise<void> {
    const existing = await this.queue.getJob(jobId(job.name, job.key));
    if (!existing) return this.schedule(job);
    if (await existing.isDelayed()) {
      await existing.changeDelay(Math.max(0, job.runAt.getTime() - this.clock.now().getTime()));
    }
  }
}

@Global()
@Module({
  providers: [
    {
      provide: GameQueue,
      inject: [APP_CONFIG],
      useFactory: (config: AppConfig) =>
        new GameQueue(GAME_QUEUE, {
          connection: queueConnection(config),
          prefix: config.queuePrefix,
          defaultJobOptions: {
            // Geçici hatalarda (ör. veritabanı bir anlığına yok) 1, 2, 4, 8, 16 sn sonra yeniden dener.
            attempts: 5,
            backoff: { type: "exponential", delay: 1000 },
            // Biten işler bir süre saklanır: bu sürede aynı kimlikle ikinci kez kuyruğa girmezler.
            removeOnComplete: { age: 7 * DAY_S },
            removeOnFail: { age: 30 * DAY_S },
          },
        }),
    },
    JobsService,
  ],
  exports: [GameQueue, JobsService],
})
export class JobsModule implements OnApplicationShutdown {
  constructor(@Inject(GameQueue) private readonly queue: GameQueue) {}

  async onApplicationShutdown(): Promise<void> {
    await this.queue.close();
  }
}
