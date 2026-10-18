import { randomInt } from "node:crypto";
import { Inject, Injectable } from "@nestjs/common";
import {
  type PointAmounts,
  type RewardKey,
  rollSucceeded,
  settleOutcome,
  taskOutcome,
} from "@hayattasim/game-engine";
import { Clock } from "../clock/clock.js";
import type { PointKind } from "../generated/prisma/client.js";
import { Database } from "../infra/infra.module.js";
import type { JobHandler, ScheduledJob } from "../jobs/jobs.js";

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
 * Task bitişi (game-rules §8, architecture §7): sunucu zarı atar, başarıda kartta görülen kazancı,
 * başarısızlıkta kaybı bakiyelere uygular. Aynı iş kaç kez çalışırsa çalışsın sonuç bir kez yazılır:
 * task satırı kilitlenir ve yalnızca RUNNING durumundaysa işlenir; defter anahtarları benzersizdir.
 */
@Injectable()
export class TaskResolveHandler implements JobHandler<TaskResolveData> {
  readonly name = TASK_RESOLVE_JOB;

  constructor(
    @Inject(Database) private readonly db: Database,
    @Inject(Clock) private readonly clock: Clock,
  ) {}

  async process({ runId }: TaskResolveData): Promise<void> {
    await this.db.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT 1 FROM task_runs WHERE id = ${runId}::uuid FOR UPDATE`;
      const run = await tx.taskRun.findUnique({ where: { id: runId } });
      // Task silinmiş (sezon sıfırlandı) ya da daha önce bitirilmiş: yapılacak bir şey yok.
      if (run?.status !== "RUNNING") return;
      const now = this.clock.now();
      // Saat farkıyla erken gelen iş hata verir; BullMQ birkaç saniye sonra yeniden dener.
      if (run.endsAt > now) throw new Error(`Task henüz bitmedi: ${runId}`);

      const roll = randomInt(ROLL_SIDES);
      const succeeded = rollSucceeded(run.successPct, roll / ROLL_SIDES);
      const card = {
        durationMs: run.endsAt.getTime() - run.startedAt.getTime(),
        successPct: run.successPct,
        rewards: run.rewards as PointAmounts,
        losses: run.losses as PointAmounts,
      };
      const change = taskOutcome(card, succeeded);

      // Aynı karakterin aynı anda biten tasklarıyla ve harcamalarla çakışmasın diye bakiyeler kilitlenir.
      const characterId = run.characterId;
      const wallets = await tx.$queryRaw<{ kind: PointKind; balance: number }[]>`
        SELECT kind, balance FROM point_wallets WHERE character_id = ${characterId}::uuid FOR UPDATE`;
      const balances: PointAmounts = Object.fromEntries(wallets.map((w) => [w.kind, w.balance]));
      const outcome = settleOutcome(change, balances);

      const reason = succeeded ? "task_reward" : "task_loss";
      const keyPrefix = succeeded ? "task-reward" : "task-loss";
      for (const [kind, delta] of Object.entries(outcome) as [RewardKey, number][]) {
        const where = { characterId_kind: { characterId, kind } };
        // Kayıp yalnızca var olan bakiyeden düşer; upsert'in INSERT kısmı eksi bakiyeyle CHECK'e takılır.
        if (delta < 0) {
          await tx.pointWallet.update({ where, data: { balance: { increment: delta } } });
        } else {
          await tx.pointWallet.upsert({
            where,
            create: { characterId, kind, balance: delta },
            update: { balance: { increment: delta } },
          });
        }
        await tx.pointLedger.create({
          data: {
            characterId,
            kind,
            delta,
            reason,
            idempotencyKey: `${keyPrefix}:${runId}:${kind}`,
          },
        });
      }
      await tx.taskRun.update({
        where: { id: runId },
        data: { status: succeeded ? "SUCCEEDED" : "FAILED", roll, outcome, resolvedAt: now },
      });
    });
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
