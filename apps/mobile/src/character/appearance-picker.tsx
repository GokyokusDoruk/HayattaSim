import { GENDERS, type Gender, SKIN_TONES, type SkinTone } from "@hayattasim/shared";
import { useTranslation } from "react-i18next";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { SKIN_COLORS } from "./body-model";

/** Cinsiyet ve ten rengi seçimi: karakter oluştururken ve profilde kullanılır. */
export function AppearancePicker({
  gender,
  skinTone,
  onChange,
}: {
  gender: Gender;
  skinTone: SkinTone;
  onChange(next: { gender: Gender; skinTone: SkinTone }): void;
}) {
  const { t } = useTranslation();
  return (
    <View style={styles.wrap}>
      <View style={styles.field}>
        <Text style={styles.label}>{t("character.appearance.gender")}</Text>
        <View style={styles.row} accessibilityRole="radiogroup">
          {GENDERS.map((g) => (
            <Pressable
              key={g}
              testID={`gender-${g}`}
              accessibilityRole="radio"
              accessibilityState={{ checked: g === gender }}
              onPress={() => onChange({ gender: g, skinTone })}
              style={[styles.chip, g === gender && styles.chipSelected]}
            >
              <Text style={[styles.chipText, g === gender && styles.chipTextSelected]}>
                {t(`character.appearance.${g}`)}
              </Text>
            </Pressable>
          ))}
        </View>
      </View>
      <View style={styles.field}>
        <Text style={styles.label}>{t("character.appearance.skin")}</Text>
        <View style={styles.row} accessibilityRole="radiogroup">
          {SKIN_TONES.map((tone) => (
            <Pressable
              key={tone}
              testID={`skin-${tone}`}
              accessibilityRole="radio"
              accessibilityLabel={t(`character.appearance.${tone}`)}
              accessibilityState={{ checked: tone === skinTone }}
              onPress={() => onChange({ gender, skinTone: tone })}
              style={[styles.swatchRing, tone === skinTone && styles.swatchRingSelected]}
            >
              <View style={[styles.swatch, { backgroundColor: SKIN_COLORS[tone] }]} />
            </Pressable>
          ))}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 12 },
  field: { gap: 6 },
  label: { fontSize: 15, fontWeight: "600", color: "#11181c" },
  row: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  chip: {
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: "#e0e1e6",
    backgroundColor: "#ffffff",
  },
  chipSelected: { borderColor: "#11181c", backgroundColor: "#eef1f4" },
  chipText: { fontSize: 15, color: "#3c3f45" },
  chipTextSelected: { color: "#11181c", fontWeight: "700" },
  swatchRing: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 3,
    borderColor: "transparent",
    alignItems: "center",
    justifyContent: "center",
  },
  swatchRingSelected: { borderColor: "#11181c" },
  swatch: { width: 32, height: 32, borderRadius: 16, borderWidth: 1, borderColor: "#c7cad1" },
});
