import {
  Body,
  Controller,
  Get,
  HttpCode,
  Inject,
  Param,
  ParseUUIDPipe,
  Post,
  UseGuards,
} from "@nestjs/common";
import { z } from "zod";
import { AuthGuard, CurrentAccountId } from "../auth/auth.guard.js";
import { parseBody } from "../common/validation.js";
import { PersonalEventsService } from "./personal-events.service.js";

const chooseSchema = z.object({ choice: z.union([z.literal(0), z.literal(1)]) });

/** Kişisel seçimli event (game-rules §9): günde bir, iki seçenek, bir kez seçilir. */
@Controller("events/personal")
@UseGuards(AuthGuard)
export class PersonalEventsController {
  constructor(@Inject(PersonalEventsService) private readonly events: PersonalEventsService) {}

  /** Bugünün eventi ve (seçildiyse) sonucu; oyuncunun dönemine uygun event yoksa `{ event: null }`. */
  @Get("today")
  async today(@CurrentAccountId() accountId: string) {
    return { event: await this.events.today(accountId) };
  }

  /** Ör. `POST /events/personal/{id}/choose { "choice": 0 }` → sonuç hemen çıkar, puanlar Topla ile gelir. */
  @Post(":id/choose")
  @HttpCode(200)
  async choose(
    @CurrentAccountId() accountId: string,
    @Param("id", ParseUUIDPipe) id: string,
    @Body() body: unknown,
  ) {
    const { choice } = parseBody(chooseSchema, body);
    return { event: await this.events.choose(accountId, id, choice) };
  }

  /** "Topla": seçimin kazancı ya da kaybı bakiyelere uygulanır. */
  @Post(":id/collect")
  @HttpCode(200)
  async collect(@CurrentAccountId() accountId: string, @Param("id", ParseUUIDPipe) id: string) {
    return { event: await this.events.collect(accountId, id) };
  }
}
