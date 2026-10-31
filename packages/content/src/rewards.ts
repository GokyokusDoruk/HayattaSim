// Şablonun temel ödül paketi (×10 ölçek, bonuslardan önce). Her task kolayda toplam 60, ortada 120,
// zorda 180 puan verir (Doruk, T37). Kolay için paylar:
//   saf: 60 · saf ★: 50 + 10 mutluluk · karma: 50 ana + 10 ikinci · karma ★: 40 ana + 10 ikinci
//   + 10 mutluluk. Ana kategori (categories[0]) her zaman daha çok puan verir. Kayıp her zaman
//   ödülün yarısıdır ve game-engine tarafından hesaplanır.

import {
  RARITY_LOSS_BY_HOURS,
  RARITY_REWARD_BY_HOURS,
  TASK_DIFFICULTY,
  type TaskCategory,
} from "@hayattasim/shared";
import type { RareTaskTemplate, TaskTemplate } from "./schema.js";

export type TemplateRewards = Partial<Record<TaskCategory | "happiness", number>>;

export function templateRewards(
  t: Pick<TaskTemplate, "categories" | "difficulty" | "happiness">,
): TemplateRewards {
  // Kolay task toplamı 60; paylar 10'luk birimlerle bölünür: 6 birim saf, ★ ya da karma 1 birim
  // eksik, ikisi birden 2 birim eksik ana pay.
  const unit = TASK_DIFFICULTY[t.difficulty].reward / 6;
  const [main, second] = t.categories;
  const rewards: TemplateRewards = {};
  const happinessUnits = t.happiness ? 1 : 0;
  if (second) {
    rewards[main] = (4 + (t.happiness ? 0 : 1)) * unit;
    rewards[second] = unit;
  } else {
    rewards[main] = (6 - happinessUnits) * unit;
  }
  if (t.happiness) rewards.happiness = unit;
  return rewards;
}

/**
 * Nadir ya da efsanevi taskın puan payları (T58): toplam 6 birime bölünür; her kategori 1 birim,
 * Mutluluk 1 birim, kalan ana kategoriye (1 kategori 5, 2 kategori 4, 3 kategori 3, 4 kategori 2 birim).
 */
function rareUnits(categories: readonly string[]): Record<string, number> {
  const [main, ...others] = categories;
  const units: Record<string, number> = {};
  if (main) units[main] = 6 - categories.length;
  for (const c of others) units[c] = 1;
  units.happiness = 1;
  return units;
}

type RareInput = Readonly<Pick<RareTaskTemplate, "rarity" | "hours">> & {
  categories: readonly RareTaskTemplate["categories"][number][];
};

/**
 * Nadir ya da efsanevi taskın temel ödülü (T68): toplam `RARITY_REWARD_BY_HOURS` tablosundan.
 * Ör. 2 saatlik nadir Fiziksel + Zihinsel: toplam 240 → 160 + 40 + 40 Mutluluk.
 */
export function rareRewards(t: RareInput): TemplateRewards {
  const unit = RARITY_REWARD_BY_HOURS[t.rarity][t.hours] / 6;
  return Object.fromEntries(
    Object.entries(rareUnits(t.categories)).map(([key, units]) => [key, units * unit]),
  );
}

/**
 * Nadir ya da efsanevi taskın temel kaybı (azaltmalardan önce, T68): toplam `RARITY_LOSS_BY_HOURS`
 * tablosundan, ödülle aynı paylarla (yukarı yuvarlanır, en az 1).
 */
export function rareLosses(t: RareInput): TemplateRewards {
  const unit = RARITY_LOSS_BY_HOURS[t.rarity][t.hours] / 6;
  return Object.fromEntries(
    Object.entries(rareUnits(t.categories)).map(([key, units]) => [
      key,
      Math.max(1, Math.ceil(units * unit)),
    ]),
  );
}
