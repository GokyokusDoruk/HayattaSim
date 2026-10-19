import { Module } from "@nestjs/common";
import { SeasonsModule } from "../seasons/seasons.module.js";
import { DailyEventsController } from "./daily-events.controller.js";
import { DailyEventsService } from "./daily-events.service.js";

@Module({
  imports: [SeasonsModule],
  controllers: [DailyEventsController],
  providers: [DailyEventsService],
  exports: [DailyEventsService],
})
export class DailyEventsModule {}
