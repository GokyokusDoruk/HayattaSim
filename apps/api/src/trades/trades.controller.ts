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
import { TRADABLE_KINDS, TRADE_MIN_AMOUNT } from "@hayattasim/shared";
import { z } from "zod";
import { AuthGuard, CurrentAccountId, NoGuestGuard } from "../auth/auth.guard.js";
import { parseBody } from "../common/validation.js";
import { type TradesOverview, TradesService } from "./trades.service.js";

const amount = z.number().int().min(TRADE_MIN_AMOUNT).max(1_000_000_000);
const proposalSchema = z.object({
  playerId: z.uuid(),
  giveKind: z.enum(TRADABLE_KINDS),
  giveAmount: amount,
  wantKind: z.enum(TRADABLE_KINDS),
  wantAmount: amount,
});
const termsSchema = proposalSchema.omit({ playerId: true });
const uuid = new ParseUUIDPipe();

/**
 * Puan takası (görev 6.4). Her istek güncel takas sayfasını döner; kural ihlalleri 409 ve `code`
 * ile gelir (ör. TRADE_DAILY_LIMIT, INSUFFICIENT_POINTS).
 */
@Controller("trades")
@UseGuards(AuthGuard, NoGuestGuard)
export class TradesController {
  constructor(@Inject(TradesService) private readonly trades: TradesService) {}

  @Get()
  overview(@CurrentAccountId() accountId: string): Promise<TradesOverview> {
    return this.trades.overview(accountId);
  }

  /** Arkadaşa teklif: verdiğim tür ve miktar, karşılığında istediğim tür ve miktar. */
  @Post()
  @HttpCode(200)
  propose(@CurrentAccountId() accountId: string, @Body() body: unknown): Promise<TradesOverview> {
    return this.trades.propose(accountId, parseBody(proposalSchema, body));
  }

  @Post(":id/accept")
  @HttpCode(200)
  accept(
    @CurrentAccountId() accountId: string,
    @Param("id", uuid) id: string,
  ): Promise<TradesOverview> {
    return this.trades.accept(accountId, id);
  }

  /** Karşı teklif: ben bunu veririm, şunu isterim. İlk teklif kapanır, yerine yenisi açılır. */
  @Post(":id/counter")
  @HttpCode(200)
  counter(
    @CurrentAccountId() accountId: string,
    @Param("id", uuid) id: string,
    @Body() body: unknown,
  ): Promise<TradesOverview> {
    return this.trades.counter(accountId, id, parseBody(termsSchema, body));
  }

  @Post(":id/decline")
  @HttpCode(200)
  decline(
    @CurrentAccountId() accountId: string,
    @Param("id", uuid) id: string,
  ): Promise<TradesOverview> {
    return this.trades.decline(accountId, id);
  }

  /** Teklifi veren geri alır. */
  @Delete(":id")
  cancel(
    @CurrentAccountId() accountId: string,
    @Param("id", uuid) id: string,
  ): Promise<TradesOverview> {
    return this.trades.cancel(accountId, id);
  }
}
