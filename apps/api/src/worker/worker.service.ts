import {
  Inject,
  Injectable,
  Logger,
  type OnApplicationBootstrap,
  type OnApplicationShutdown,
} from "@nestjs/common";
import { type Job, Worker } from "bullmq";
import { Clock } from "../clock/clock.js";
import type { AppConfig } from "../config.js";
import { GameQueue, JobsService, queueConnection } from "../jobs/jobs.module.js";
import { GAME_QUEUE, JOB_HANDLERS, JOB_TIME_ZONE, type JobHandler, jobId } from "../jobs/jobs.js";
import { APP_CONFIG } from "../tokens.js";

/** Kurtarma taraması açılışta ve sonra her dakika çalışır: kuyruğa giremeyen ya da düşen iş kalmaz. */
export const RECOVERY_INTERVAL_MS = 60_000;

/**
 * Worker süreci (architecture §7): açılışta kurtarma taraması yapar, tekrarlayan işleri kurar ve
 * kuyruktaki işleri ilgili işleyiciye verir.
 */
@Injectable()
export class WorkerService implements OnApplicationBootstrap, OnApplicationShutdown {
  private readonly logger = new Logger("Worker");
  private readonly handlers: Map<string, JobHandler>;
  private worker: Worker | null = null;
  private recovery: NodeJS.Timeout | null = null;

  constructor(
    @Inject(JOB_HANDLERS) handlers: JobHandler[],
    @Inject(GameQueue) private readonly queue: GameQueue,
    @Inject(JobsService) private readonly jobs: JobsService,
    @Inject(Clock) private readonly clock: Clock,
    @Inject(APP_CONFIG) private readonly config: AppConfig,
  ) {
    this.handlers = new Map(handlers.map((h) => [h.name, h]));
  }

  async onApplicationBootstrap(): Promise<void> {
    await this.recover();
    await this.scheduleRepeats();
    this.worker = new Worker(GAME_QUEUE, (job) => this.process(job), {
      connection: queueConnection(this.config),
      prefix: this.config.queuePrefix,
      concurrency: 5,
    });
    this.worker.on("failed", (job, err) =>
      this.logger.warn(
        `${job?.id ?? "?"} başarısız (deneme ${job?.attemptsMade ?? 0}): ${err.message}`,
      ),
    );
    this.recovery = setInterval(() => {
      this.recover().catch((err: unknown) =>
        this.logger.warn(`Kurtarma başarısız: ${String(err)}`),
      );
    }, RECOVERY_INTERVAL_MS);
    this.logger.log(`Worker hazır: ${[...this.handlers.keys()].join(", ") || "iş türü yok"}`);
  }

  async onApplicationShutdown(): Promise<void> {
    if (this.recovery) clearInterval(this.recovery);
    // Elindeki işi bitirir, yenisini almaz; yarım kalan iş açılışta yeniden işlenir.
    await this.worker?.close();
  }

  /**
   * Kurtarma taraması (açılışta ve her dakika): zamanı geçmiş ama bitmemiş işler aynı anahtarla
   * yeniden kuyruğa girer.
   * Kuyrukta bekleyen ya da çalışan iş olduğu gibi kalır; bitmiş ya da başarısız sayılmış ama
   * veritabanında hâlâ bitmemiş görünen iş silinip yeniden eklenir (işleyici tekrarı güvenle yapar).
   */
  async recover(): Promise<number> {
    let count = 0;
    for (const handler of this.handlers.values()) {
      if (!handler.overdue) continue;
      for (const item of await handler.overdue(this.clock.now())) {
        const existing = await this.queue.getJob(jobId(item.name, item.key));
        if (existing) {
          const state = await existing.getState();
          if (state !== "completed" && state !== "failed") continue;
          await existing.remove();
        }
        await this.jobs.schedule(item);
        count += 1;
      }
    }
    if (count > 0) this.logger.log(`Kurtarma: ${count} iş yeniden kuyruğa alındı`);
    return count;
  }

  private async scheduleRepeats(): Promise<void> {
    for (const handler of this.handlers.values()) {
      if (!handler.repeat) continue;
      await this.queue.upsertJobScheduler(
        handler.name,
        { pattern: handler.repeat.pattern, tz: JOB_TIME_ZONE },
        { name: handler.name, data: {} },
      );
    }
  }

  private async process(job: Job): Promise<void> {
    const handler = this.handlers.get(job.name);
    if (!handler) throw new Error(`Bilinmeyen iş türü: ${job.name}`);
    await handler.process(job.data);
    this.logger.log(`${job.id} bitti`);
  }
}
