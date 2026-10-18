import {
  skillLevelEffects,
  skillUnlockCost,
  STARTING_SKILL_BRANCHES,
} from "@hayattasim/game-engine";
import {
  ATTRIBUTE_CATEGORIES,
  type AttributeCategory,
  SKILL_TREE,
  type SkillBranch,
  STARTING_ATTRIBUTE_POINTS,
} from "@hayattasim/shared";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { authClient } from "@/auth/auth-context";
import { useCharacter } from "@/character/character-context";
import { Screen } from "@/layout/screen";
import { effectsText, skillName } from "@/skills/skill-text";
import { claimStartingPoints, type PointsErrorKey, pointsErrorKey } from "@/skills/skills-client";
import { authStyles } from "@/ui/auth-styles";
import { Button, Checkbox, FormError } from "@/ui/form";

const S1_COST = skillUnlockCost(1);

/**
 * Başlangıç 2000 puanı (game-rules §3): önce Fiziksel / Zihinsel / Finansal becerilerden S1 açılır,
 * artan puan seçilen özellik puanına geçer. Bir kez yapılır; sonra ana ekran açılır.
 */
export default function StartPointsScreen() {
  const { t } = useTranslation();
  const { markStarted } = useCharacter();
  const [skills, setSkills] = useState<SkillBranch[]>([]);
  const [leftover, setLeftover] = useState<AttributeCategory>("physical");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<PointsErrorKey | null>(null);

  const remaining = STARTING_ATTRIBUTE_POINTS - skills.length * S1_COST;

  const toggle = (branch: SkillBranch, checked: boolean) => {
    setError(null);
    if (!checked) setSkills((s) => s.filter((b) => b !== branch));
    else if (remaining >= S1_COST) setSkills((s) => [...s, branch]);
  };

  const submit = async () => {
    setBusy(true);
    setError(null);
    try {
      await claimStartingPoints(authClient, { skills, leftover });
      markStarted();
    } catch (err) {
      const key = pointsErrorKey(err);
      // Başka bir cihazda zaten dağıtıldıysa doğrudan ana ekrana geç.
      if (key === "START_ALREADY_DONE") markStarted();
      else setError(key);
      setBusy(false);
    }
  };

  return (
    <Screen>
      <View style={authStyles.form}>
        <Text style={authStyles.title}>{t("skills.start.title")}</Text>
        <Text style={authStyles.note}>
          {t("skills.start.intro", { total: STARTING_ATTRIBUTE_POINTS, cost: S1_COST })}
        </Text>
        {error ? <FormError>{t(`skills.errors.${error}`)}</FormError> : null}
        <Text testID="start-remaining" style={styles.remaining}>
          {t("skills.start.remaining", { amount: remaining })}
        </Text>
        {ATTRIBUTE_CATEGORIES.map((category) => (
          <View key={category} style={styles.group}>
            <Text style={styles.label}>{t(`categories.${category}`)}</Text>
            {STARTING_SKILL_BRANCHES.filter((b) => SKILL_TREE[b].category === category).map(
              (branch) => (
                <View key={branch} style={styles.skill}>
                  <Checkbox
                    testID={`start-skill-${branch}`}
                    label={`${t(`skills.branches.${branch}`)} S1 · ${skillName(t, branch, 1)}`}
                    checked={skills.includes(branch)}
                    onChange={(checked) => toggle(branch, checked)}
                  />
                  <Text style={styles.muted}>
                    {effectsText(t, skillLevelEffects(branch, 1, false))}
                  </Text>
                </View>
              ),
            )}
          </View>
        ))}
        <View style={styles.group}>
          <Text style={styles.label}>{t("skills.start.leftover", { amount: remaining })}</Text>
          <View style={styles.options} accessibilityRole="radiogroup">
            {ATTRIBUTE_CATEGORIES.map((category) => {
              const selected = leftover === category;
              return (
                <Pressable
                  key={category}
                  testID={`start-leftover-${category}`}
                  accessibilityRole="radio"
                  accessibilityState={{ selected }}
                  onPress={() => setLeftover(category)}
                  style={[styles.option, selected && styles.optionSelected]}
                >
                  <Text style={[styles.optionText, selected && styles.optionTextSelected]}>
                    {t(`categories.${category}`)}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>
        <Button
          testID="start-submit"
          title={t("skills.start.submit")}
          busy={busy}
          onPress={() => void submit()}
        />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  remaining: { fontSize: 18, fontWeight: "700", color: "#11181c" },
  group: { gap: 8 },
  label: { fontSize: 15, fontWeight: "600", color: "#11181c" },
  skill: { gap: 2 },
  muted: { fontSize: 13, color: "#60646c", paddingLeft: 32 },
  options: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  option: {
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: "#d0d1d8",
    backgroundColor: "#ffffff",
  },
  optionSelected: { backgroundColor: "#11181c", borderColor: "#11181c" },
  optionText: { fontSize: 15, color: "#11181c" },
  optionTextSelected: { color: "#ffffff" },
});
