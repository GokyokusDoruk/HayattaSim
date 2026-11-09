import { useRouter } from "expo-router";
import { useTranslation } from "react-i18next";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { AVATAR_EMOJI } from "@/character/avatars";
import { useCharacter } from "@/character/character-context";
import { usePersonalGate } from "@/events/personal-gate";

/** Sol üstteki küçük profil düğmesi: karakterin simgesi, basınca profil sayfası açılır. */
export function ProfileButton() {
  const { t } = useTranslation();
  const router = useRouter();
  const { state } = useCharacter();
  const avatar = state.status === "ready" ? AVATAR_EMOJI[state.character.avatarId] : "🙂";
  return (
    <Pressable
      testID="open-profile"
      accessibilityRole="button"
      accessibilityLabel={t("nav.profile")}
      onPress={() => router.push("/profile")}
      style={styles.profile}
    >
      <Text style={styles.profileIcon}>{avatar}</Text>
    </Pressable>
  );
}

/**
 * Üst ortadaki gazete düğmesi: Olaylar ve Görevler sayfasını açar. Seçilmemiş günlük seçimli event
 * varsa üstünde kırmızı nokta durur.
 */
export function NewspaperButton() {
  const { t } = useTranslation();
  const router = useRouter();
  const { pending } = usePersonalGate();
  return (
    <Pressable
      testID="open-events"
      accessibilityRole="button"
      accessibilityLabel={t("nav.events")}
      onPress={() => router.push("/events")}
      style={styles.paper}
    >
      <Text style={styles.paperIcon}>📰</Text>
      {pending ? <View testID="events-pending" style={styles.dot} /> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  profile: {
    width: 36,
    height: 36,
    marginLeft: 8,
    borderRadius: 18,
    backgroundColor: "#eef0f4",
    borderWidth: 1,
    borderColor: "#d0d1d8",
    alignItems: "center",
    justifyContent: "center",
  },
  profileIcon: { fontSize: 20 },
  paper: { paddingHorizontal: 14, paddingVertical: 4 },
  paperIcon: { fontSize: 28 },
  dot: {
    position: "absolute",
    top: 0,
    right: 6,
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: "#e5484d",
    borderWidth: 2,
    borderColor: "#ffffff",
  },
});
