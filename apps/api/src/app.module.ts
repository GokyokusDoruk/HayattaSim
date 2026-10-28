import { type DynamicModule, Module } from "@nestjs/common";
import { AccountsModule } from "./accounts/accounts.module.js";
import { AuthModule } from "./auth/auth.module.js";
import { AccessoriesModule } from "./accessories/accessories.module.js";
import { CharactersModule } from "./characters/characters.module.js";
import { ChatModule } from "./chat/chat.module.js";
import { ClockModule } from "./clock/clock.module.js";
import { CoinsModule } from "./coins/coins.module.js";
import type { AppConfig } from "./config.js";
import { DailyEventsModule } from "./events/daily-events.module.js";
import { PersonalEventsModule } from "./events/personal-events.module.js";
import { HealthModule } from "./health/health.module.js";
import { InfraModule } from "./infra/infra.module.js";
import { JobsModule } from "./jobs/jobs.module.js";
import { LeaderboardModule } from "./leaderboard/leaderboard.module.js";
import { QuestsModule } from "./quests/quests.module.js";
import { RealtimeModule } from "./realtime/realtime.module.js";
import { SeasonsModule } from "./seasons/seasons.module.js";
import { SkillsModule } from "./skills/skills.module.js";
import { SocialModule } from "./social/social.module.js";
import { TasksModule } from "./tasks/tasks.module.js";
import { TradesModule } from "./trades/trades.module.js";
import { APP_CONFIG } from "./tokens.js";

@Module({})
export class AppModule {
  static forRoot(config: AppConfig): DynamicModule {
    return {
      module: AppModule,
      global: true,
      providers: [{ provide: APP_CONFIG, useValue: config }],
      exports: [APP_CONFIG],
      imports: [
        ClockModule,
        InfraModule,
        JobsModule,
        HealthModule,
        DailyEventsModule,
        PersonalEventsModule,
        AuthModule,
        AccountsModule,
        SeasonsModule,
        CharactersModule,
        AccessoriesModule,
        SkillsModule,
        TasksModule,
        SocialModule,
        ChatModule,
        TradesModule,
        CoinsModule,
        QuestsModule,
        LeaderboardModule,
        RealtimeModule,
      ],
    };
  }
}
