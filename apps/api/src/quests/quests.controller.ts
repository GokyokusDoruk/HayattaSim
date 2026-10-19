import { Controller, Get, Inject, UseGuards } from "@nestjs/common";
import { AuthGuard, CurrentAccountId } from "../auth/auth.guard.js";
import { type QuestsOverview, QuestsService } from "./quests.service.js";

/** Görevler (görev 7.1b): bugünün görevleri; ilk açılışta günlük giriş ödülü verilir. */
@Controller("quests")
@UseGuards(AuthGuard)
export class QuestsController {
  constructor(@Inject(QuestsService) private readonly quests: QuestsService) {}

  @Get()
  overview(@CurrentAccountId() accountId: string): Promise<QuestsOverview> {
    return this.quests.overview(accountId);
  }
}
