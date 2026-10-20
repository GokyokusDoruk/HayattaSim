// Nadir ve efsanevi tasklar (Doruk, 2026-10-20; open-decisions T45). Sıradan tasklardan çok daha
// fazla kazandırır, kaybı küçüktür ve seçim ekranında nadiren 4. aday olarak çıkar.

import type { Difficulty } from "./game-config.js";

export const TASK_RARITIES = ["common", "rare", "legendary"] as const;
export type TaskRarity = (typeof TASK_RARITIES)[number];
/** Nadir ve efsanevi task süreleri (saat): 2 saatlik hızlı, 4/8/12 sıradan zorluk süreleri. */
export const RARE_TASK_HOURS = [2, 4, 8, 12] as const;
export type RareTaskHours = (typeof RARE_TASK_HOURS)[number];

/** Kolay seçimde 2 ve 4 saatlik, Orta'da 8, Zor'da 12 saatlik nadir tasklar çıkar. */
export function rareDifficulty(hours: RareTaskHours): Difficulty {
  return hours === 12 ? "hard" : hours === 8 ? "medium" : "easy";
}

/**
 * Seçimde nadir ya da efsanevi 4. adayın çıkma olasılığı (on binde): efsanevi %2, nadir %10;
 * ikisi aynı anda çıkmaz. Deneme ayarı açıksa 4. aday hep çıkar: %70 nadir, %30 efsanevi.
 */
export const RARITY_APPEAR_PER_10000 = { legendary: 200, rare: 1000 } as const;
export const RARITY_DEMO_LEGENDARY_PER_10000 = 3000;

/**
 * Başarı şansı (temel, %). T45'te nadir sıradan tasklarla aynı (60/45/30/15), efsanevi yarısıydı;
 * Doruk (2026-10-20, T46) hepsini 15 puan artırdı. Yetenekler bu tasklara etki etmez.
 */
export const RARITY_BASE_SUCCESS_PCT: Record<
  Exclude<TaskRarity, "common">,
  Record<RareTaskHours, number>
> = {
  rare: { 2: 75, 4: 60, 8: 45, 12: 30 },
  legendary: { 2: 45, 4: 37, 8: 30, 12: 22 },
};

/**
 * Temel ödül: 4 saatlik nadir task ana kategoriye 100, her diğer kategoriye 20, Mutluluk'a 10 verir
 * (sıradan 4 saatlik 50 + 10). Çarpanlar bu pakete göre: nadir 2 sa ×0,75 · 4 sa ×1 · 8 sa ×2 ·
 * 12 sa ×3; efsanevi 4 sa ×4 (400 / 80 / 40), 8 sa ×8, 12 sa ×12, 2 sa ×1,5 (12 saatlik sıradan
 * task kadar: 150 / 30 + 15 Mutluluk).
 */
export const RARITY_REWARD_BASE = { main: 100, other: 20, happiness: 10 } as const;
export const RARITY_REWARD_MULTIPLIER: Record<
  Exclude<TaskRarity, "common">,
  Record<RareTaskHours, number>
> = {
  rare: { 2: 0.75, 4: 1, 8: 2, 12: 3 },
  legendary: { 2: 1.5, 4: 4, 8: 8, 12: 12 },
};

/**
 * Temel kayıp (azaltmalardan önce): 4 saatlik görevde ana kategori 25, diğerleri 5, Mutluluk 2.
 * Nadir ve efsanevi aynıdır; süreyle orantılı (8 sa ×2, 12 sa ×3). 2 saatlik nadirde yarısı
 * (sıradan 4 saatlik task kaybının yarısı), 2 saatlik efsanevide 4 saatlik gibi.
 */
export const RARITY_LOSS_BASE = { main: 25, other: 5, happiness: 2 } as const;
export const RARITY_LOSS_MULTIPLIER: Record<
  Exclude<TaskRarity, "common">,
  Record<RareTaskHours, number>
> = {
  rare: { 2: 0.5, 4: 1, 8: 2, 12: 3 },
  legendary: { 2: 1, 4: 1, 8: 2, 12: 3 },
};
