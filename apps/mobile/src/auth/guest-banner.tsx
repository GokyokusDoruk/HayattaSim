import { useTranslation } from "react-i18next";
import { StyleSheet, Text, View } from "react-native";

import { useAuth } from "@/auth/auth-context";
import { Button } from "@/ui/form";

/**
 * Misafirlere her zaman görünen uyarı: karakter çıkışta silinir; kayıt olmaya çağırır. Kayıt
 * ekranına geçmek için misafir oturumu kapatılır (karakter silinir), bu yüzden metin açıktır.
 */
export function GuestBanner() {
  const { t } = useTranslation();
  const { logout } = useAuth();
  return (
    <View style={styles.box} accessibilityRole="alert" testID="guest-banner">
      <Text style={styles.text}>⚠️ {t("auth.guest.banner")}</Text>
      <Button
        testID="guest-to-register"
        title={t("auth.guest.toRegister")}
        variant="secondary"
        onPress={() => void logout()}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    gap: 8,
    padding: 12,
    borderRadius: 10,
    backgroundColor: "#fff4e0",
    borderWidth: 1,
    borderColor: "#f5a623",
  },
  text: { fontSize: 14, fontWeight: "600", color: "#5c3a00" },
});
