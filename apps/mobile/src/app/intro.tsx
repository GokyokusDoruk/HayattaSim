import { useState } from "react";
import { useTranslation } from "react-i18next";
import { StyleSheet, Text, View } from "react-native";

import { Screen } from "@/layout/screen";
import { useIntro } from "@/intro/intro-context";
import { authStyles } from "@/ui/auth-styles";
import { Button } from "@/ui/form";

const SLIDES = [
  { key: "welcome", emoji: "🌍" },
  { key: "time", emoji: "⏳" },
  { key: "tasks", emoji: "✅" },
  { key: "skills", emoji: "🌳" },
  { key: "together", emoji: "🤝" },
] as const;

/** Yeni oyuncunun ilk gördüğü ekran: karakter oluşturmadan önce oyunu kısaca tanıtır. */
export default function IntroScreen() {
  const { t } = useTranslation();
  const { markSeen } = useIntro();
  const [index, setIndex] = useState(0);
  const slide = SLIDES[index] ?? SLIDES[0];
  const last = index === SLIDES.length - 1;

  return (
    <Screen>
      <View style={authStyles.form}>
        <Text style={styles.emoji} accessible={false}>
          {slide.emoji}
        </Text>
        <Text testID="intro-title" style={authStyles.title} accessibilityRole="header">
          {t(`intro.slides.${slide.key}.title`)}
        </Text>
        <Text testID="intro-body" style={styles.body}>
          {t(`intro.slides.${slide.key}.body`)}
        </Text>
        <View
          style={styles.dots}
          accessibilityLabel={t("intro.step", { current: index + 1, total: SLIDES.length })}
        >
          {SLIDES.map((s, i) => (
            <View key={s.key} style={[styles.dot, i === index && styles.dotActive]} />
          ))}
        </View>
        {last ? (
          <Button testID="intro-start" title={t("intro.start")} onPress={markSeen} />
        ) : (
          <Button testID="intro-next" title={t("intro.next")} onPress={() => setIndex(index + 1)} />
        )}
        <View style={styles.row}>
          {index > 0 ? (
            <Button
              testID="intro-back"
              variant="secondary"
              title={t("intro.back")}
              onPress={() => setIndex(index - 1)}
            />
          ) : null}
          {last ? null : (
            <Button
              testID="intro-skip"
              variant="secondary"
              title={t("intro.skip")}
              onPress={markSeen}
            />
          )}
        </View>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  emoji: { fontSize: 64, textAlign: "center" },
  body: { fontSize: 17, lineHeight: 26, color: "#11181c" },
  dots: { flexDirection: "row", justifyContent: "center", gap: 8 },
  dot: { width: 10, height: 10, borderRadius: 5, backgroundColor: "#d0d1d8" },
  dotActive: { backgroundColor: "#11181c" },
  row: { flexDirection: "row", gap: 8, flexWrap: "wrap" },
});
