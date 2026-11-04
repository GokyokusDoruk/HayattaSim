import { useRouter } from "expo-router";
import { useTranslation } from "react-i18next";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { AVATAR_EMOJI } from "@/character/avatars";
import { useCharacter } from "@/character/character-context";
import { MessagesButton } from "@/chat/messages-button";
import { LanguageSwitcher } from "@/i18n/language-switcher";
import { useQuests } from "@/quests/quests-context";

/**
 * Ana ekranın tek ekran başlığı (Doruk, 2026-11-04): solda küçük profil düğmesi, ortada gazete
 * düğmesi (Olaylar ve Görevler), sağda mesajlar ve dil seçimi. Alt sekmeler yoktur.
 */
export function ProfileButton() {
  const { t } = useTranslation();
  const router = useRouter();
  const { state } = useCharacter();
  const avatar = state.status === "ready" ? AVATAR_EMOJI[state.character.avatarId] : "👤";
  return (
    <Pressable
      testID="open-profile"
      accessibilityRole="button"
      accessibilityLabel={t("tabs.profileButton")}
      onPress={() => router.push("/profile")}
      style={styles.profile}
    >
      <Text style={styles.profileIcon}>{avatar}</Text>
    </Pressable>
  );
}

/** Ortadaki gazete düğmesi: toplanmayı bekleyen görev sayısı rozet olarak görünür. */
export function NewsButton() {
  const { t } = useTranslation();
  const router = useRouter();
  const { overview } = useQuests();
  const ready = overview
    ? [...overview.daily, ...overview.weekly, ...overview.seasonal].filter(
        (q) => q.completed && !q.collected,
      ).length
    : 0;
  return (
    <Pressable
      testID="open-news"
      accessibilityRole="button"
      accessibilityLabel={t("tabs.news")}
      onPress={() => router.push("/news")}
      style={styles.news}
    >
      <Text style={styles.newsIcon}>📰</Text>
      <Text style={styles.newsText}>{t("tabs.news")}</Text>
      {ready > 0 ? (
        <View testID="news-ready" style={styles.badge}>
          <Text style={styles.badgeText}>{ready}</Text>
        </View>
      ) : null}
    </Pressable>
  );
}

/** Sağ üst: mesajlar ve dil seçimi. */
export function HeaderRight() {
  return (
    <View style={styles.right}>
      <MessagesButton />
      <LanguageSwitcher />
    </View>
  );
}

const styles = StyleSheet.create({
  profile: {
    width: 38,
    height: 38,
    marginHorizontal: 8,
    borderRadius: 19,
    borderWidth: 1.5,
    borderColor: "#11181c",
    backgroundColor: "#ffffff",
    alignItems: "center",
    justifyContent: "center",
  },
  profileIcon: { fontSize: 22 },
  news: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 18,
    borderWidth: 1.5,
    borderColor: "#11181c",
    backgroundColor: "#f6f1e7",
  },
  newsIcon: { fontSize: 20 },
  newsText: { fontSize: 14, fontWeight: "700", color: "#11181c" },
  badge: {
    minWidth: 20,
    height: 20,
    paddingHorizontal: 5,
    borderRadius: 10,
    backgroundColor: "#2f9e57",
    alignItems: "center",
    justifyContent: "center",
  },
  badgeText: { color: "#ffffff", fontSize: 12, fontWeight: "700" },
  right: { flexDirection: "row", alignItems: "center" },
});
