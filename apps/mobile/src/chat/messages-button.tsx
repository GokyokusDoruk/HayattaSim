import { useRouter } from "expo-router";
import { useTranslation } from "react-i18next";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { useAuth } from "@/auth/auth-context";

import { useUnreadTotal } from "./use-unread";

/** Sağ üstteki mesaj simgesi: okunmamış sayısı rozet olarak görünür, basınca sohbet bölümü açılır (Doruk, T56). */
export function MessagesButton() {
  const { t } = useTranslation();
  const router = useRouter();
  const unread = useUnreadTotal();
  const { state } = useAuth();
  if (state.status === "signedIn" && state.account.isGuest) return null;
  return (
    <Pressable
      testID="open-messages"
      accessibilityRole="button"
      accessibilityLabel={t("tabs.messages")}
      onPress={() => router.push("/messages")}
      style={styles.button}
    >
      <Text style={styles.icon}>💬</Text>
      {unread > 0 ? (
        <View testID="messages-unread" style={styles.badge}>
          <Text style={styles.badgeText}>{unread > 99 ? "99+" : unread}</Text>
        </View>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: { paddingHorizontal: 8, paddingVertical: 4 },
  icon: { fontSize: 22 },
  badge: {
    position: "absolute",
    top: -2,
    right: 0,
    minWidth: 18,
    height: 18,
    paddingHorizontal: 4,
    borderRadius: 9,
    backgroundColor: "#e5484d",
    alignItems: "center",
    justifyContent: "center",
  },
  badgeText: { color: "#ffffff", fontSize: 11, fontWeight: "700" },
});
