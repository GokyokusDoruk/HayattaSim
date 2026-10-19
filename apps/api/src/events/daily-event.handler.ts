import { Inject, Injectable, Logger } from "@nestjs/common";
import type { JobHandler } from "../jobs/jobs.js";
import { DailyEventsService } from "./daily-events.service.js";

/**
 * Her gün 00:00 (İstanbul) günün eventini seçer. İş çalışmasa da (worker kapalı) günün ilk isteği
 * eventi seçer; iş tekrar çalışırsa aynı günün eventi değişmez.
 */
@Injectable()
export class DailyEventHandler implements JobHandler {
  readonly name = "daily-event";
  readonly repeat = { pattern: "0 0 * * *" };
  private readonly logger = new Logger("DailyEvent");

  constructor(@Inject(DailyEventsService) private readonly events: DailyEventsService) {}

  async process(): Promise<void> {
    const { date, event } = await this.events.today();
    this.logger.log(`Günün eventi ${date}: ${event.id}`);
  }
}
