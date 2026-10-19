import { Module } from "@nestjs/common";
import { AuthModule } from "../auth/auth.module.js";
import { SeasonsModule } from "../seasons/seasons.module.js";
import { LeaderboardController } from "./leaderboard.controller.js";
import { LeaderboardService } from "./leaderboard.service.js";

@Module({
  imports: [AuthModule, SeasonsModule],
  controllers: [LeaderboardController],
  providers: [LeaderboardService],
})
export class LeaderboardModule {}
