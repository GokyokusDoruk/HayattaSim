import { Module } from "@nestjs/common";
import { AuthModule } from "../auth/auth.module.js";
import { CharactersModule } from "../characters/characters.module.js";
import { Notifier } from "../realtime/realtime.js";
import { RedisNotifier } from "../realtime/redis-notifier.js";
import { SocialModule } from "../social/social.module.js";
import { TradesController } from "./trades.controller.js";
import { TradesService } from "./trades.service.js";

/** Takas teklifi Redis üzerinden teklifi alan oyuncuya bildirilir. */
@Module({
  imports: [AuthModule, CharactersModule, SocialModule],
  controllers: [TradesController],
  providers: [TradesService, { provide: Notifier, useClass: RedisNotifier }],
})
export class TradesModule {}
