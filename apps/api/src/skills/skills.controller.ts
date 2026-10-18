import { Body, Controller, Get, HttpCode, Inject, Post, UseGuards } from "@nestjs/common";
import { ATTRIBUTE_CATEGORIES, SKILL_BRANCHES } from "@hayattasim/shared";
import { z } from "zod";
import { AuthGuard, CurrentAccountId } from "../auth/auth.guard.js";
import { parseBody } from "../common/validation.js";
import { type PointsOverview, SkillsService } from "./skills.service.js";

const branch = z.enum(SKILL_BRANCHES);
const startSchema = z.object({
  skills: z.array(branch),
  leftover: z.enum(ATTRIBUTE_CATEGORIES),
});
const unlockSchema = z.object({ branch });
const upgradeSchema = z.object({
  branch,
  level: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4)]),
});
const investSchema = z.object({
  groupId: z.string().min(1),
  amount: z.number().int().positive(),
});

/**
 * Puanlar ve beceriler. Her POST güncel durumu döner; kural ihlalleri 409 ve `code` ile gelir
 * (ör. INSUFFICIENT_POINTS, SKILL_MAX_LEVEL).
 */
@Controller("skills")
@UseGuards(AuthGuard)
export class SkillsController {
  constructor(@Inject(SkillsService) private readonly skills: SkillsService) {}

  @Get("me")
  me(@CurrentAccountId() accountId: string): Promise<PointsOverview> {
    return this.skills.overview(accountId);
  }

  /** Başlangıç 2000 puanının dağıtılması (bir kez). */
  @Post("start")
  @HttpCode(200)
  start(@CurrentAccountId() accountId: string, @Body() body: unknown): Promise<PointsOverview> {
    const { skills, leftover } = parseBody(startSchema, body);
    return this.skills.claimStart(accountId, skills, leftover);
  }

  @Post("unlock")
  @HttpCode(200)
  unlock(@CurrentAccountId() accountId: string, @Body() body: unknown): Promise<PointsOverview> {
    return this.skills.unlock(accountId, parseBody(unlockSchema, body).branch);
  }

  @Post("upgrade")
  @HttpCode(200)
  upgrade(@CurrentAccountId() accountId: string, @Body() body: unknown): Promise<PointsOverview> {
    const { branch, level } = parseBody(upgradeSchema, body);
    return this.skills.upgrade(accountId, branch, level);
  }

  /** Kimlik puanını bir gruba yatırır (geri alınmaz). */
  @Post("invest")
  @HttpCode(200)
  invest(@CurrentAccountId() accountId: string, @Body() body: unknown): Promise<PointsOverview> {
    const { groupId, amount } = parseBody(investSchema, body);
    return this.skills.invest(accountId, groupId, amount);
  }
}
