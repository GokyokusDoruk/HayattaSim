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
 * Süren taskı hemen bitirmenin fiyatı: kalan GERÇEK saat aşağı yuvarlanır, her saat 10 coin (Doruk, T26).
 * Ör. 3 sa 15 dk kaldıysa 3 saat → 30 coin. 1 saatten az kaldıysa hemen bitirilemez: null (Doruk, T28).
 * Task süreleri 4 kat kısa olduğundan (T73) 2 saatlik kolay task (30 dk) hiç hızlandırılamaz.
 */
export function speedUpCost(remainingMs: number): number | null {
  const hours = Math.floor(remainingMs / HOUR_MS);
  return hours >= 1 ? hours * SPEED_UP_COIN_COST_PER_HOUR : null;
}
