import { Module } from "@nestjs/common";
import { AuthModule } from "../auth/auth.module.js";
import { Notifier } from "../realtime/realtime.js";
import { RedisNotifier } from "../realtime/redis-notifier.js";
import { SocialModule } from "../social/social.module.js";
import { ConversationsController, MessagesController } from "./chat.controller.js";
import { ChatService } from "./chat.service.js";

/** Mesajlar Redis üzerinden yayınlanır; Socket.IO sunucusu (Redis adaptörü) oyunculara iletir. */
@Module({
  imports: [AuthModule, SocialModule],
  controllers: [ConversationsController, MessagesController],
  providers: [ChatService, { provide: Notifier, useClass: RedisNotifier }],
})
export class ChatModule {}
