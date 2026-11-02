import {
  BadRequestException,
  Controller,
  Get,
  Inject,
  Param,
  ParseUUIDPipe,
  Query,
  UseGuards,
} from "@nestjs/common";
import { AuthGuard, CurrentAccountId, NoGuestGuard } from "../auth/auth.guard.js";
import {
  type Leaderboard,
  type LeaderboardScope,
  LeaderboardService,
} from "./leaderboard.service.js";
import {
  type SnapshotDetail,
  type SnapshotSummary,
  LeaderboardSnapshotsService,
} from "./leaderboard-snapshots.service.js";

/** Canlı sıralama (görev 7.2): `?scope=all` (varsayılan) ya da `?scope=friends`. */
@Controller("leaderboard")
@UseGuards(AuthGuard, NoGuestGuard)
export class LeaderboardController {
  constructor(
    @Inject(LeaderboardService) private readonly leaderboard: LeaderboardService,
    @Inject(LeaderboardSnapshotsService) private readonly snapshots: LeaderboardSnapshotsService,
  ) {}

  /** Arşiv: pazartesi ve sezon sonu kayıtları (görev 7.3). */
  @Get("snapshots")
  list(@CurrentAccountId() accountId: string): Promise<SnapshotSummary[]> {
    return this.snapshots.list(accountId);
  }

  @Get("snapshots/:id")
  detail(
    @CurrentAccountId() accountId: string,
    @Param("id", ParseUUIDPipe) id: string,
  ): Promise<SnapshotDetail> {
    return this.snapshots.detail(accountId, id);
  }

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
