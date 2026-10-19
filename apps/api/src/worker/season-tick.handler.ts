import { Inject, Injectable, Logger } from "@nestjs/common";
import type { JobHandler } from "../jobs/jobs.js";
import { SeasonsService } from "../seasons/seasons.service.js";

/**
 * Her gün 00:00 (İstanbul) çalışır: süresi dolan sezonu kapatır, ayın 1'iyse yenisini açar.
 * Sezon kapanışının işleri (son sıralama, eski karakterin verisinin silinmesi) `season-close` işindedir.
 */
@Injectable()
export class SeasonTickHandler implements JobHandler {
  readonly name = "season-tick";
  readonly repeat = { pattern: "0 0 * * *" };
  private readonly logger = new Logger("SeasonTick");

  constructor(@Inject(SeasonsService) private readonly seasons: SeasonsService) {}

  async process(): Promise<void> {
    const season = await this.seasons.current();
    this.logger.log(`Aktif sezon: ${season.key}`);
  }
}
