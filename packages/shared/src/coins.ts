// Coin harcamaları (game-rules §11, OD-11, OD-12). Coin gerçek parayla alınamaz; görevlerden kazanılır.

import {
  BASE_FRIEND_LIMIT,
  EXTRA_FRIEND_SLOT_COIN_COSTS,
  EXTRA_TASK_SLOT_COIN_COST,
  TRADE_TAX_FREE_COIN_COST,
  MAX_TASK_SLOTS,
  SPEED_UP_COIN_COST,
  SPEED_UP_LOCK_MS,
} from "./game-config.js";

/** Sonraki task slotunun fiyatı; 5 slota ulaşılmışsa null. */
export function nextTaskSlotPrice(taskSlots: number): number | null {
  return taskSlots < MAX_TASK_SLOTS ? EXTRA_TASK_SLOT_COIN_COST : null;
}

/** "Takas vergisini sıfırla" hakkının fiyatı; zaten alınmışsa null. */
export function tradeTaxFreePrice(owned: boolean): number | null {
  return owned ? null : TRADE_TAX_FREE_COIN_COST;
}

/** Sonraki arkadaş yerinin fiyatı: 5. ve 6. yer 1000'er coin; 6 yere ulaşılmışsa null. */
export function nextFriendSlotPrice(friendSlots: number): number | null {
  return EXTRA_FRIEND_SLOT_COIN_COSTS[friendSlots - BASE_FRIEND_LIMIT] ?? null;
}

/**
 * Süren işi hemen bitirmenin fiyatı (Doruk, 2026-12-07): her zaman 5 coin. İşin bitmesine son 2 dakika
 * (gerçek süre) ya da daha az kaldıysa hemen bitirilemez: null. Hemen bitirilen iş her zaman başarılıdır.
 */
export function speedUpCost(remainingMs: number): number | null {
  return remainingMs > SPEED_UP_LOCK_MS ? SPEED_UP_COIN_COST : null;
}
