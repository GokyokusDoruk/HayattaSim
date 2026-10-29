import { Body, Controller, Get, HttpCode, Inject, Post, UseGuards } from "@nestjs/common";
import { z } from "zod";
import { AuthGuard, CurrentAccountId } from "../auth/auth.guard.js";
import { parseBody } from "../common/validation.js";
import { type ShopView, ShopService } from "./shop.service.js";

const buySchema = z.object({ accessoryId: z.string().min(1).max(80) });

/** Günlük aksesuar mağazası. */
@Controller("shop")
@UseGuards(AuthGuard)
export class ShopController {
  constructor(@Inject(ShopService) private readonly shop: ShopService) {}

  @Get()
  view(@CurrentAccountId() accountId: string): Promise<ShopView> {
    return this.shop.view(accountId);
  }

  @Post("buy")
  @HttpCode(200)
  buy(@CurrentAccountId() accountId: string, @Body() body: unknown): Promise<ShopView> {
    return this.shop.buy(accountId, parseBody(buySchema, body).accessoryId);
  }
}
