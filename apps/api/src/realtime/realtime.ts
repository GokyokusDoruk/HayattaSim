// Uygulama içi anlık bildirimler (architecture §8). WS yalnızca bildirim taşır; durum değiştiren
// her şey REST'tedir. Worker olayları Redis üzerinden yayınlar, API bunları bağlı oyunculara iletir.

import type {
  ChatMessageEvent,
  GroupTaskInviteEvent,
  GroupTaskUpdateEvent,
  TaskFinishedEvent,
  TradeOfferEvent,
} from "@hayattasim/shared";
import type { AppConfig } from "../config.js";

/** Bir hesabın tüm cihazlarının girdiği oda. */
export const accountRoom = (accountId: string) => `account:${accountId}`;

/** API ile worker'ın aynı Redis kanalını kullanması için anahtar (ön ek testleri ayırır). */
export const realtimeKey = (config: Pick<AppConfig, "queuePrefix">) =>
  `${config.queuePrefix}-socket.io`;

export {
  CHAT_MESSAGE,
  type ChatMessageEvent,
  GROUP_TASK_INVITE,
  type GroupTaskInviteEvent,
  GROUP_TASK_UPDATE,
  type GroupTaskUpdateEvent,
  TASK_FINISHED,
  type TaskFinishedEvent,
  TRADE_OFFER,
  type TradeOfferEvent,
} from "@hayattasim/shared";

/** Oyunculara bildirim yollar. Bildirim kaybolsa da oyun bozulmaz; ekran açılınca durum yeniden okunur. */
export abstract class Notifier {
  abstract taskFinished(accountId: string, event: TaskFinishedEvent): Promise<void>;
  /** Sohbetin üyelerine yeni mesajı iletir (gönderenin diğer cihazları dahil). */
  abstract chatMessage(accountIds: readonly string[], event: ChatMessageEvent): Promise<void>;
  /** Teklifi alan oyuncuya yeni takas teklifini bildirir. */
  abstract tradeOffer(accountId: string, event: TradeOfferEvent): Promise<void>;
  /** Davet edilenlere grup taskı davetini bildirir. */
  abstract groupTaskInvite(
    accountIds: readonly string[],
    event: GroupTaskInviteEvent,
  ): Promise<void>;
  /** Grup taskının başladığını ya da iptal olduğunu üyelere bildirir. */
  abstract groupTaskUpdate(
    accountIds: readonly string[],
    event: GroupTaskUpdateEvent,
  ): Promise<void>;
}
