import type { ErrorBoundaryProps } from "expo-router";
import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { StyleSheet, Text, View } from "react-native";

import { Screen } from "@/layout/screen";

import { Button } from "./form";

/**
 * Beklenmedik bir hatada (ekran çöktüğünde) boş ya da kırmızı ekran yerine gösterilir
 * (görev 8.1). "Tekrar dene" ekranı yeniden çizer.
 */
export function ErrorScreen({ error, retry }: ErrorBoundaryProps) {
  const { t } = useTranslation();

  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <Screen>
      <View testID="error-screen" style={styles.box}>
        <Text style={styles.title} accessibilityRole="header">
          {t("errorScreen.title")}
        </Text>
        <Text style={styles.message}>{t("errorScreen.message")}</Text>
        <Button testID="error-retry" title={t("common.retry")} onPress={() => void retry()} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  box: { width: "100%", maxWidth: 420, alignSelf: "center", gap: 16 },
  title: { fontSize: 24, fontWeight: "700", color: "#11181c" },
  message: { fontSize: 16, color: "#60646c" },
});
