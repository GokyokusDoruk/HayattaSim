import { Inject, Injectable, Logger } from "@nestjs/common";
import type { JobHandler, ScheduledJob } from "../jobs/jobs.js";
import { SeasonCloseService } from "./season-close.service.js";

export const SEASON_CLOSE_JOB = "season-close";

/**
 * Ayın 1'i 00:00'da (İstanbul) biten sezonu kapatır ve son sıralama kaydını alır. Süren task
 * sonucu bekleniyorsa ya da worker o anda kapalıysa kurtarma taraması (her dakika) yeniden dener.
 */
@Injectable()
export class SeasonCloseHandler implements JobHandler {
  readonly name = SEASON_CLOSE_JOB;
  readonly repeat = { pattern: "0 0 1 * *" };
  private readonly logger = new Logger("SeasonClose");

  constructor(@Inject(SeasonCloseService) private readonly close: SeasonCloseService) {}

  async process(): Promise<void> {
    const settled = await this.close.settleDue();
    if (settled.length > 0) this.logger.log(`Kapanan sezon: ${settled.join(", ")}`);
  }

  async overdue(now: Date): Promise<ScheduledJob[]> {
    const seasons = await this.close.unsettled(now);
    if (seasons.length === 0) return [];
    return [
      { name: SEASON_CLOSE_JOB, key: seasons.map((s) => s.key).join("_"), data: {}, runAt: now },
    ];
  }
}
