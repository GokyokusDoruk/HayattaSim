import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Inject,
  Param,
  ParseUUIDPipe,
  Post,
  UseGuards,
} from "@nestjs/common";
import { CHARACTER_NAME_MAX_LENGTH } from "@hayattasim/shared";
import { z } from "zod";
import { AuthGuard, CurrentAccountId, NoGuestGuard } from "../auth/auth.guard.js";
import { parseBody } from "../common/validation.js";
import { RateLimit } from "../rate-limit/rate-limit.js";
import {
  type BlocksOverview,
  type FriendProfile,
  type FriendsOverview,
  FriendsService,
} from "./friends.service.js";

const requestSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1)
    .max(CHARACTER_NAME_MAX_LENGTH * 2),
});
const blockSchema = z.object({ playerId: z.uuid() });
const uuid = new ParseUUIDPipe();

/**
 * Arkadaşlar (game-rules §10). Her istek güncel listeyi döner; kural ihlalleri 409 ve `code` ile
 * gelir (ör. FRIEND_LIMIT, ALREADY_FRIENDS).
 */
@Controller("friends")
@UseGuards(AuthGuard, NoGuestGuard)
export class FriendsController {
  constructor(@Inject(FriendsService) private readonly friends: FriendsService) {}

  @Get()
  overview(@CurrentAccountId() accountId: string): Promise<FriendsOverview> {
    return this.friends.overview(accountId);
  }

  /** Bir arkadaşın sayfası (yaşam dönemi, sezon puanı ve sırası, uyum). */
  @Get("profile/:playerId")
  profile(
    @CurrentAccountId() accountId: string,
    @Param("playerId", uuid) playerId: string,
  ): Promise<FriendProfile> {
    return this.friends.profile(accountId, playerId);
  }

  /** Bu sezonki karakter adıyla arkadaşlık isteği gönderir. */
  @Post("requests")
  @RateLimit("friendRequest")
  @HttpCode(200)
  request(@CurrentAccountId() accountId: string, @Body() body: unknown): Promise<FriendsOverview> {
    return this.friends.request(accountId, parseBody(requestSchema, body).name);
  }

  @Post("requests/:id/accept")
  @HttpCode(200)
  accept(
    @CurrentAccountId() accountId: string,
    @Param("id", uuid) id: string,
  ): Promise<FriendsOverview> {
    return this.friends.accept(accountId, id);
  }

  /** Arkadaşı çıkarır, gelen isteği reddeder ya da gönderilen isteği geri alır. */
  @Delete(":id")
  remove(
    @CurrentAccountId() accountId: string,
    @Param("id", uuid) id: string,
  ): Promise<FriendsOverview> {
    return this.friends.remove(accountId, id);
  }
}

/** Engellenen oyuncular. */
@Controller("blocks")
@UseGuards(AuthGuard, NoGuestGuard)
export class BlocksController {
  constructor(@Inject(FriendsService) private readonly friends: FriendsService) {}

  @Get()
  list(@CurrentAccountId() accountId: string): Promise<BlocksOverview> {
    return this.friends.blocks(accountId);
  }

  @Post()
  @HttpCode(200)
  block(@CurrentAccountId() accountId: string, @Body() body: unknown): Promise<BlocksOverview> {
    return this.friends.block(accountId, parseBody(blockSchema, body).playerId);
  }

  @Delete(":playerId")
  unblock(
    @CurrentAccountId() accountId: string,
    @Param("playerId", uuid) playerId: string,
  ): Promise<BlocksOverview> {
    return this.friends.unblock(accountId, playerId);
  }
}
