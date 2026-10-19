import { Module } from "@nestjs/common";
import { LeaderboardCoreModule } from "../leaderboard/leaderboard-core.module.js";
import { SeasonCloseHandler } from "./season-close.handler.js";
import { SeasonCloseService } from "./season-close.service.js";

/** Sezon kapanışı (görev 7.4); worker kullanır. */
@Module({
  imports: [LeaderboardCoreModule],
  providers: [SeasonCloseService, SeasonCloseHandler],
  exports: [SeasonCloseService, SeasonCloseHandler],
})
export class SeasonCloseModule {}
