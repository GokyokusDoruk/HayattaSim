import { Link } from "expo-router";
import { useTranslation } from "react-i18next";
import { StyleSheet, Text } from "react-native";

import { Screen } from "@/layout/screen";

export default function NotFoundScreen() {
  const { t } = useTranslation();
  return (
    <Screen>
      <Text style={styles.title} accessibilityRole="header">
        {t("notFound.message")}
      </Text>
      <Link href="/" style={styles.link}>
        {t("notFound.backHome")}
      </Link>
    </Screen>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: 20, fontWeight: "600", color: "#11181c" },
  link: { fontSize: 16, color: "#0a7ea4" },
});
