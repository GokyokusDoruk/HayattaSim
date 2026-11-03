// Coin harcamaları (game-rules §11, OD-11, OD-12). Coin gerçek parayla alınamaz; görevlerden kazanılır.

import {
  BASE_FRIEND_LIMIT,
  EXTRA_FRIEND_SLOT_COIN_COSTS,
  EXTRA_TASK_SLOT_COIN_COST,
  TRADE_TAX_FREE_COIN_COST,
  MAX_TASK_SLOTS,
  GAME_SPEED,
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
 * Süren taskı hemen bitirmenin fiyatı (Doruk, T26; T78): kalan süre oyun ölçeğine çevrilir (gerçek süre ×
 * `GAME_SPEED`), saat aşağı yuvarlanır, her saat 10 coin. Oyun 4 kat hızlı olduğundan gerçek 15 dakika
 * kalan task 1 oyun saati sayılır (10 coin); ölçek 1 iken eski kural aynen geçerlidir. Ör. oyun
 * ölçeğinde 3 sa 15 dk kaldıysa 3 saat → 30 coin. 1 oyun saatinden az kaldıysa hemen bitirilemez: null
 * (Doruk, T28). Böylece bir task'ın hızlandırma ücreti süre kısalmadan önceki kadardır (2 sa → ~20 coin).
 */
export function speedUpCost(remainingMs: number): number | null {
  const hours = Math.floor((remainingMs * GAME_SPEED) / HOUR_MS);
  return hours >= 1 ? hours * SPEED_UP_COIN_COST_PER_HOUR : null;
}
