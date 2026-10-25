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
 * Başarı şansı (temel, %). T45'te nadir sıradan tasklarla aynı (60/45/30/15), efsanevi yarısıydı;
 * T46'da hepsi +15 oldu, T48'de tüm tasklardan 10 puan düşüldü (Doruk, 2026-10-20). T58'de süreler
 * kısalınca değerler aynı zorluk basamağında kaldı (1 saat eski 2 saatin, 2 saat eski 4 saatin ...).
 */
export const RARITY_BASE_SUCCESS_PCT: Record<
  Exclude<TaskRarity, "common">,
  Record<RareTaskHours, number>
> = {
  rare: { 1: 65, 2: 50, 4: 35, 8: 20, 12: 15 },
  legendary: { 1: 35, 2: 27, 4: 20, 8: 12, 12: 10 },
};

/**
 * Ödül (Doruk, T58): nadir task, aynı süredeki sıradan taskın ×2'sini, efsanevi ×8'ini verir.
 * Kayıp sıradan task kaybıyla aynıdır. Sıradan bütçe süreye göre: 2 saat 60, 4 saat 120, 8 saat
 * 180 (kolay/orta/zor ×1/×2/×3); 1 saat yarısı (30), 12 saat 1,5 katı (270).
 */
export const COMMON_REWARD_BY_HOURS: Record<RareTaskHours, number> = {
  1: 30,
  2: 60,
  4: 120,
  8: 180,
  12: 270,
};
export const RARITY_REWARD_MULTIPLIER = { rare: 2, legendary: 8 } as const;
