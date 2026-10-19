import { Module } from "@nestjs/common";
import { AuthModule } from "../auth/auth.module.js";
import { CharactersModule } from "../characters/characters.module.js";
import { DailyEventsModule } from "../events/daily-events.module.js";
import { Notifier } from "../realtime/realtime.js";
import { RedisNotifier } from "../realtime/redis-notifier.js";
import { SocialModule } from "../social/social.module.js";
import { GroupTasksController } from "./group-tasks.controller.js";
import { GroupTasksService } from "./group-tasks.service.js";
import { TasksController } from "./tasks.controller.js";
import { TasksService } from "./tasks.service.js";

/** Grup taskı davetleri Redis üzerinden davet edilenlere bildirilir. */
@Module({
  imports: [AuthModule, CharactersModule, DailyEventsModule, SocialModule],
  controllers: [TasksController, GroupTasksController],
  providers: [TasksService, GroupTasksService, { provide: Notifier, useClass: RedisNotifier }],
})
export class TasksModule {}
