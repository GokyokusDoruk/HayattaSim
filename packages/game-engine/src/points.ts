// Puan kuralları: beceri açma ve geliştirme maliyeti, başlangıç 2000 puanı, mensubiyet
// (game-rules §3, §4, §6). Cüzdan ve defter sunucuda; burada yalnızca saf hesaplar var.

import {
  ATTRIBUTE_CATEGORIES,
  type AttributeCategory,
  SKILL_LEVEL_COST,
  SKILL_TREE,
  SKILL_UPGRADE_COST,
  type SkillBranch,
  type SkillLevel,
  STARTING_ATTRIBUTE_POINTS,
  type TaskCategory,
} from "@hayattasim/shared";
import type { OwnedSkill } from "./skills.js";

/** Kuralı çiğneyen isteğin kodu; istemci kendi dilindeki metne çevirir. */
export type PointRuleError =
  "SKILL_MAX_LEVEL" | "SKILL_NOT_OWNED" | "SKILL_ALREADY_UPGRADED" | "START_INVALID_SPLIT";

export class PointRuleViolation extends Error {
  constructor(readonly code: PointRuleError) {
    super(code);
  }
}

/** Beceri açmak ve geliştirmek dalın kendi kategorisinin puanıyla ödenir (Güç → Fiziksel). */
export function skillWallet(branch: SkillBranch): TaskCategory {
  return SKILL_TREE[branch].category;
}

/** Dalda açılacak sıradaki seviye; dal tamamsa hata. Dallar sırayla açılır (S1 → S2 → ...). */
export function nextSkillLevel(owned: readonly OwnedSkill[], branch: SkillBranch): SkillLevel {
  const levels = owned.filter((s) => s.branch === branch).length;
  if (levels >= SKILL_TREE[branch].extras.length) throw new PointRuleViolation("SKILL_MAX_LEVEL");
  return (levels + 1) as SkillLevel;
}

function costAt(costs: readonly number[], level: SkillLevel): number {
  const cost = costs[level - 1];
  if (cost === undefined) throw new RangeError(`S${level} için maliyet yok`);
  return cost;
}

export function skillUnlockCost(level: SkillLevel): number {
  return costAt(SKILL_LEVEL_COST, level);
}

/** Açılmış bir beceri bir kez geliştirilebilir (Kaslı → Daha Kaslı). */
export function skillUpgradeCost(
  owned: readonly OwnedSkill[],
  branch: SkillBranch,
  level: SkillLevel,
): number {
  const skill = owned.find((s) => s.branch === branch && s.level === level);
  if (!skill) throw new PointRuleViolation("SKILL_NOT_OWNED");
  if (skill.upgraded) throw new PointRuleViolation("SKILL_ALREADY_UPGRADED");
  return costAt(SKILL_UPGRADE_COST, level);
}

/** Başlangıç puanının Fiziksel / Zihinsel / Finansal arasındaki dağılımı. */
export type StartingSplit = Record<AttributeCategory, number>;

/**
 * Başlangıçtaki 2000 puanı oyuncu üç özellik puanına dilediği gibi böler (Doruk); ör. 1200
 * Fiziksel, 800 Zihinsel, 0 Finansal. Beceriler sonra bu puanlarla normal maliyetle açılır.
 */
export function planStartingPoints(split: StartingSplit): StartingSplit {
  const amounts = ATTRIBUTE_CATEGORIES.map((kind) => split[kind]);
  if (amounts.some((a) => !Number.isInteger(a) || a < 0)) {
    throw new PointRuleViolation("START_INVALID_SPLIT");
  }
  const total = amounts.reduce((sum, a) => sum + a, 0);
  if (total !== STARTING_ATTRIBUTE_POINTS) throw new PointRuleViolation("START_INVALID_SPLIT");
  return Object.fromEntries(ATTRIBUTE_CATEGORIES.map((k) => [k, split[k]])) as StartingSplit;
}

export interface GroupInvestment {
  groupId: string;
  amount: number;
  /** Bu toplama ulaşıldığı an (gruba yapılan son yatırım). */
  reachedAt: Date;
}

/**
 * Mensubiyet: bir alanda en çok puan yatırılan grup. Eşitlikte o puana ilk ulaşılan grup kazanır
 * (Doruk). Hiç yatırım yoksa mensubiyet yoktur.
 */
export function affiliation(investments: readonly GroupInvestment[]): string | null {
  let best: GroupInvestment | null = null;
  for (const inv of investments) {
    if (inv.amount <= 0) continue;
    if (
      !best ||
      inv.amount > best.amount ||
      (inv.amount === best.amount && inv.reachedAt.getTime() < best.reachedAt.getTime())
    ) {
      best = inv;
    }
  }
  return best?.groupId ?? null;
}
