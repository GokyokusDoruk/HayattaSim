import {
  Controller,
  Get,
  HttpCode,
  Inject,
  Param,
  ParseUUIDPipe,
  Post,
  UseGuards,
} from "@nestjs/common";
import { AuthGuard, CurrentAccountId } from "../auth/auth.guard.js";
import { type QuestCollected, type QuestsOverview, QuestsService } from "./quests.service.js";

/** Görevler (görev 7.1b): bugünün görevleri; ilk açılışta günlük giriş ödülü verilir; biten
 * görevin coini "Topla" ile alınır. */
@Controller("quests")
@UseGuards(AuthGuard)
export class QuestsController {
  constructor(@Inject(QuestsService) private readonly quests: QuestsService) {}

  @Get()
  overview(@CurrentAccountId() accountId: string): Promise<QuestsOverview> {
    return this.quests.overview(accountId);
  }

  /** Tamamlanan görevin coinini alır (Doruk, T27). */
  @Post(":id/collect")
  @HttpCode(200)
  collect(
    @CurrentAccountId() accountId: string,
    @Param("id", ParseUUIDPipe) id: string,
  ): Promise<QuestCollected> {
    return this.quests.collect(accountId, id);
  }
}
