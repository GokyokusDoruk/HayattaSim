import { type DynamicModule, Module } from "@nestjs/common";
import { AccountDeletionService } from "../accounts/account-deletion.service.js";
import { GuestCleanupHandler } from "../accounts/guest-cleanup.handler.js";
import { ClockModule } from "../clock/clock.module.js";
import type { AppConfig } from "../config.js";
import { DailyEventHandler } from "../events/daily-event.handler.js";
import { DailyEventsModule } from "../events/daily-events.module.js";
import { InfraModule } from "../infra/infra.module.js";
import { Notifier } from "../realtime/realtime.js";
import { RedisNotifier } from "../realtime/redis-notifier.js";
import { JobsModule } from "../jobs/jobs.module.js";
import { JOB_HANDLERS } from "../jobs/jobs.js";
import { LeaderboardCoreModule } from "../leaderboard/leaderboard-core.module.js";
import { LeaderboardSnapshotHandler } from "../leaderboard/leaderboard-snapshot.handler.js";
import { SeasonCloseHandler } from "../season-close/season-close.handler.js";
import { SeasonCloseModule } from "../season-close/season-close.module.js";
import { SeasonsModule } from "../seasons/seasons.module.js";
import { TaskResolveHandler } from "../tasks/task-resolve.handler.js";
import { APP_CONFIG } from "../tokens.js";
import { SeasonTickHandler } from "./season-tick.handler.js";
import { WorkerService } from "./worker.service.js";

/** Worker süreci: HTTP yok; yalnızca kuyruk işleyicileri ve zamanlayıcılar. */
@Module({})
export class WorkerModule {
  static forRoot(config: AppConfig): DynamicModule {
    return {
      module: WorkerModule,
      global: true,
      imports: [
        ClockModule,
        InfraModule,
        JobsModule,
        SeasonsModule,
        DailyEventsModule,
        LeaderboardCoreModule,
        SeasonCloseModule,
      ],
      providers: [
        { provide: APP_CONFIG, useValue: config },
        { provide: Notifier, useClass: RedisNotifier },
        SeasonTickHandler,
        DailyEventHandler,
        TaskResolveHandler,
        LeaderboardSnapshotHandler,
        AccountDeletionService,
        GuestCleanupHandler,
        {
          provide: JOB_HANDLERS,
          inject: [
            SeasonTickHandler,
            DailyEventHandler,
            TaskResolveHandler,
            LeaderboardSnapshotHandler,
            SeasonCloseHandler,
            GuestCleanupHandler,
          ],
          useFactory: (...handlers: unknown[]) => handlers,
        },
        WorkerService,
      ],
      exports: [APP_CONFIG],
    };
  }
}
