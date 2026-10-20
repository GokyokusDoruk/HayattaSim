import { Module } from "@nestjs/common";
import { AuthModule } from "../auth/auth.module.js";
import { CharactersModule } from "../characters/characters.module.js";
import { LeaderboardCoreModule } from "../leaderboard/leaderboard-core.module.js";
import { SeasonsModule } from "../seasons/seasons.module.js";
import { BlocksController, FriendsController } from "./friends.controller.js";
import { FriendsService } from "./friends.service.js";

@Module({
  imports: [AuthModule, SeasonsModule, CharactersModule, LeaderboardCoreModule],
  controllers: [FriendsController, BlocksController],
  providers: [FriendsService],
  exports: [FriendsService],
})
export class SocialModule {}
