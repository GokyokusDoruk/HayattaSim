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
import { Button, FormError } from "@/ui/form";
import { PointSlider } from "@/ui/point-slider";

/** Üçüncü kategori (Finansal) kalan puanı otomatik alır; ilk ikisi serbest ayarlanır. */
const FREE = ATTRIBUTE_CATEGORIES.slice(0, 2) as readonly AttributeCategory[];
const AUTO = ATTRIBUTE_CATEGORIES[2];

/**
 * Oyun başı (game-rules §3, Doruk): önce 1500 puan Fiziksel / Zihinsel / Finansal arasında bölünür
 * (ilk iki çubuk sürüklenir ya da sayı yazılır, Finansal kalanı alır), sonra oyuncu becerileri
 * inceleyip isterse açar ve hazır olunca oyuna başlar.
 */
export default function StartPointsScreen() {
  const { t } = useTranslation();
  const { markStarted } = useCharacter();
  const [free, setFree] = useState<Record<string, number>>({ physical: 0, mental: 0 });
  const [step, setStep] = useState<"split" | "review">("split");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<PointsErrorKey | null>(null);

  if (step === "review") {
    return (
      <SkillsPanel
        // Ayrı anahtar: bölme ekranındaki panel yeniden kullanılırsa puanlar yenilenmez ve
        // harcanmamış puan 0 görünür; panel baştan kurulup dağıtılan puanları yükler.
        key="review"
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

  const physical = free.physical ?? 0;
  const mental = free.mental ?? 0;
  const financial = STARTING_ATTRIBUTE_POINTS - physical - mental;
  const amounts: Record<AttributeCategory, number> = { physical, mental, financial };

  const submit = async () => {
    setBusy(true);
    setError(null);
    try {
      await claimStartingPoints(authClient, amounts);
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
      key="split"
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
          {FREE.map((kind) => (
            <View key={kind} style={styles.bar}>
              <Text style={styles.label}>{t(`categories.${kind}`)}</Text>
              <PointSlider
                testID={`start-${kind}`}
                label={t(`categories.${kind}`)}
                value={amounts[kind]}
                total={STARTING_ATTRIBUTE_POINTS}
                max={STARTING_ATTRIBUTE_POINTS - (kind === "physical" ? mental : physical)}
                onChange={(value) => {
                  setError(null);
                  setFree((f) => ({ ...f, [kind]: value }));
                }}
              />
            </View>
          ))}
          <View style={styles.bar}>
            <Text style={styles.label}>
              {t(`categories.${AUTO}`)} · {t("skills.start.auto")}
            </Text>
            <PointSlider
              readOnly
              testID={`start-${AUTO}`}
              label={t(`categories.${AUTO}`)}
              value={financial}
              total={STARTING_ATTRIBUTE_POINTS}
              max={STARTING_ATTRIBUTE_POINTS}
              onChange={() => {}}
            />
          </View>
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
  bar: { gap: 4 },
  label: { fontSize: 15, fontWeight: "600", color: "#11181c" },
  review: { gap: 12, marginBottom: 16 },
});
