import { useTranslation } from "react-i18next";
import { StyleSheet, Text, View } from "react-native";

import { Screen } from "@/layout/screen";

/** Gerçek parayla coin satın alma (yakında): şimdilik yalnızca bilgi ekranı (Doruk, T41). */
export default function CoinShopScreen() {
  const { t } = useTranslation();
  return (
    <Screen>
      <View testID="coin-shop" style={styles.card}>
        <Text style={styles.title} accessibilityRole="header">
          {t("coins.shop.title")}
        </Text>
        <Text style={styles.text}>{t("coins.shop.soon")}</Text>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: 8,
    padding: 20,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#e0e1e6",
    backgroundColor: "#ffffff",
  },
  title: { fontSize: 22, fontWeight: "700", color: "#11181c" },
  text: { fontSize: 16, color: "#60646c" },
});
