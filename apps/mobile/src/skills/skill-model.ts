// Beceri ekranının saf modeli: her dal için seviyeler, etkileri, maliyetler ve açılabilirlik.

import {
  nextSkillLevel,
  PointRuleViolation,
  type SkillEffect,
  skillLevelEffects,
  skillUnlockCost,
  skillWallet,
} from "@hayattasim/game-engine";
import {
  SKILL_BRANCHES,
  SKILL_TREE,
  SKILL_UPGRADE_COST,
  type SkillBranch,
  type SkillLevel,
  type TaskCategory,
} from "@hayattasim/shared";

import type { OwnedSkill, PointsOverview } from "./skills-client";

export interface SkillLevelRow {
  level: SkillLevel;
  owned: boolean;
  upgraded: boolean;
  /** Şu anki etkiler (geliştirilmişse yükseltilmiş değerler). */
  effects: SkillEffect[];
  /** Geliştirilmemiş hâlin etkileri; ağaçta seviye düğümü bunları, geliştirme düğümü farkı gösterir. */
  baseEffects: SkillEffect[];
  /** Geliştirilince geçerli olacak etkiler. */
  upgradedEffects: SkillEffect[];
  /** Geliştirmenin eklediği fark (ör. başarı +%5, kazanç +%15); geliştirme düğümünde "Ekstra" yazar. */
  upgradeExtras: SkillEffect[];
  upgradeCost: number;
  /** Açılmış, geliştirilmemiş ve puan yetiyor. */
  canUpgrade: boolean;
}

export interface SkillBranchRow {
  branch: SkillBranch;
  /** Ödemenin yapıldığı puan türü (dalın kategorisi). */
  wallet: TaskCategory;
  levels: SkillLevelRow[];
  /** Açılacak sıradaki seviye; dal tamamsa null. */
  next: { level: SkillLevel; cost: number; affordable: boolean } | null;
}

function nextLevel(owned: readonly OwnedSkill[], branch: SkillBranch): SkillLevel | null {
  try {
    return nextSkillLevel(owned, branch);
  } catch (err) {
    if (err instanceof PointRuleViolation) return null;
    throw err;
  }
}

export function skillRows(overview: Pick<PointsOverview, "skills" | "wallets">): SkillBranchRow[] {
  return SKILL_BRANCHES.map((branch) => {
    const wallet = skillWallet(branch);
    const balance = overview.wallets[wallet];
    const levels = SKILL_TREE[branch].extras.map((_, i): SkillLevelRow => {
      const level = (i + 1) as SkillLevel;
      const skill = overview.skills.find((s) => s.branch === branch && s.level === level);
      const upgradeCost = SKILL_UPGRADE_COST[i] ?? 0;
      const effects = skillLevelEffects(branch, level, !!skill?.upgraded);
      const upgradedEffects = skillLevelEffects(branch, level, true);
      const baseEffects = skillLevelEffects(branch, level, false);
      return {
        level,
        owned: !!skill,
        upgraded: !!skill?.upgraded,
        effects,
        baseEffects,
        upgradedEffects,
        upgradeExtras: upgradedEffects.map((e, k) => ({
          ...e,
          pct: e.pct - (baseEffects[k]?.pct ?? 0),
        })),
        upgradeCost,
        canUpgrade: !!skill && !skill.upgraded && balance >= upgradeCost,
      };
    });
    const level = nextLevel(overview.skills, branch);
    const cost = level ? skillUnlockCost(level) : 0;
    return {
      branch,
      wallet,
      levels,
      next: level ? { level, cost, affordable: balance >= cost } : null,
    };
  });
}
