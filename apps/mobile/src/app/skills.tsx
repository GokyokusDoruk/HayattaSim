import { TASK_CATEGORIES, type TaskCategory } from "@hayattasim/shared";
import { Stack, useLocalSearchParams } from "expo-router";
import { useTranslation } from "react-i18next";

import { SkillsPanel } from "@/skills/skills-panel";

/**
 * Bir alanın yetenek ağacı: ana ekrandaki puan şeridinde o alana basınca açılır, geri tuşu ana
 * ekrana döndürür. Ayrı bir yetenek sekmesi yoktur (Doruk, 2026-11-04).
 */
export default function Skills() {
  const { t } = useTranslation();
  const { category } = useLocalSearchParams<{ category?: string }>();
  const known = (TASK_CATEGORIES as readonly string[]).includes(category ?? "")
    ? (category as TaskCategory)
    : null;
  return (
    <>
      <Stack.Screen
        options={{
          title: known
            ? t("skills.tree", { category: t(`categories.${known}`) })
            : t("tabs.skills"),
        }}
      />
      <SkillsPanel hideCategoryTabs />
    </>
  );
}
