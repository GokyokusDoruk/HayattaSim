import type { SkillEffect } from "@hayattasim/game-engine";
import type { SkillBranch, SkillLevel, TaskCategory } from "@hayattasim/shared";
import type { TFunction } from "i18next";

/** Etkilerin satırları: "Fiziksel Task Başarı Oranı +%5", "Tüm Tasklarda Kazanç +%10" gibi. */
export function effectLines(
  t: TFunction,
  effects: readonly SkillEffect[],
  category: TaskCategory,
  extra = false,
): string[] {
  return effects.map((e) => {
    const line = t(`skills.effects.${e.scope}.${e.kind}`, {
      pct: e.pct,
      category: t(`categories.${category}`),
    });
    return extra ? t("skills.effects.extra", { effect: line }) : line;
  });
}

/** Becerinin adı; geliştirilmişse "Kaslı++". */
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
