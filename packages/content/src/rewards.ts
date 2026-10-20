// Şablonun temel ödül paketi (×10 ölçek, bonuslardan önce). Her task kolayda toplam 60, ortada 120,
// zorda 180 puan verir (Doruk, T37). Kolay için paylar:
//   saf: 60 · saf ★: 50 + 10 mutluluk · karma: 50 ana + 10 ikinci · karma ★: 40 ana + 10 ikinci
//   + 10 mutluluk. Ana kategori (categories[0]) her zaman daha çok puan verir. Kayıp her zaman
//   ödülün yarısıdır ve game-engine tarafından hesaplanır.

import { TASK_DIFFICULTY, type TaskCategory } from "@hayattasim/shared";
import type { TaskTemplate } from "./schema.js";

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
