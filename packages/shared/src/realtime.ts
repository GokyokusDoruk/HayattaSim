// Sunucunun uygulamaya yolladığı anlık bildirimler (architecture §8). API, worker ve uygulama ortak.

/** Task bitti: uygulama slotu yeniler ve kısa bir bildirim kartı gösterir. */
export const TASK_FINISHED = "task.finished";

export interface TaskFinishedEvent {
  runId: string;
  status: "SUCCEEDED" | "FAILED";
  /** Grup adları doldurulmuş başlık. */
  title: { tr: string; en: string };
  /** Task sırasında bulunan aksesuarın kimliği (Doruk, 2026-10-29); bulunmadıysa yok. */
  accessory?: string;
}

/** Yeni mesaj: sohbet ekranı mesajı ekler, sohbet listesi yenilenir, başka ekrandaysa kart çıkar. */
export const CHAT_MESSAGE = "chat.message";

export interface ChatMessageEvent {
  conversationId: string;
  /** Grup sohbetinin adı; bire bir sohbette null. */
  groupName: string | null;
  message: {
    id: string;
    senderId: string;
    /** Gönderenin karakter adı. */
    senderName: string;
    body: string;
    createdAt: string;
  };
}

/** Yeni takas teklifi: teklifi alan oyuncuya kart çıkar, takas sayfası açıksa yenilenir. */
export const TRADE_OFFER = "trade.offer";

export interface TradeOfferEvent {
  tradeId: string;
  /** Teklifi verenin karakter adı. */
  fromName: string;
}

/** Grup taskı daveti: davet edilenlere kart çıkar, grup taskı sayfası açıksa yenilenir. */
export const GROUP_TASK_INVITE = "group-task.invite";

export interface GroupTaskInviteEvent {
  groupTaskId: string;
  /** Davet edenin karakter adı. */
  fromName: string;
  title: { tr: string; en: string };
}

/**
 * Grup taskı başladı (herkes kabul etti) ya da iptal oldu (biri reddetti ya da vazgeçti): üyelere
 * ve bekleyen davetlilere kart çıkar, açık ekranlar yenilenir.
 */
export const GROUP_TASK_UPDATE = "group-task.update";

export interface GroupTaskUpdateEvent {
  groupTaskId: string;
  status: "STARTED" | "CANCELLED";
  title: { tr: string; en: string };
  /** İptalde reddeden ya da vazgeçenin karakter adı. */
  byName: string | null;
}
