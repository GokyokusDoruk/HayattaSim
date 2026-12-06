import { randomInt } from "node:crypto";
import { Inject, Injectable, Logger, Optional } from "@nestjs/common";
import { rollAccessoryDrop, rollSucceeded } from "@hayattasim/game-engine";
import { addAccessory, dropCandidates } from "../accessories/wearer.js";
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
 * durumundaysa işlenir. Başarılı taskta aksesuar bulma zarı da burada, aynı işlemde atılır. Grup taskında tek zar tüm üyelerin kaydına yazılır; kurtarma aynı grubun
 * başka bir kaydını işlese de diğerleri artık RUNNING olmadığı için zar yeniden atılmaz.
 */
@Injectable()
export class TaskResolveHandler implements JobHandler<TaskResolveData> {
  readonly name = TASK_RESOLVE_JOB;
  /** Aksesuar düşme zarı; testlerde sabitlenir. */
  random: (max: number) => number = randomInt;
  private readonly logger = new Logger("TaskResolve");

  constructor(
    @Inject(Database) private readonly db: Database,
    @Inject(Clock) private readonly clock: Clock,
    @Optional() @Inject(Notifier) private readonly notifier?: Notifier,
  ) {}

  async process({ runId }: TaskResolveData): Promise<void> {
    const finished = await this.db.$transaction(async (tx) => {
      // Grup taskında önce grup satırı kilitlenir: aynı grubun iki kaydı aynı anda işlenirse biri
      // bekler ve zarın atıldığını görür (kayıtlar hep aynı sırayla kilitlenir).
      const peek = await tx.taskRun.findUnique({
        where: { id: runId },
        select: { groupTaskId: true },
      });
      if (peek?.groupTaskId) {
        await tx.$executeRaw`SELECT 1 FROM group_tasks WHERE id = ${peek.groupTaskId}::uuid FOR UPDATE`;
        const group = await tx.groupTask.findUniqueOrThrow({ where: { id: peek.groupTaskId } });
        if (group.roll !== null) return [];
      }
      await tx.$executeRaw`SELECT 1 FROM task_runs WHERE id = ${runId}::uuid FOR UPDATE`;
      const run = await tx.taskRun.findUnique({ where: { id: runId } });
      // Task silinmiş (sezon sıfırlandı) ya da daha önce bitirilmiş: yapılacak bir şey yok.
      if (run?.status !== "RUNNING") return [];
      const now = this.clock.now();
      // Saat farkıyla erken gelen iş hata verir; BullMQ birkaç saniye sonra yeniden dener.
      if (run.endsAt > now) throw new Error(`Task henüz bitmedi: ${runId}`);

      const roll = randomInt(ROLL_SIDES);
      const succeeded = rollSucceeded(run.successPct, roll / ROLL_SIDES);
      const status = succeeded ? "SUCCEEDED" : "FAILED";
      // Grup taskında zar bir kez atılır: tüm üyelerin task kaydına aynı sonuç yazılır (OD-20).
      if (run.groupTaskId) {
        await tx.groupTask.update({
          where: { id: run.groupTaskId },
          data: { roll, resolvedAt: now },
        });
      }
      const runs = run.groupTaskId
        ? await tx.taskRun.findMany({
            where: { groupTaskId: run.groupTaskId, status: "RUNNING" },
            include: { character: { select: { accountId: true } } },
          })
        : [
            {
              ...run,
              character: await tx.character.findUniqueOrThrow({
                where: { id: run.characterId },
                select: { accountId: true },
              }),
            },
          ];
      await tx.taskRun.updateMany({
        where: { id: { in: runs.map((r) => r.id) } },
        data: { status, roll, resolvedAt: now },
      });
      // Başarıyla biten her task (grup taskı dahil, her üye için ayrı zar) aksesuar bulabilir (T62).
      const found = new Map<string, string>();
      if (succeeded) {
        for (const r of runs) {
          const id = rollAccessoryDrop(
            await dropCandidates(tx, r.characterId),
            r.rarity,
            r.difficulty,
            this.random,
          );
          if (!id) continue;
          await addAccessory(tx, r.characterId, id, "task", now);
          found.set(r.id, id);
        }
      }
      return runs.map((r) => ({
        accountId: r.character.accountId,
        event: {
          runId: r.id,
          status,
          title: r.title as TaskFinishedEvent["title"],
          ...(found.has(r.id) ? { accessory: found.get(r.id) } : {}),
        } as TaskFinishedEvent,
      }));
    });
    // Bildirim sonuç kaydedildikten sonra gider; gitmezse oyuncu ekranı açınca sonucu yine görür.
    if (!this.notifier) return;
    for (const { accountId, event } of finished) {
      await this.notifier.taskFinished(accountId, event).catch((err: unknown) => {
        this.logger.warn(`Bildirim gönderilemedi: ${event.runId} (${String(err)})`);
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
