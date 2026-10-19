import { Inject, Injectable, Logger } from "@nestjs/common";
import type { PointAmounts } from "@hayattasim/game-engine";
import { Clock } from "../clock/clock.js";
import type { Season } from "../generated/prisma/client.js";
import { Database } from "../infra/infra.module.js";
import { LeaderboardSnapshotsService } from "../leaderboard/leaderboard-snapshots.service.js";
import { applyChange } from "../points/apply-change.js";
import { runResult } from "../tasks/tasks.service.js";

/**
 * Sezon kapanışı (game-rules §2, görev 7.4). Sezon bitince:
 * 1. Biten ama "Topla" ile alınmamış task ve seçimli event sonuçları bakiyelere eklenir; son
 *    sıralamada eksik kalmasınlar. Defter anahtarı oyuncunun "Topla"sıyla aynıdır, iki kez eklenmez.
 * 2. Sezon "sonu işlendi" olarak işaretlenir; son sıralama kaydı bundan sonra alınır.
 * Sıfırlama ayrıca yapılmaz: her sezonun karakteri ayrıdır, yeni sezonda oyuncu yeni karakter açar.
 * Hesap, coin, coinle alınan haklar, arkadaşlıklar ve sıralama arşivi hesapta kalır.
 */
@Injectable()
export class SeasonCloseService {
  private readonly logger = new Logger("SeasonClose");

  constructor(
    @Inject(Database) private readonly db: Database,
    @Inject(Clock) private readonly clock: Clock,
    @Inject(LeaderboardSnapshotsService) private readonly snapshots: LeaderboardSnapshotsService,
  ) {}

  /** Bitmiş ama sonu işlenmemiş sezonlar. */
  unsettled(now: Date = this.clock.now()): Promise<Season[]> {
    return this.db.season.findMany({
      where: { endsAt: { lte: now }, settledAt: null },
      orderBy: { endsAt: "asc" },
    });
  }

  /** Bitmiş bütün sezonların sonunu işler, sonra eksik sıralama kayıtlarını alır. */
  async settleDue(): Promise<string[]> {
    const settled: string[] = [];
    for (const season of await this.unsettled()) {
      if (await this.settle(season.id)) settled.push(season.key);
    }
    await this.snapshots.takeDue();
    return settled;
  }

  /**
   * Bir sezonun sonunu işler. Sonucu henüz yazılmamış (süren) task varsa bekler ve false döner;
   * task bitirme işi sonucu yazınca bir sonraki deneme sezonu kapatır.
   */
  async settle(seasonId: string): Promise<boolean> {
    const now = this.clock.now();
    const season = await this.db.season.findUniqueOrThrow({ where: { id: seasonId } });
    if (season.settledAt) return true;
    if (season.endsAt > now) return false;
    const inSeason = { character: { seasonId } };
    const running = await this.db.taskRun.count({ where: { ...inSeason, status: "RUNNING" } });
    if (running > 0) {
      this.logger.log(`${season.key}: ${running} task sonucu bekleniyor`);
      return false;
    }

    const runs = await this.db.taskRun.findMany({
      where: { ...inSeason, collectedAt: null },
      select: { id: true },
    });
    for (const { id } of runs) {
      await this.db.$transaction(async (tx) => {
        await tx.$executeRaw`SELECT 1 FROM task_runs WHERE id = ${id}::uuid FOR UPDATE`;
        const run = await tx.taskRun.findUniqueOrThrow({ where: { id } });
        const change = runResult(run);
        if (run.collectedAt || !change) return;
        const succeeded = run.status === "SUCCEEDED";
        const outcome = await applyChange(tx, run.characterId, change, {
          reason: succeeded ? "task_reward" : "task_loss",
          keyPrefix: `${succeeded ? "task-reward" : "task-loss"}:${id}`,
        });
        await tx.taskRun.update({ where: { id }, data: { collectedAt: now, outcome } });
      });
    }

    const days = await this.db.personalEventDay.findMany({
      where: { ...inSeason, choice: { not: null }, collectedAt: null },
      select: { id: true },
    });
    for (const { id } of days) {
      await this.db.$transaction(async (tx) => {
        await tx.$executeRaw`SELECT 1 FROM personal_event_days WHERE id = ${id}::uuid FOR UPDATE`;
        const day = await tx.personalEventDay.findUniqueOrThrow({ where: { id } });
        if (day.collectedAt) return;
        const outcome = await applyChange(
          tx,
          day.characterId,
          (day.change as PointAmounts | null) ?? {},
          { reason: "personal_event", keyPrefix: `personal-event:${id}` },
        );
        await tx.personalEventDay.update({ where: { id }, data: { collectedAt: now, outcome } });
      });
    }

    await this.db.season.updateMany({
      where: { id: seasonId, settledAt: null },
      data: {
        settledAt: now,
        status: "CLOSED",
        closedAt: season.closedAt ?? now,
      },
    });
    this.logger.log(
      `${season.key} kapandı: ${runs.length} task ve ${days.length} event sonucu eklendi`,
    );
    return true;
  }
}
