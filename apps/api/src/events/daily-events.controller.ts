import { Controller, Get, Inject } from "@nestjs/common";
import { DailyEventsService, type TodayEvent } from "./daily-events.service.js";

/** Herkese açık: günün eventi herkes için aynıdır (giriş gerekmez). */
@Controller("events")
export class DailyEventsController {
  constructor(@Inject(DailyEventsService) private readonly events: DailyEventsService) {}

  @Get("today")
  today(): Promise<TodayEvent> {
    return this.events.todayView();
  }
}
