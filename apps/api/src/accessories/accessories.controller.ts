import { Body, Controller, Get, HttpCode, Inject, Post, UseGuards } from "@nestjs/common";
import { ACCESSORY_OUTFIT_COUNT, ACCESSORY_SLOTS } from "@hayattasim/shared";
import { z } from "zod";
import { AuthGuard, CurrentAccountId } from "../auth/auth.guard.js";
import { parseBody } from "../common/validation.js";
import { type AccessoriesView, AccessoriesService } from "./accessories.service.js";

const equipSchema = z.object({ accessoryId: z.string().min(1).max(80) });
const unequipSchema = z.object({ slot: z.enum(ACCESSORY_SLOTS) });
const itemSchema = z.object({ accessoryId: z.string().min(1).max(80) });
const outfitSchema = z.object({
  index: z
    .number()
    .int()
    .min(0)
    .max(ACCESSORY_OUTFIT_COUNT - 1),
});

/** Giriş yapmış oyuncunun aksesuar envanteri. */
@Controller("accessories")
@UseGuards(AuthGuard)
export class AccessoriesController {
  constructor(@Inject(AccessoriesService) private readonly accessories: AccessoriesService) {}

  @Get("me")
  me(@CurrentAccountId() accountId: string): Promise<AccessoriesView> {
    return this.accessories.view(accountId);
  }

  @Post("equip")
  @HttpCode(200)
  equip(@CurrentAccountId() accountId: string, @Body() body: unknown): Promise<AccessoriesView> {
    return this.accessories.equip(accountId, parseBody(equipSchema, body).accessoryId);
  }

  /** Bir tane satar (alış fiyatının yarısı coin). */
  @Post("sell")
  @HttpCode(200)
  sell(@CurrentAccountId() accountId: string, @Body() body: unknown) {
    return this.accessories.sell(accountId, parseBody(itemSchema, body).accessoryId);
  }

  /** 5 tane aynı aksesuarı bir üst nadirlikte bir aksesuara birleştirir. */
  @Post("merge")
  @HttpCode(200)
  merge(@CurrentAccountId() accountId: string, @Body() body: unknown) {
    return this.accessories.merge(accountId, parseBody(itemSchema, body).accessoryId);
  }

  @Post("unequip")
  @HttpCode(200)
  unequip(@CurrentAccountId() accountId: string, @Body() body: unknown): Promise<AccessoriesView> {
    return this.accessories.unequip(accountId, parseBody(unequipSchema, body).slot);
  }

  /** Giyilenleri kombine kaydeder. */
  @Post("outfits/save")
  @HttpCode(200)
  saveOutfit(
    @CurrentAccountId() accountId: string,
    @Body() body: unknown,
  ): Promise<AccessoriesView> {
    return this.accessories.saveOutfit(accountId, parseBody(outfitSchema, body).index);
  }

  /** Kombini giyer; elde olmayan parçalar atlanır. */
  @Post("outfits/wear")
  @HttpCode(200)
  wearOutfit(@CurrentAccountId() accountId: string, @Body() body: unknown) {
    return this.accessories.wearOutfit(accountId, parseBody(outfitSchema, body).index);
  }
}
