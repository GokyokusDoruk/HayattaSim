import { Inject, Injectable, type OnApplicationShutdown } from "@nestjs/common";
import { Emitter } from "@socket.io/redis-emitter";
import { Redis } from "ioredis";
import type { AppConfig } from "../config.js";
import { APP_CONFIG } from "../tokens.js";
import {
  accountRoom,
  CHAT_MESSAGE,
  type ChatMessageEvent,
  GROUP_TASK_INVITE,
  type GroupTaskInviteEvent,
  GROUP_TASK_UPDATE,
  type GroupTaskUpdateEvent,
  Notifier,
  realtimeKey,
  TASK_FINISHED,
  type TaskFinishedEvent,
  TRADE_OFFER,
  type TradeOfferEvent,
} from "./realtime.js";

/** Worker'dan bildirim: olay Redis'e yazılır, API'deki Socket.IO sunucusu oyuncuya iletir. */
@Injectable()
export class RedisNotifier extends Notifier implements OnApplicationShutdown {
  private readonly redis: Redis;
  private readonly emitter: Emitter;

  constructor(@Inject(APP_CONFIG) config: AppConfig) {
    super();
    this.redis = new Redis(config.redisUrl);
    this.emitter = new Emitter(this.redis, { key: realtimeKey(config) });
  }

  async taskFinished(accountId: string, event: TaskFinishedEvent): Promise<void> {
    this.emitter.to(accountRoom(accountId)).emit(TASK_FINISHED, event);
  }

  async chatMessage(accountIds: readonly string[], event: ChatMessageEvent): Promise<void> {
    this.emitter.to(accountIds.map(accountRoom)).emit(CHAT_MESSAGE, event);
  }

  async groupTaskInvite(accountIds: readonly string[], event: GroupTaskInviteEvent): Promise<void> {
    this.emitter.to(accountIds.map(accountRoom)).emit(GROUP_TASK_INVITE, event);
  }

  async groupTaskUpdate(accountIds: readonly string[], event: GroupTaskUpdateEvent): Promise<void> {
    if (accountIds.length > 0)
      this.emitter.to(accountIds.map(accountRoom)).emit(GROUP_TASK_UPDATE, event);
  }

  async tradeOffer(accountId: string, event: TradeOfferEvent): Promise<void> {
    this.emitter.to(accountRoom(accountId)).emit(TRADE_OFFER, event);
  }

  async onApplicationShutdown(): Promise<void> {
    await this.redis.quit();
  }
}
