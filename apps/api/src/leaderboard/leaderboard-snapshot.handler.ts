import { Inject, Injectable, Logger } from "@nestjs/common";
import type { JobHandler, ScheduledJob } from "../jobs/jobs.js";
import { LeaderboardSnapshotsService } from "./leaderboard-snapshots.service.js";

export const SNAPSHOT_JOB = "leaderboard-snapshot";

/**
 * Her gün 00:00 (İstanbul) çalışır ve alınması gereken kayıtları alır: pazartesi haftalık kayıt,
 * ayın 1'i sezon sonu kaydı. Worker o anda kapalıysa kurtarma taraması eksik kaydı açılışta alır.
 * Kayıt bir kez yazılır; iş tekrar çalışırsa bir şey değişmez.
 */
@Injectable()
export class LeaderboardSnapshotHandler implements JobHandler {
  readonly name = SNAPSHOT_JOB;
  readonly repeat = { pattern: "0 0 * * *" };
  private readonly logger = new Logger("LeaderboardSnapshot");

  constructor(
    @Inject(LeaderboardSnapshotsService) private readonly snapshots: LeaderboardSnapshotsService,
  ) {}

  async process(): Promise<void> {
    for (const s of await this.snapshots.takeDue()) {
      this.logger.log(`Sıralama kaydı alındı: ${s.kind} ${s.key}`);
    }
  }

  async overdue(now: Date): Promise<ScheduledJob[]> {
    const due = await this.snapshots.due(now);
    if (due.length === 0) return [];
    return [
      {
        name: SNAPSHOT_JOB,
        key: due.map((s) => `${s.kind}-${s.key}`).join("_"),
        data: {},
        runAt: now,
      },
    ];
  }
}
