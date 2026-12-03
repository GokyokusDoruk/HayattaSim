import { useTranslation } from "react-i18next";
import { Linking, Platform, Pressable, StyleSheet, Text } from "react-native";

import { useLayout } from "@/layout/use-layout";

/** Ana site: oyundan çıkıp DorukPlays'e dönmek için her başlıkta görünür. */
export const DORUKPLAYS_URL = "https://dorukplays.com/";

export function SiteLink() {
  const { t } = useTranslation();
  // Dar telefon başlığında yazı sığmaz, ortadaki başlıkla üst üste biner: yalnız ok gösterilir.
  const { breakpoint } = useLayout();
  const compact = breakpoint === "phone";
  const open = () => {
    if (Platform.OS === "web") window.location.assign(DORUKPLAYS_URL);
    else void Linking.openURL(DORUKPLAYS_URL);
  };
  return (
    <Pressable
      testID="back-to-dorukplays"
      accessibilityRole="link"
      accessibilityLabel={t("site.backLabel")}
      onPress={open}
      style={styles.link}
    >
      <Text style={styles.text}>{compact ? "←" : `← ${t("site.back")}`}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  link: {
    paddingVertical: 4,
    paddingHorizontal: 10,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#e0e1e6",
  },
  text: { fontSize: 12, fontWeight: "700", color: "#11181c" },
});
