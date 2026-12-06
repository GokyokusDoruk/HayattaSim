import type { TaskBonus, TaskCategory } from "@hayattasim/shared";

/** Bir bonusun tek bir etkisi; şeritte ve pop-up'larda ayrı rozet olarak gösterilir. */
export type BonusEffect =
  | { kind: "gain" | "speed" | "loss"; pct: number }
  | { kind: "categoryGain" | "categorySpeed"; pct: number; category: TaskCategory };

/** `TaskBonus` nesnesini sıralı etki listesine açar: önce kazançlar, sonra hız, en son kayıp. */
export function bonusEffects(bonus: TaskBonus): BonusEffect[] {
  const effects: BonusEffect[] = [];
  if (bonus.gainPct) effects.push({ kind: "gain", pct: bonus.gainPct });
  for (const [category, pct] of Object.entries(bonus.categoryGainPct ?? {})) {
    if (pct) effects.push({ kind: "categoryGain", pct, category: category as TaskCategory });
  }
  if (bonus.speedPct) effects.push({ kind: "speed", pct: bonus.speedPct });
  for (const [category, pct] of Object.entries(bonus.categorySpeedPct ?? {})) {
    if (pct) effects.push({ kind: "categorySpeed", pct, category: category as TaskCategory });
  }
  if (bonus.lossReductionPct) effects.push({ kind: "loss", pct: bonus.lossReductionPct });
  return effects;
}

export const EFFECT_ICON: Record<BonusEffect["kind"], string> = {
  gain: "📈",
  categoryGain: "📈",
  speed: "⚡",
  categorySpeed: "⚡",
  loss: "🛡️",
};
