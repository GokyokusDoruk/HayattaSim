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

/**
 * T72: Kolay seçimde 1 saatlik, Orta'da 2 ve 4 saatlik, Zor'da 8 ve 12 saatlik nadir/efsanevi tasklar
 * çıkar.
 */
export function rareDifficulty(hours: RareTaskHours): Difficulty {
  return hours >= 8 ? "hard" : hours >= 2 ? "medium" : "easy";
}

/**
 * Seçilen zorluğa göre 4. adayın (nadir ya da efsanevi) türü, süresi ve çıkma olasılığı (on binde),
 * T72 (Doruk, 2026-11-02). Her satır bir seçim için ayrı bir dilimdir; sırayla (efsanevi önce) tek
 * zarla seçilir; aynı anda en çok bir nadir ya da efsanevi aday çıkar, kalan olasılıkta hiçbiri çıkmaz.
 * Aday her zaman seçilen kategoriden gelir.
 * Doruk, 2026-12-07: toplam nadir şansı kolay %25, orta %15, zor %10; efsanevi kolay %5, orta %4,
 * zor %3 (süreler arasında bölünür).
 * - Kolay: efsanevi 1 saat %5, nadir 1 saat %25.
 * - Orta: efsanevi 2 ve 4 saat %2'şer, nadir 2 saat %9 ve 4 saat %6.
 * - Zor: efsanevi 8 saat %1,8 ve 12 saat %1,2, nadir 8 saat %10.
 */
export interface RarityTier {
  rarity: Exclude<TaskRarity, "common">;
  hours: RareTaskHours;
  per10000: number;
}

export const RARITY_TIERS: Record<Difficulty, readonly RarityTier[]> = {
  easy: [
    { rarity: "legendary", hours: 1, per10000: 500 },
    { rarity: "rare", hours: 1, per10000: 2500 },
  ],
  medium: [
    { rarity: "legendary", hours: 2, per10000: 200 },
    { rarity: "legendary", hours: 4, per10000: 200 },
    { rarity: "rare", hours: 2, per10000: 900 },
    { rarity: "rare", hours: 4, per10000: 600 },
  ],
  hard: [
    { rarity: "legendary", hours: 8, per10000: 180 },
    { rarity: "legendary", hours: 12, per10000: 120 },
    { rarity: "rare", hours: 8, per10000: 1000 },
  ],
};

/**
 * Başarı şansı (temel, %), T72: nadir 1/2/4/8 saat %50/30/15/10; efsanevi 1/2/4/8/12 saat
 * %40/30/15/8/5. (Nadirde 12 saat yoktur; tablo tam kalsın diye dolduruldu.)
 */
export const RARITY_BASE_SUCCESS_PCT: Record<
  Exclude<TaskRarity, "common">,
  Record<RareTaskHours, number>
> = {
  rare: { 1: 50, 2: 30, 4: 15, 8: 10, 12: 10 },
  legendary: { 1: 40, 2: 30, 4: 15, 8: 8, 12: 5 },
};

/**
 * Toplam ödül: nadir 1/2/4/8 saat 120/240/480/1440 (T72: 8 saatlik 960'tan 1440'a); efsanevi eski
 * değerlerinin iki katı: 480/960/1920/2880/4320 (T68). (Nadirde 12 saat yoktur; tablo tam kalsın diye
 * 2160 yazıldı.)
 */
export const RARITY_REWARD_BY_HOURS: Record<
  Exclude<TaskRarity, "common">,
  Record<RareTaskHours, number>
> = {
  rare: { 1: 120, 2: 240, 4: 480, 8: 1440, 12: 2160 },
  legendary: { 1: 480, 2: 960, 4: 1920, 8: 2880, 12: 4320 },
};

/**
 * Toplam kayıp: nadirde kazancın dörtte biri (30/60/120), 8 saatlik nadirde 240 (T72: kazanç 1440
 * olduğu hâlde kayıp aynı kaldı); efsanevide eski kaybın iki katı (30/60/120/180/270, T68).
 */
export const RARITY_LOSS_BY_HOURS: Record<
  Exclude<TaskRarity, "common">,
  Record<RareTaskHours, number>
> = {
  rare: { 1: 30, 2: 60, 4: 120, 8: 240, 12: 240 },
  legendary: { 1: 30, 2: 60, 4: 120, 8: 180, 12: 270 },
};
