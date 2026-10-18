import { useTranslation } from "react-i18next";
import { StyleSheet, Text, View } from "react-native";

import { useAuth } from "@/auth/auth-context";
import { Screen } from "@/layout/screen";
import { useLayout } from "@/layout/use-layout";
import { Button } from "@/ui/form";

// Geçici ana ekran: giriş yapan oyuncuyu karşılar; asıl içerik sonraki fazlarda gelecek.
const PLACEHOLDER_CARDS = ["character", "tasks", "social"] as const;

export default function HomeScreen() {
  const { t } = useTranslation();
  const { state, logout } = useAuth();
  const { width, breakpoint, columns, gutter } = useLayout();
  const cardWidth = `${100 / columns}%` as const;
  const firstName = state.status === "signedIn" ? state.account.firstName : "";

  return (
    <Screen>
      <Text testID="greeting" style={styles.title}>
        {t("home.greeting", { name: firstName })}
      </Text>
      <Text style={styles.subtitle}>{t("home.subtitle")}</Text>
      <Text testID="layout-info" style={styles.meta}>
        {t("home.layoutInfo", {
          width: Math.round(width),
          breakpoint: t(`layout.breakpoint.${breakpoint}`),
          columns,
        })}
      </Text>
      <View style={[styles.grid, { marginHorizontal: -gutter / 2 }]}>
        {PLACEHOLDER_CARDS.map((card) => (
          <View key={card} style={{ width: cardWidth, padding: gutter / 2 }}>
            <View style={styles.card}>
              <Text style={styles.cardTitle}>{t(`home.cards.${card}.title`)}</Text>
              <Text style={styles.cardBody}>{t(`home.cards.${card}.body`)}</Text>
            </View>
          </View>
        ))}
      </View>
      <View style={styles.logout}>
        <Button
          testID="logout"
          title={t("auth.logout")}
          variant="secondary"
          onPress={() => void logout()}
        />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: 32, fontWeight: "700", color: "#11181c" },
  subtitle: { fontSize: 18, color: "#11181c" },
  meta: { fontSize: 14, color: "#60646c" },
  grid: { flexDirection: "row", flexWrap: "wrap" },
  card: {
    flex: 1,
    padding: 16,
    borderRadius: 12,
    backgroundColor: "#ffffff",
    borderWidth: 1,
    borderColor: "#e0e1e6",
    gap: 6,
  },
  cardTitle: { fontSize: 18, fontWeight: "600", color: "#11181c" },
  cardBody: { fontSize: 15, color: "#60646c" },
  logout: { alignSelf: "flex-start" },
});
