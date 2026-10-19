// Coin harcamaları (game-rules §11, OD-11, OD-12). Coin gerçek parayla alınamaz; görevlerden kazanılır.

import {
  BASE_FRIEND_LIMIT,
  EXTRA_FRIEND_SLOT_COIN_COSTS,
  EXTRA_TASK_SLOT_COIN_COST,
  MAX_TASK_SLOTS,
  SPEED_UP_COIN_COST_PER_HOUR,
} from "./game-config.js";

const HOUR_MS = 3_600_000;

/** Sonraki task slotunun fiyatı; 5 slota ulaşılmışsa null. */
export function nextTaskSlotPrice(taskSlots: number): number | null {
  return taskSlots < MAX_TASK_SLOTS ? EXTRA_TASK_SLOT_COIN_COST : null;
}

/** Sonraki arkadaş yerinin fiyatı: 5. yer 500, 6. yer 1000; 6 yere ulaşılmışsa null. */
export function nextFriendSlotPrice(friendSlots: number): number | null {
  return EXTRA_FRIEND_SLOT_COIN_COSTS[friendSlots - BASE_FRIEND_LIMIT] ?? null;
}

/**
 * Süren taskı hemen bitirmenin fiyatı: kalan her (başlamış) saat 20 coin.
 * Ör. 3 sa 10 dk kaldıysa 4 saat → 80 coin; 59 dk kaldıysa 20 coin.
 */
export function speedUpCost(remainingMs: number): number {
  if (remainingMs <= 0) return 0;
  return Math.ceil(remainingMs / HOUR_MS) * SPEED_UP_COIN_COST_PER_HOUR;
}
