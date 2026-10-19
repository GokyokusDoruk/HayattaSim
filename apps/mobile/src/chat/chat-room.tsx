import { MESSAGE_MAX_LENGTH } from "@hayattasim/shared";
import { Stack } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  Pressable,
  ScrollView,
  type ScrollViewInstance,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { authClient } from "@/auth/auth-context";
import { useLayout } from "@/layout/use-layout";
import { useActiveConversation, useChatMessage } from "@/realtime/realtime-context";
import { Button, FormError } from "@/ui/form";

import {
  type ChatErrorKey,
  chatErrorKey,
  type ChatMessage,
  type Conversation,
  fetchConversation,
  fetchMessages,
  markRead,
  reportMessage,
  sendMessage,
} from "./chat-client";
import { appendMessage } from "./chat-model";

/**
 * Bire bir sohbet: mesajlar eskiden yeniye, altta yazma kutusu. Yeni mesaj anında gelir ve sohbet
 * okundu sayılır. Karşı tarafın mesajı "Şikâyet et" ile (ikinci dokunuşla onaylanır) şikâyet edilir.
 */
export function ChatRoom({ conversationId }: { conversationId: string }) {
  const { t } = useTranslation();
  const { gutter, maxContentWidth } = useLayout();
  const scroll = useRef<ScrollViewInstance>(null);
  const [conversation, setConversation] = useState<Conversation | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [hasMore, setHasMore] = useState(false);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<ChatErrorKey | null>(null);
  const [confirming, setConfirming] = useState<string | null>(null);

  useActiveConversation(conversationId);

  const load = useCallback(async () => {
    try {
      const [c, page] = await Promise.all([
        fetchConversation(authClient, conversationId),
        fetchMessages(authClient, conversationId),
      ]);
      setConversation(c);
      setMessages(page.messages);
      setHasMore(page.hasMore);
      void markRead(authClient, conversationId);
    } catch (err) {
      setError(chatErrorKey(err));
    }
  }, [conversationId]);

  useEffect(() => {
    void load();
  }, [load]);

  useChatMessage((event) => {
    if (event.conversationId !== conversationId) return;
    const { message } = event;
    const mine = message.senderId !== conversation?.other?.playerId;
    setMessages((list) =>
      appendMessage(list, { ...message, hidden: false, mine, reportedByMe: false }),
    );
    if (!mine) void markRead(authClient, conversationId);
  });

  const older = async () => {
    try {
      const page = await fetchMessages(authClient, conversationId, messages[0]?.id);
      setMessages((list) => [...page.messages, ...list]);
      setHasMore(page.hasMore);
    } catch (err) {
      setError(chatErrorKey(err));
    }
  };

  const send = async () => {
    const body = draft.trim();
    if (!body) return;
    setBusy(true);
    setError(null);
    try {
      const message = await sendMessage(authClient, conversationId, body);
      setMessages((list) => appendMessage(list, message));
      setDraft("");
    } catch (err) {
      setError(chatErrorKey(err));
    } finally {
      setBusy(false);
    }
  };

  const report = async (id: string) => {
    if (confirming !== id) {
      setConfirming(id);
      return;
    }
    setConfirming(null);
    try {
      const updated = await reportMessage(authClient, id);
      setMessages((list) => list.map((m) => (m.id === id ? updated : m)));
    } catch (err) {
      setError(chatErrorKey(err));
    }
  };

  const canSend = conversation?.canSend ?? false;
  return (
    <SafeAreaView style={styles.safeArea} edges={["bottom", "left", "right"]}>
      <Stack.Screen options={{ title: conversation?.other?.name ?? t("chat.title") }} />
      <ScrollView
        ref={scroll}
        contentContainerStyle={[styles.scroll, { padding: gutter }]}
        onContentSizeChange={() => scroll.current?.scrollToEnd({ animated: false })}
      >
        <View testID="chat-messages" style={[styles.content, { maxWidth: maxContentWidth }]}>
          {hasMore ? (
            <View style={styles.center}>
              <Button
                testID="chat-older"
                title={t("chat.older")}
                variant="secondary"
                onPress={() => void older()}
              />
            </View>
          ) : null}
          {conversation && messages.length === 0 ? (
            <Text style={[styles.muted, styles.centerText]}>{t("chat.start")}</Text>
          ) : null}
          {messages.map((m) => (
            <View key={m.id} style={[styles.bubbleRow, m.mine && styles.mineRow]}>
              <View
                testID={`message-${m.id}`}
                style={[styles.bubble, m.mine ? styles.mine : styles.theirs]}
              >
                <Text
                  style={[styles.body, m.mine && styles.mineText, m.hidden && styles.hiddenText]}
                >
                  {m.hidden ? t(m.reportedByMe ? "chat.reportedHidden" : "chat.hidden") : m.body}
                </Text>
                <Text style={[styles.time, m.mine && styles.mineTime]}>
                  {new Date(m.createdAt).toLocaleTimeString([], {
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </Text>
              </View>
              {!m.mine && !m.hidden ? (
                <Pressable
                  testID={`report-${m.id}`}
                  accessibilityRole="button"
                  onPress={() => void report(m.id)}
                >
                  <Text style={styles.report}>
                    {confirming === m.id ? t("chat.reportSure") : t("chat.report")}
                  </Text>
                </Pressable>
              ) : null}
            </View>
          ))}
        </View>
      </ScrollView>
      <View style={[styles.footer, { paddingHorizontal: gutter }]}>
        <View style={[styles.content, { maxWidth: maxContentWidth }]}>
          {error ? <FormError>{t(`chat.errors.${error}`)}</FormError> : null}
          {conversation && !canSend ? (
            <Text testID="chat-cannot-send" style={styles.muted}>
              {t("chat.cannotSend")}
            </Text>
          ) : (
            <View style={styles.compose}>
              <TextInput
                testID="chat-input"
                accessibilityLabel={t("chat.placeholder")}
                placeholder={t("chat.placeholder")}
                placeholderTextColor="#8b8d98"
                value={draft}
                onChangeText={setDraft}
                maxLength={MESSAGE_MAX_LENGTH}
                onSubmitEditing={() => void send()}
                style={styles.input}
              />
              <Button
                testID="chat-send"
                title={t("chat.send")}
                busy={busy}
                onPress={() => void send()}
              />
            </View>
          )}
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: "#f6f7f9" },
  scroll: { flexGrow: 1, alignItems: "center", justifyContent: "flex-end" },
  content: { width: "100%", gap: 8, alignSelf: "center" },
  center: { alignItems: "center" },
  centerText: { textAlign: "center" },
  bubbleRow: { alignItems: "flex-start", gap: 2 },
  mineRow: { alignItems: "flex-end" },
  bubble: { maxWidth: "80%", paddingVertical: 8, paddingHorizontal: 12, borderRadius: 14, gap: 2 },
  mine: { backgroundColor: "#3e63dd" },
  theirs: { backgroundColor: "#ffffff", borderWidth: 1, borderColor: "#e0e1e6" },
  body: { fontSize: 16, color: "#11181c" },
  mineText: { color: "#ffffff" },
  mineTime: { color: "#d5dffb" },
  hiddenText: { fontStyle: "italic", color: "#60646c" },
  time: { fontSize: 11, color: "#8b8d98", alignSelf: "flex-end" },
  report: { fontSize: 12, color: "#8b8d98", paddingHorizontal: 4 },
  muted: { fontSize: 14, color: "#60646c" },
  footer: {
    paddingVertical: 10,
    borderTopWidth: 1,
    borderColor: "#e0e1e6",
    backgroundColor: "#ffffff",
  },
  compose: { flexDirection: "row", alignItems: "center", gap: 8 },
  input: {
    flex: 1,
    minHeight: 44,
    paddingHorizontal: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#d0d2d8",
    fontSize: 16,
    color: "#11181c",
    backgroundColor: "#ffffff",
  },
});
