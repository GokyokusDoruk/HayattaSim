import { Controller, Get, HttpCode, Inject, Post, UseGuards } from "@nestjs/common";
import { AuthGuard, CurrentAccountId } from "../auth/auth.guard.js";
import { type CoinsOverview, CoinsService } from "./coins.service.js";

/**
 * Coin (görev 7.1). Her istek güncel coin sayfasını döner; bakiye yetmezse 409 NOT_ENOUGH_COINS,
 * hak sona ulaştıysa 409 MAX_TASK_SLOTS / MAX_FRIEND_SLOTS.
 */
@Controller("coins")
@UseGuards(AuthGuard)
export class CoinsController {
  constructor(@Inject(CoinsService) private readonly coins: CoinsService) {}

  @Get()
  overview(@CurrentAccountId() accountId: string): Promise<CoinsOverview> {
    return this.coins.overview(accountId);
  }

  @Post("task-slot")
  @HttpCode(200)
  buyTaskSlot(@CurrentAccountId() accountId: string): Promise<CoinsOverview> {
    return this.coins.buyTaskSlot(accountId);
  }

  @Post("friend-slot")
  @HttpCode(200)
  buyFriendSlot(@CurrentAccountId() accountId: string): Promise<CoinsOverview> {
    return this.coins.buyFriendSlot(accountId);
  }

  @Post("trade-tax-free")
  @HttpCode(200)
  buyTradeTaxFree(@CurrentAccountId() accountId: string): Promise<CoinsOverview> {
    return this.coins.buyTradeTaxFree(accountId);
  }
}
