import { LANGUAGE_NAMES, SUPPORTED_LANGUAGES, isLanguage } from "@hayattasim/i18n";
import { useTranslation } from "react-i18next";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { useAuth } from "@/auth/auth-context";
import { useLayout } from "@/layout/use-layout";
import { SiteLink } from "@/ui/site-link";

/** Başlıktaki TR / EN düğmeleri; seçili dil vurgulanır. Giriş yapılmışsa seçim hesaba da yazılır. */
export function LanguageSwitcher() {
  const { t, i18n } = useTranslation();
  const { changeLanguage } = useAuth();
  const phone = useLayout().breakpoint === "phone";
  const current = isLanguage(i18n.resolvedLanguage) ? i18n.resolvedLanguage : undefined;

  return (
    <View style={styles.outer}>
      <SiteLink />
      <View
        style={[styles.row, phone && styles.rowPhone]}
        accessibilityRole="radiogroup"
        accessibilityLabel={t("language.label")}
      >
        {SUPPORTED_LANGUAGES.map((language) => {
          const selected = language === current;
          return (
            <Pressable
              key={language}
              testID={`language-${language}`}
              accessibilityRole="radio"
              accessibilityState={{ checked: selected }}
              accessibilityLabel={LANGUAGE_NAMES[language]}
              onPress={() => void changeLanguage(language)}
              style={[styles.option, selected && styles.selected]}
            >
              <Text style={[styles.label, selected && styles.selectedLabel]}>
                {language.toUpperCase()}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  outer: { flexDirection: "row", alignItems: "center" },
  row: { flexDirection: "row", gap: 4, marginHorizontal: 12 },
  rowPhone: { marginHorizontal: 6 },
  option: {
    paddingVertical: 4,
    paddingHorizontal: 10,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#e0e1e6",
  },
  selected: { backgroundColor: "#11181c", borderColor: "#11181c" },
  label: { fontSize: 13, fontWeight: "600", color: "#60646c" },
  selectedLabel: { color: "#ffffff" },
});
