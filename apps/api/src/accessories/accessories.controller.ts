import { Body, Controller, Get, HttpCode, Inject, Post, UseGuards } from "@nestjs/common";
import { ACCESSORY_SLOTS } from "@hayattasim/shared";
import { z } from "zod";
import { AuthGuard, CurrentAccountId } from "../auth/auth.guard.js";
import { parseBody } from "../common/validation.js";
import { type AccessoriesView, AccessoriesService } from "./accessories.service.js";

const equipSchema = z.object({ accessoryId: z.string().min(1).max(80) });
const unequipSchema = z.object({ slot: z.enum(ACCESSORY_SLOTS) });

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

  @Post("unequip")
  @HttpCode(200)
  unequip(@CurrentAccountId() accountId: string, @Body() body: unknown): Promise<AccessoriesView> {
    return this.accessories.unequip(accountId, parseBody(unequipSchema, body).slot);
  }
}
