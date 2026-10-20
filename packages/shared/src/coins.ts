// Coin harcamaları (game-rules §11, OD-11, OD-12). Coin gerçek parayla alınamaz; görevlerden kazanılır.

import {
  BASE_FRIEND_LIMIT,
  EXTRA_FRIEND_SLOT_COIN_COSTS,
  EXTRA_TASK_SLOT_COIN_COST,
  TRADE_TAX_FREE_COIN_COST,
  MAX_TASK_SLOTS,
  SPEED_UP_COIN_COST_PER_HOUR,
} from "./game-config.js";

const HOUR_MS = 3_600_000;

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
 * Süren taskı hemen bitirmenin fiyatı: kalan saat aşağı yuvarlanır, her saat 10 coin (Doruk, T26).
 * Ör. 3 sa 15 dk kaldıysa 3 saat → 30 coin. 1 saatten az kaldıysa hemen bitirilemez: null
 * (Doruk, T28).
 */
export function speedUpCost(remainingMs: number, totalMs?: number): number | null {
  // Gerçek tasklar en az birkaç saat sürer; toplam süre 1 saatten kısaysa süreler kısaltılmıştır
  // (deneme ayarı `FAST_TASKS=1`) ve hemen bitirmeyi denemek için sabit 10 coin alınır.
  if (totalMs !== undefined && totalMs < HOUR_MS) {
    return remainingMs > 0 ? SPEED_UP_COIN_COST_PER_HOUR : null;
  }
  const hours = Math.floor(remainingMs / HOUR_MS);
  return hours >= 1 ? hours * SPEED_UP_COIN_COST_PER_HOUR : null;
}
