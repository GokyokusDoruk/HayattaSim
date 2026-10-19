import { Module } from "@nestjs/common";
import { SeasonsModule } from "../seasons/seasons.module.js";
import { LeaderboardSnapshotsService } from "./leaderboard-snapshots.service.js";
import { LeaderboardService } from "./leaderboard.service.js";

/** Sıralama hesabı ve snapshot'lar; HTTP katmanı yok, worker da kullanır (görev 7.3). */
@Module({
  imports: [SeasonsModule],
  providers: [LeaderboardService, LeaderboardSnapshotsService],
  exports: [LeaderboardService, LeaderboardSnapshotsService],
})
export class LeaderboardCoreModule {}
