import { Module } from "@nestjs/common";
import { AuthModule } from "../auth/auth.module.js";
import { CharactersModule } from "../characters/characters.module.js";
import { DailyEventsModule } from "../events/daily-events.module.js";
import { TasksController } from "./tasks.controller.js";
import { TasksService } from "./tasks.service.js";

@Module({
  imports: [AuthModule, CharactersModule, DailyEventsModule],
  controllers: [TasksController],
  providers: [TasksService],
})
export class TasksModule {}
