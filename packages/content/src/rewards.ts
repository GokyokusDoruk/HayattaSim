// Şablonun temel ödül paketi (×10 ölçek, bonuslardan önce). Kalıplar: task-catalog-draft.
// A/B: zorluğun ödülü tek kategoriye; C: ödül iki kategoriye yarı yarıya (toplam aynı kalır);
// ★ mutluluk eki ödülün dörtte biri (kolay +10, orta +20, zor +30). Kayıp her zaman ödülün yarısıdır
// ve game-engine tarafından hesaplanır.

import { TASK_DIFFICULTY, type TaskCategory } from "@hayattasim/shared";
import type { TaskTemplate } from "./schema.js";

export type TemplateRewards = Partial<Record<TaskCategory | "happiness", number>>;

export function templateRewards(
  t: Pick<TaskTemplate, "categories" | "difficulty" | "happiness">,
): TemplateRewards {
  const base = TASK_DIFFICULTY[t.difficulty].reward;
  const share = base / t.categories.length;
  const rewards: TemplateRewards = {};
  for (const category of t.categories) rewards[category] = share;
  if (t.happiness) rewards.happiness = base / 4;
  return rewards;
}
