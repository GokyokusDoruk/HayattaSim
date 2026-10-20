// Şablonun temel ödül paketi (×10 ölçek, bonuslardan önce). Her task kolayda toplam 60, ortada 120,
// zorda 180 puan verir (Doruk, T37). Kolay için paylar:
//   saf: 60 · saf ★: 50 + 10 mutluluk · karma: 50 ana + 10 ikinci · karma ★: 40 ana + 10 ikinci
//   + 10 mutluluk. Ana kategori (categories[0]) her zaman daha çok puan verir. Kayıp her zaman
//   ödülün yarısıdır ve game-engine tarafından hesaplanır.

import {
  RARITY_LOSS_BASE,
  RARITY_LOSS_MULTIPLIER,
  RARITY_REWARD_BASE,
  RARITY_REWARD_MULTIPLIER,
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

/** Yarım yukarı yuvarlama (7,5 → 8). */
const roundHalfUp = (value: number) => Math.floor(value + 0.5);

/**
 * Nadir ya da efsanevi taskın temel ödülü: ana kategori, diğer kategoriler ve Mutluluk
 * (`RARITY_REWARD_BASE` × tür ve süre çarpanı). Ör. 4 saatlik nadir Fiziksel + Zihinsel:
 * 100 + 20 + 10 Mutluluk; efsanevi 400 + 80 + 40.
 */
export function rareRewards(
  t: Readonly<Pick<RareTaskTemplate, "rarity" | "hours">> & {
    categories: readonly RareTaskTemplate["categories"][number][];
  },
): TemplateRewards {
  const k = RARITY_REWARD_MULTIPLIER[t.rarity][t.hours];
  const [main, ...others] = t.categories;
  const rewards: TemplateRewards = {};
  if (main) rewards[main] = roundHalfUp(RARITY_REWARD_BASE.main * k);
  for (const c of others) rewards[c] = roundHalfUp(RARITY_REWARD_BASE.other * k);
  rewards.happiness = roundHalfUp(RARITY_REWARD_BASE.happiness * k);
  return rewards;
}

/** Nadir ya da efsanevi taskın temel kaybı (azaltmalardan önce); yukarı yuvarlanır, en az 1. */
export function rareLosses(
  t: Readonly<Pick<RareTaskTemplate, "rarity" | "hours">> & {
    categories: readonly RareTaskTemplate["categories"][number][];
  },
): TemplateRewards {
  const k = RARITY_LOSS_MULTIPLIER[t.rarity][t.hours];
  const [main, ...others] = t.categories;
  const up = (value: number) => Math.max(1, Math.ceil(value * k));
  const losses: TemplateRewards = {};
  if (main) losses[main] = up(RARITY_LOSS_BASE.main);
  for (const c of others) losses[c] = up(RARITY_LOSS_BASE.other);
  losses.happiness = up(RARITY_LOSS_BASE.happiness);
  return losses;
}
