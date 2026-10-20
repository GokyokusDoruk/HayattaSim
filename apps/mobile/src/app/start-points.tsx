import {
  ATTRIBUTE_CATEGORIES,
  type AttributeCategory,
  STARTING_ATTRIBUTE_POINTS,
} from "@hayattasim/shared";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { StyleSheet, Text, View } from "react-native";

import { authClient } from "@/auth/auth-context";
import { useCharacter } from "@/character/character-context";
import { SkillsPanel } from "@/skills/skills-panel";
import { claimStartingPoints, type PointsErrorKey, pointsErrorKey } from "@/skills/skills-client";
import { authStyles } from "@/ui/auth-styles";
import { Button, FormError, TextField } from "@/ui/form";

type Split = Record<AttributeCategory, string>;

const EMPTY: Split = { physical: "", mental: "", financial: "" };

/** Boş alan 0 sayılır; tam sayı olmayan yazım NaN döner. */
function amountOf(text: string): number {
  const trimmed = text.trim();
  if (trimmed === "") return 0;
  return /^\d+$/.test(trimmed) ? Number(trimmed) : Number.NaN;
}

/**
 * Oyun başı (game-rules §3, Doruk): önce 2000 puan Fiziksel / Zihinsel / Finansal arasında dilediği
 * gibi bölünür, sonra oyuncu becerileri inceleyip isterse açar ve hazır olunca oyuna başlar.
 */
export default function StartPointsScreen() {
  const { t } = useTranslation();
  const { markStarted } = useCharacter();
  const [split, setSplit] = useState<Split>(EMPTY);
  const [step, setStep] = useState<"split" | "review">("split");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<PointsErrorKey | null>(null);

  if (step === "review") {
    return (
      <SkillsPanel
        intro={
          <View style={styles.review}>
            <Text style={authStyles.title} accessibilityRole="header">
              {t("skills.start.reviewTitle")}
            </Text>
            <Text style={authStyles.note}>{t("skills.start.review")}</Text>
            <Button testID="start-game" title={t("skills.start.begin")} onPress={markStarted} />
          </View>
        }
      />
    );
  }

  const amounts = ATTRIBUTE_CATEGORIES.map((kind) => amountOf(split[kind]));
  const valid = amounts.every((a) => Number.isInteger(a));
  const remaining = STARTING_ATTRIBUTE_POINTS - amounts.reduce((sum, a) => sum + (a || 0), 0);

  const submit = async () => {
    if (!valid || remaining !== 0) {
      setError("START_INVALID_SPLIT");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const [physical = 0, mental = 0, financial = 0] = amounts;
      await claimStartingPoints(authClient, { physical, mental, financial });
      setStep("review");
    } catch (err) {
      const key = pointsErrorKey(err);
      // Başka bir cihazda zaten dağıtıldıysa doğrudan ana ekrana geç.
      if (key === "START_ALREADY_DONE") markStarted();
      else setError(key);
    }
    setBusy(false);
  };

  // Puanlar dağıtılmadan önce ağaçlar salt okunur gösterilir: oyuncu neyin kaça açıldığını görüp
  // ona göre böler (Doruk, 2026-10-20).
  return (
    <SkillsPanel
      preview
      intro={
        <View style={authStyles.form}>
          <Text style={authStyles.title} accessibilityRole="header">
            {t("skills.start.title")}
          </Text>
          <Text style={authStyles.note}>
            {t("skills.start.intro", { total: STARTING_ATTRIBUTE_POINTS })}
          </Text>
          {error ? <FormError>{t(`skills.errors.${error}`)}</FormError> : null}
          {ATTRIBUTE_CATEGORIES.map((kind, i) => (
            <TextField
              key={kind}
              testID={`start-${kind}`}
              label={t(`categories.${kind}`)}
              value={split[kind]}
              placeholder="0"
              keyboardType="number-pad"
              error={Number.isNaN(amounts[i]) ? t("skills.start.invalid") : undefined}
              onChangeText={(text) => {
                setError(null);
                setSplit((s) => ({ ...s, [kind]: text }));
              }}
            />
          ))}
          <Text testID="start-remaining" style={styles.remaining}>
            {t("skills.start.remaining", { amount: remaining })}
          </Text>
          <Button
            testID="start-submit"
            title={t("skills.start.submit")}
            busy={busy}
            onPress={() => void submit()}
          />
        </View>
      }
    />
  );
}

const styles = StyleSheet.create({
  remaining: { fontSize: 18, fontWeight: "700", color: "#11181c" },
  review: { gap: 12, marginBottom: 16 },
});
