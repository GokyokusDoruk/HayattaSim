// Sahip olunan becerilerin task bonuslarına çevrilmesi (game-rules §6).

import {
  SKILL_EFFECT_PCT,
  SKILL_TREE,
  type SkillBranch,
  type SkillLevel,
  TASK_CATEGORIES,
  type TaskCategory,
} from "@hayattasim/shared";

/** Açılmış bir beceri seviyesi; `upgraded` geliştirilmiş hâli (ör. Kaslı → Daha Kaslı). */
export interface OwnedSkill {
  branch: SkillBranch;
  level: SkillLevel;
  upgraded: boolean;
}

export interface SkillBonuses {
  /** Kategorideki başarı şansı artışı (puan yüzde). */
  success: Record<TaskCategory, number>;
  /** Yalnızca o kategoriye özel kazanç artışı. */
  gain: Record<TaskCategory, number>;
  /** Tüm tasklarda kazanç artışı. */
  gainAll: number;
  speed: Record<TaskCategory, number>;
  speedAll: number;
  /** Kayıp azaltmaları toplanmaz, çarpılır; bu yüzden tek tek tutulur. */
  lossReductions: Record<TaskCategory, number[]>;
  lossReductionsAll: number[];
}

function perCategory<T>(make: () => T): Record<TaskCategory, T> {
  return Object.fromEntries(TASK_CATEGORIES.map((c) => [c, make()])) as Record<TaskCategory, T>;
}

/** Her dal sırayla açılır: S2 için S1 gerekir, aynı seviye iki kez açılamaz. */
export function assertValidSkills(skills: readonly OwnedSkill[]): void {
  const levels = new Map<SkillBranch, Set<number>>();
  for (const { branch, level } of skills) {
    if (level > SKILL_TREE[branch].extras.length) {
      throw new RangeError(`${branch} dalında S${level} yok`);
    }
    const owned = levels.get(branch) ?? new Set<number>();
    if (owned.has(level)) throw new RangeError(`${branch} S${level} iki kez açılmış`);
    owned.add(level);
    levels.set(branch, owned);
  }
  for (const [branch, owned] of levels) {
    for (const level of owned) {
      if (level > 1 && !owned.has(level - 1)) {
        throw new RangeError(`${branch} S${level} için önce S${level - 1} açılmalı`);
      }
    }
  }
}

/** Bir beceri seviyesinin tek bir etkisi; `scope: "category"` dalın kendi kategorisidir. */
export interface SkillEffect {
  kind: "success" | "gain" | "speed" | "lossReduction";
  scope: "category" | "all";
  pct: number;
}

/**
 * Seviyenin etkileri: her seviye kendi kategorisinde başarı şansı, S2 ve sonrası bir ek etki.
 * Geliştirilmiş hâl değerleri yükseltir (eskisinin yerine geçer).
 */
export function skillLevelEffects(
  branch: SkillBranch,
  level: SkillLevel,
  upgraded: boolean,
): SkillEffect[] {
  const variant = upgraded ? "upgraded" : "normal";
  const effects: SkillEffect[] = [
    { kind: "success", scope: "category", pct: SKILL_EFFECT_PCT.success[variant] },
  ];
  const extra = SKILL_TREE[branch].extras[level - 1];
  if (extra) {
    const pct =
      extra.scope === "category" && extra.kind !== "speed"
        ? SKILL_EFFECT_PCT.categoryGainOrLoss[variant]
        : SKILL_EFFECT_PCT.speedOrAll[variant];
    effects.push({ kind: extra.kind, scope: extra.scope, pct });
  }
  return effects;
}

export function skillBonuses(skills: readonly OwnedSkill[]): SkillBonuses {
  assertValidSkills(skills);
  const bonuses: SkillBonuses = {
    success: perCategory(() => 0),
    gain: perCategory(() => 0),
    gainAll: 0,
    speed: perCategory(() => 0),
    speedAll: 0,
    lossReductions: perCategory((): number[] => []),
    lossReductionsAll: [],
  };
  for (const { branch, level, upgraded } of skills) {
    const { category } = SKILL_TREE[branch];
    for (const effect of skillLevelEffects(branch, level, upgraded)) {
      const all = effect.scope === "all";
      if (effect.kind === "success") {
        bonuses.success[category] += effect.pct;
      } else if (effect.kind === "gain") {
        if (all) bonuses.gainAll += effect.pct;
        else bonuses.gain[category] += effect.pct;
      } else if (effect.kind === "speed") {
        if (all) bonuses.speedAll += effect.pct;
        else bonuses.speed[category] += effect.pct;
      } else if (all) {
        bonuses.lossReductionsAll.push(effect.pct);
      } else {
        bonuses.lossReductions[category].push(effect.pct);
      }
    }
  }
  return bonuses;
}
