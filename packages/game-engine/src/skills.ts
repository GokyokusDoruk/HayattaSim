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
    const { category, extras } = SKILL_TREE[branch];
    const variant = upgraded ? "upgraded" : "normal";
    bonuses.success[category] += SKILL_EFFECT_PCT.success[variant];

    const extra = extras[level - 1];
    if (!extra) continue;
    const pct =
      extra.scope === "category" && extra.kind !== "speed"
        ? SKILL_EFFECT_PCT.categoryGainOrLoss[variant]
        : SKILL_EFFECT_PCT.speedOrAll[variant];
    const all = extra.scope === "all";
    if (extra.kind === "gain") {
      if (all) bonuses.gainAll += pct;
      else bonuses.gain[category] += pct;
    } else if (extra.kind === "speed") {
      if (all) bonuses.speedAll += pct;
      else bonuses.speed[category] += pct;
    } else if (all) {
      bonuses.lossReductionsAll.push(pct);
    } else {
      bonuses.lossReductions[category].push(pct);
    }
  }
  return bonuses;
}
