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

/** T69: Kolay seçimde 1 saatlik, Orta'da 2 saatlik, Zor'da 4, 8 ve 12 saatlik nadir/efsanevi tasklar çıkar. */
export function rareDifficulty(hours: RareTaskHours): Difficulty {
  return hours >= 4 ? "hard" : hours === 2 ? "medium" : "easy";
}

/**
 * Seçilen zorluğa göre 4. adayın (nadir ya da efsanevi) türü, süresi ve çıkma olasılığı (on binde),
 * T71 (Doruk, 2026-11-01). Her satır bir seçim için ayrı bir dilimdir; sırayla (efsanevi önce) tek
 * zarla seçilir; aynı anda en çok bir nadir ya da efsanevi aday çıkar, kalan olasılıkta hiçbiri çıkmaz.
 * Aday her zaman seçilen kategoriden gelir. Adaylar kaydedilip iş toplanana kadar durduğundan oranlar
 * düşük tutuldu (günde bir nadir, haftada bir–iki efsanevi hedefi).
 * - Nadir: Kolay %20 (1 saat, 120), Orta %15 (2 saat, 240), Zor %10 (4 saat, 480); en zor nadir
 *   (8 saat, 960) Zor seçerken %3.
 * - Efsanevi: Kolay %5 (1 saat), Orta %5 (2 saat), Zor %4 (4 saat); daha zor (8 saat) %3 ve en zor
 *   (12 saat) %2, ikisi de Zor seçerken gelebilir.
 */
export interface RarityTier {
  rarity: Exclude<TaskRarity, "common">;
  hours: RareTaskHours;
  per10000: number;
}

export const RARITY_TIERS: Record<Difficulty, readonly RarityTier[]> = {
  easy: [
    { rarity: "legendary", hours: 1, per10000: 500 },
    { rarity: "rare", hours: 1, per10000: 2000 },
  ],
  medium: [
    { rarity: "legendary", hours: 2, per10000: 500 },
    { rarity: "rare", hours: 2, per10000: 1500 },
  ],
  hard: [
    { rarity: "legendary", hours: 4, per10000: 400 },
    { rarity: "legendary", hours: 8, per10000: 300 },
    { rarity: "legendary", hours: 12, per10000: 200 },
    { rarity: "rare", hours: 4, per10000: 1000 },
    { rarity: "rare", hours: 8, per10000: 300 },
  ],
};

/**
 * Başarı şansı (temel, %): nadir 1/2/4/8 saat %50/30/15/15 (T71: 8 saatlik %5'ten %15'e); efsanevi
 * 1/2/4/8/12 saat %40/30/20/10/8 (T71: 12 saatlik %5'ten %8'e). (Nadirde 12 saat yoktur; tablo tam
 * kalsın diye dolduruldu.)
 */
export const RARITY_BASE_SUCCESS_PCT: Record<
  Exclude<TaskRarity, "common">,
  Record<RareTaskHours, number>
> = {
  rare: { 1: 50, 2: 30, 4: 15, 8: 15, 12: 15 },
  legendary: { 1: 40, 2: 30, 4: 20, 8: 10, 12: 8 },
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
