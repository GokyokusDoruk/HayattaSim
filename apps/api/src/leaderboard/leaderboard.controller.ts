import { BadRequestException, Controller, Get, Inject, Query, UseGuards } from "@nestjs/common";
import { AuthGuard, CurrentAccountId } from "../auth/auth.guard.js";
import {
  type Leaderboard,
  type LeaderboardScope,
  LeaderboardService,
} from "./leaderboard.service.js";

/** Canlı sıralama (görev 7.2): `?scope=all` (varsayılan) ya da `?scope=friends`. */
@Controller("leaderboard")
@UseGuards(AuthGuard)
export class LeaderboardController {
  constructor(@Inject(LeaderboardService) private readonly leaderboard: LeaderboardService) {}

  @Get()
  get(
    @CurrentAccountId() accountId: string,
    @Query("scope") scope: string | undefined,
  ): Promise<Leaderboard> {
    const value = scope ?? "all";
    if (value !== "all" && value !== "friends") {
      throw new BadRequestException({
        statusCode: 400,
        code: "INVALID_SCOPE",
        message: "INVALID_SCOPE",
      });
    }
    return this.leaderboard.leaderboard(accountId, value as LeaderboardScope);
  }
}
