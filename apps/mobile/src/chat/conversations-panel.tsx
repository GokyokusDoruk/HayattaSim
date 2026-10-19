import type { AvatarId } from "@hayattasim/shared";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { authClient } from "@/auth/auth-context";
import { AVATAR_EMOJI } from "@/character/avatars";
import { Screen } from "@/layout/screen";
import { useChatMessage } from "@/realtime/realtime-context";
import { Button, FormError } from "@/ui/form";

import {
  type ChatErrorKey,
  chatErrorKey,
  type Conversation,
  conversationTitle,
  fetchConversations,
} from "./chat-client";

/**
 * Sohbetler (bire bir ve grup): son mesajı en yeni olan önce, okunmamış sayısıyla. Yeni mesaj
 * gelince yenilenir. Üstte "Grup kur" düğmesi.
 */
export function ConversationsPanel() {
  const { t } = useTranslation();
  const router = useRouter();
  const [conversations, setConversations] = useState<Conversation[] | null>(null);
  const [error, setError] = useState<ChatErrorKey | null>(null);

  const load = useCallback(async () => {
    try {
      setConversations((await fetchConversations(authClient)).conversations);
      setError(null);
    } catch (err) {
      setError(chatErrorKey(err));
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );
  useChatMessage(() => void load());

  return (
    <Screen>
      <View style={styles.action}>
        <Button
          testID="new-group"
          title={t("chat.newGroup")}
          variant="secondary"
          onPress={() => router.push("/new-group")}
        />
      </View>
      {error ? <FormError>{t(`chat.errors.${error}`)}</FormError> : null}
      {conversations?.length === 0 ? (
        <Text style={styles.muted}>{t("chat.noConversations")}</Text>
      ) : null}
      {conversations?.map((c) => (
        <Pressable
          key={c.id}
          testID={`conversation-${conversationTitle(c) || c.id}`}
          accessibilityRole="button"
          onPress={() => router.push(`/chat/${c.id}`)}
          style={styles.row}
        >
          <Text style={styles.avatar}>
            {c.kind === "GROUP" ? "👥" : (AVATAR_EMOJI[c.other?.avatarId as AvatarId] ?? "💬")}
          </Text>
          <View style={styles.texts}>
            <Text style={styles.name}>{conversationTitle(c)}</Text>
            <Text style={styles.muted} numberOfLines={1}>
              {c.lastMessage
                ? `${
                    c.lastMessage.mine
                      ? t("chat.you")
                      : c.kind === "GROUP"
                        ? `${c.lastMessage.senderName}: `
                        : ""
                  }${c.lastMessage.body ?? t("chat.hidden")}`
                : t("chat.empty")}
            </Text>
          </View>
          {c.unread > 0 ? (
            <View testID={`unread-${conversationTitle(c) || c.id}`} style={styles.badge}>
              <Text style={styles.badgeText}>{c.unread}</Text>
            </View>
          ) : null}
        </Pressable>
      ))}
    </Screen>
  );
}

const styles = StyleSheet.create({
  action: { alignSelf: "flex-start" },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 14,
    borderRadius: 12,
    backgroundColor: "#ffffff",
    borderWidth: 1,
    borderColor: "#e0e1e6",
  },
  avatar: { fontSize: 28 },
  texts: { flex: 1, gap: 2 },
  name: { fontSize: 16, fontWeight: "600", color: "#11181c" },
  muted: { fontSize: 14, color: "#60646c" },
  badge: {
    minWidth: 24,
    height: 24,
    paddingHorizontal: 6,
    borderRadius: 12,
    backgroundColor: "#3e63dd",
    alignItems: "center",
    justifyContent: "center",
  },
  badgeText: { color: "#ffffff", fontSize: 13, fontWeight: "700" },
});
