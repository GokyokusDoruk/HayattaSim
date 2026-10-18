import type { SkillEffect } from "@hayattasim/game-engine";
import type { SkillBranch, SkillLevel } from "@hayattasim/shared";
import type { TFunction } from "i18next";

/** "Başarı +%5 · Kazanç +%25" gibi tek satır. */
export function effectsText(t: TFunction, effects: readonly SkillEffect[]): string {
  return effects.map((e) => t(`skills.effects.${e.scope}.${e.kind}`, { pct: e.pct })).join(" · ");
}

/** Becerinin adı; geliştirilmişse "Kaslı+". */
export function skillName(
  t: TFunction,
  branch: SkillBranch,
  level: SkillLevel,
  upgraded = false,
): string {
  const name = t(`skills.names.${branch}.s${level}` as "skills.names.strength.s1");
  return upgraded ? t("skills.upgradedName", { name }) : name;
}

/** Grubun adı oyuncunun dilinde. */
export function groupName(name: { tr: string; en: string }, language: string | undefined): string {
  return language === "en" ? name.en : name.tr;
}
