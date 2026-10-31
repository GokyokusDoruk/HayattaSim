// Nadir ve efsanevi tasklar (Doruk, 2026-10-20; open-decisions T45). Sıradan tasklardan çok daha
// fazla kazandırır, kaybı küçüktür ve seçim ekranında nadiren 4. aday olarak çıkar.

import type { Difficulty } from "./game-config.js";

export const TASK_RARITIES = ["common", "rare", "legendary"] as const;
export type TaskRarity = (typeof TASK_RARITIES)[number];
/**
 * Nadir ve efsanevi task süreleri (saat): 1 saatlik hızlı, 2/4/8 sıradan zorluk süreleri, 12 saatlik
 * yalnız efsanevi (Doruk, T58).
 */
export const RARE_TASK_HOURS = [1, 2, 4, 8, 12] as const;
export type RareTaskHours = (typeof RARE_TASK_HOURS)[number];

/** Kolay seçimde 1 ve 2 saatlik, Orta'da 4, Zor'da 8 ve 12 saatlik nadir tasklar çıkar. */
export function rareDifficulty(hours: RareTaskHours): Difficulty {
  return hours >= 8 ? "hard" : hours === 4 ? "medium" : "easy";
}

/**
 * Seçimde nadir ya da efsanevi 4. adayın çıkma olasılığı (on binde): efsanevi %2, nadir %10;
 * ikisi aynı anda çıkmaz. Deneme ayarı açıksa 4. aday hep çıkar: %70 nadir, %30 efsanevi.
 */
export const RARITY_APPEAR_PER_10000 = { legendary: 200, rare: 1000 } as const;
export const RARITY_DEMO_LEGENDARY_PER_10000 = 3000;

/**
 * Başarı şansı (temel, %), T68 (Doruk, 2026-10-31): nadir 1/2/4/8 saat %50/30/15/5; efsanevi
 * 1/2/4/8/12 saat %40/30/20/10/5. (Nadirde 12 saat yoktur; tablo tam kalsın diye dolduruldu.)
 */
export const RARITY_BASE_SUCCESS_PCT: Record<
  Exclude<TaskRarity, "common">,
  Record<RareTaskHours, number>
> = {
  rare: { 1: 50, 2: 30, 4: 15, 8: 5, 12: 5 },
  legendary: { 1: 40, 2: 30, 4: 20, 8: 10, 12: 5 },
};

/**
 * Toplam ödül (T68): nadir 1/2/4/8 saat 120/240/480/960; efsanevi eski değerlerinin iki katı:
 * 480/960/1920/2880/4320. (Nadirde 12 saat yoktur; tablo tam kalsın diye 1440 yazıldı.)
 */
export const RARITY_REWARD_BY_HOURS: Record<
  Exclude<TaskRarity, "common">,
  Record<RareTaskHours, number>
> = {
  rare: { 1: 120, 2: 240, 4: 480, 8: 960, 12: 1440 },
  legendary: { 1: 480, 2: 960, 4: 1920, 8: 2880, 12: 4320 },
};

/**
 * Toplam kayıp (T68): nadirde kazancın dörtte biri (30/60/120/240); efsanevide eski kaybın iki katı
 * (30/60/120/180/270).
 */
export const RARITY_LOSS_BY_HOURS: Record<
  Exclude<TaskRarity, "common">,
  Record<RareTaskHours, number>
> = {
  rare: { 1: 30, 2: 60, 4: 120, 8: 240, 12: 360 },
  legendary: { 1: 30, 2: 60, 4: 120, 8: 180, 12: 270 },
};
