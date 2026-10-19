import { Module } from "@nestjs/common";
import { AuthModule } from "../auth/auth.module.js";
import { LeaderboardCoreModule } from "./leaderboard-core.module.js";
import { LeaderboardController } from "./leaderboard.controller.js";

@Module({
  imports: [AuthModule, LeaderboardCoreModule],
  controllers: [LeaderboardController],
})
export class LeaderboardModule {}
