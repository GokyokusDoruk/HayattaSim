import { randomInt } from "node:crypto";
import { Inject, Injectable, Logger, Optional } from "@nestjs/common";
import { rollSucceeded } from "@hayattasim/game-engine";
import { Clock } from "../clock/clock.js";
import { Database } from "../infra/infra.module.js";
import type { JobHandler, ScheduledJob } from "../jobs/jobs.js";
import { Notifier, type TaskFinishedEvent } from "../realtime/realtime.js";

export const TASK_RESOLVE_JOB = "task-resolve";

export interface TaskResolveData {
  runId: string;
}

/** Task bitiş işi: kuyruğa task başlarken, bitiş anına gecikmeli eklenir. */
export function taskResolveJob(run: { id: string; endsAt: Date }): ScheduledJob<TaskResolveData> {
  return { name: TASK_RESOLVE_JOB, key: run.id, data: { runId: run.id }, runAt: run.endsAt };
}

/** Zar 0–9999 arasında atılır; `roll / 100 < successPct` ise task başarılıdır. */
const ROLL_SIDES = 10_000;

/**
 * Task bitişi (game-rules §8, architecture §7): sunucu zarı atar ve sonucu (başarılı / başarısız)
 * kaydeder. Puanlar burada değişmez; oyuncu "Topla"ya basınca eklenir ya da düşülür (Doruk, T16).
 * Aynı iş kaç kez çalışırsa çalışsın zar bir kez atılır: task satırı kilitlenir ve yalnızca RUNNING
 * durumundaysa işlenir.
 */
@Injectable()
export class TaskResolveHandler implements JobHandler<TaskResolveData> {
  readonly name = TASK_RESOLVE_JOB;
  private readonly logger = new Logger("TaskResolve");

  constructor(
    @Inject(Database) private readonly db: Database,
    @Inject(Clock) private readonly clock: Clock,
    @Optional() @Inject(Notifier) private readonly notifier?: Notifier,
  ) {}

  async process({ runId }: TaskResolveData): Promise<void> {
    const finished = await this.db.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT 1 FROM task_runs WHERE id = ${runId}::uuid FOR UPDATE`;
      const run = await tx.taskRun.findUnique({ where: { id: runId } });
      // Task silinmiş (sezon sıfırlandı) ya da daha önce bitirilmiş: yapılacak bir şey yok.
      if (run?.status !== "RUNNING") return null;
      const now = this.clock.now();
      // Saat farkıyla erken gelen iş hata verir; BullMQ birkaç saniye sonra yeniden dener.
      if (run.endsAt > now) throw new Error(`Task henüz bitmedi: ${runId}`);

      const roll = randomInt(ROLL_SIDES);
      const succeeded = rollSucceeded(run.successPct, roll / ROLL_SIDES);
      const status = succeeded ? "SUCCEEDED" : "FAILED";
      await tx.taskRun.update({ where: { id: runId }, data: { status, roll, resolvedAt: now } });
      const { accountId } = await tx.character.findUniqueOrThrow({
        where: { id: run.characterId },
        select: { accountId: true },
      });
      const title = run.title as TaskFinishedEvent["title"];
      return { accountId, event: { runId, status, title } satisfies TaskFinishedEvent };
    });
    // Bildirim sonuç kaydedildikten sonra gider; gitmezse oyuncu ekranı açınca sonucu yine görür.
    if (finished && this.notifier) {
      await this.notifier.taskFinished(finished.accountId, finished.event).catch((err: unknown) => {
        this.logger.warn(`Bildirim gönderilemedi: ${runId} (${String(err)})`);
      });
    }
  }

  /** Kurtarma: bitiş anı geçmiş ama hâlâ RUNNING görünen tasklar yeniden kuyruğa girer. */
  async overdue(now: Date): Promise<ScheduledJob<TaskResolveData>[]> {
    const runs = await this.db.taskRun.findMany({
      where: { status: "RUNNING", endsAt: { lte: now } },
      select: { id: true, endsAt: true },
      orderBy: { endsAt: "asc" },
    });
    return runs.map(taskResolveJob);
  }
}
