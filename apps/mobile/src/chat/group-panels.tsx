import { type AvatarId, GROUP_CHAT_MIN_INVITES } from "@hayattasim/shared";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { authClient } from "@/auth/auth-context";
import { AVATAR_EMOJI } from "@/character/avatars";
import { Screen } from "@/layout/screen";
import { fetchFriends, type FriendPlayer, type Player } from "@/social/friends-client";
import { Button, FormError, TextField } from "@/ui/form";

import {
  addGroupMembers,
  type ChatErrorKey,
  chatErrorKey,
  type Conversation,
  createGroup,
  fetchConversation,
  leaveGroup,
  removeGroupMember,
  renameGroup,
} from "./chat-client";

/**
 * Grup kurma: ad ve en az 2 arkadaş seçilir; seçilenler birbirinin de arkadaşı olmalı. Kurulunca
 * grup sohbeti açılır (Doruk, T23).
 */
export function NewGroupPanel() {
  const { t } = useTranslation();
  const router = useRouter();
  const [friends, setFriends] = useState<FriendPlayer[] | null>(null);
  const [name, setName] = useState("");
  const [picked, setPicked] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<ChatErrorKey | null>(null);

  useFocusEffect(
    useCallback(() => {
      fetchFriends(authClient)
        .then((f) => setFriends(f.friends))
        .catch((err: unknown) => setError(chatErrorKey(err)));
    }, []),
  );

  const toggle = (id: string) =>
    setPicked((list) => (list.includes(id) ? list.filter((p) => p !== id) : [...list, id]));

  const create = async () => {
    setBusy(true);
    setError(null);
    try {
      const group = await createGroup(authClient, name.trim(), picked);
      router.replace(`/chat/${group.id}`);
    } catch (err) {
      setError(chatErrorKey(err));
    } finally {
      setBusy(false);
    }
  };

  if (!friends) {
    return <Screen>{error ? <FormError>{t(`chat.errors.${error}`)}</FormError> : null}</Screen>;
  }
  if (friends.length < GROUP_CHAT_MIN_INVITES) {
    return (
      <Screen>
        <Text style={styles.muted}>{t("chat.groupNoFriends")}</Text>
      </Screen>
    );
  }
  return (
    <Screen>
      <View style={styles.card}>
        <TextField
          testID="group-name"
          label={t("chat.groupName")}
          hint={t("chat.groupNameHint")}
          value={name}
          onChangeText={setName}
          autoCapitalize="words"
        />
        <Text style={styles.muted}>{t("chat.groupPick")}</Text>
        {friends.map((f) => (
          <PlayerRow
            key={f.playerId}
            player={f}
            testID={`group-pick-${f.name}`}
            selected={picked.includes(f.playerId)}
            onPress={() => toggle(f.playerId)}
          />
        ))}
        {error ? <FormError>{t(`chat.errors.${error}`)}</FormError> : null}
        <View style={styles.action}>
          <Button
            testID="group-create"
            title={t("chat.groupCreate")}
            busy={busy}
            onPress={() => void create()}
          />
        </View>
      </View>
    </Screen>
  );
}

/**
 * Grup bilgisi: üyeler; yöneticiyse arkadaş ekleme, üye çıkarma ve ad değiştirme; gruptan ayrılma.
 * Yönetici ayrılırsa grup dağılır. Çıkarma ve ayrılma ikinci dokunuşla onaylanır.
 */
export function GroupInfoPanel({ conversationId }: { conversationId: string }) {
  const { t } = useTranslation();
  const router = useRouter();
  const [group, setGroup] = useState<Conversation | null>(null);
  const [friends, setFriends] = useState<FriendPlayer[]>([]);
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<ChatErrorKey | null>(null);
  const [confirming, setConfirming] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const [g, f] = await Promise.all([
        fetchConversation(authClient, conversationId),
        fetchFriends(authClient),
      ]);
      setGroup(g);
      setName(g.name ?? "");
      setFriends(f.friends);
    } catch (err) {
      setError(chatErrorKey(err));
    }
  }, [conversationId]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const run = async (action: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    setConfirming(null);
    try {
      await action();
    } catch (err) {
      setError(chatErrorKey(err));
    } finally {
      setBusy(false);
    }
  };
  const confirmThen = (key: string, action: () => void) => () =>
    confirming === key ? action() : setConfirming(key);
  const remove = (playerId: string) =>
    run(async () => {
      await removeGroupMember(authClient, conversationId, playerId);
      setGroup(await fetchConversation(authClient, conversationId));
    });
  const leave = () =>
    run(async () => {
      await leaveGroup(authClient, conversationId);
      router.replace("/messages");
    });

  if (!group) {
    return <Screen>{error ? <FormError>{t(`chat.errors.${error}`)}</FormError> : null}</Screen>;
  }
  const memberIds = new Set(group.members.map((m) => m.playerId));
  const addable = friends.filter((f) => !memberIds.has(f.playerId));
  const errorText = error ? <FormError>{t(`chat.errors.${error}`)}</FormError> : null;

  return (
    <Screen>
      <View style={styles.card}>
        <Text testID="group-title" style={styles.cardTitle}>
          {group.name}
        </Text>
        {group.closed ? (
          <Text testID="group-closed" style={styles.muted}>
            {t("chat.groupClosed")}
          </Text>
        ) : null}
        {group.isOwner && !group.closed ? (
          <>
            <TextField
              testID="group-rename-input"
              label={t("chat.groupName")}
              hint={t("chat.groupNameHint")}
              value={name}
              onChangeText={setName}
            />
            <View style={styles.action}>
              <Button
                testID="group-rename"
                title={t("chat.groupRename")}
                variant="secondary"
                busy={busy}
                onPress={() =>
                  void run(async () =>
                    setGroup(await renameGroup(authClient, conversationId, name.trim())),
                  )
                }
              />
            </View>
          </>
        ) : null}
        {errorText}
      </View>

      <View testID="group-members" style={styles.card}>
        <Text style={styles.cardTitle}>
          {t("chat.groupMembers")} ({group.members.length + 1})
        </Text>
        <Text style={styles.name}>
          {t("chat.groupYou")}
          {group.isOwner ? ` · ${t("chat.groupOwner")}` : ""}
        </Text>
        {group.members.map((m) => (
          <PlayerRow
            key={m.playerId}
            player={m}
            badge={m.playerId === group.ownerId ? t("chat.groupOwner") : undefined}
          >
            {group.isOwner && !group.closed ? (
              <Button
                testID={`group-remove-${m.name}`}
                title={
                  confirming === `remove:${m.playerId}` ? t("chat.sure") : t("chat.groupRemove")
                }
                variant="secondary"
                busy={busy}
                onPress={confirmThen(`remove:${m.playerId}`, () => void remove(m.playerId))}
              />
            ) : null}
          </PlayerRow>
        ))}
      </View>

      {group.isOwner && !group.closed ? (
        <View testID="group-add" style={styles.card}>
          <Text style={styles.cardTitle}>{t("chat.groupAddTitle")}</Text>
          {addable.length === 0 ? (
            <Text style={styles.muted}>{t("chat.groupNoneToAdd")}</Text>
          ) : null}
          {addable.map((f) => (
            <PlayerRow key={f.playerId} player={f}>
              <Button
                testID={`group-add-${f.name}`}
                title={t("chat.groupAdd")}
                busy={busy}
                onPress={() =>
                  void run(async () =>
                    setGroup(await addGroupMembers(authClient, conversationId, [f.playerId])),
                  )
                }
              />
            </PlayerRow>
          ))}
        </View>
      ) : null}

      <View style={styles.action}>
        <Button
          testID="group-leave"
          title={
            confirming === "leave"
              ? t(group.isOwner && !group.closed ? "chat.groupLeaveOwnerSure" : "chat.sure")
              : t("chat.groupLeave")
          }
          variant="secondary"
          busy={busy}
          onPress={confirmThen("leave", () => void leave())}
        />
      </View>
    </Screen>
  );
}

function PlayerRow({
  player,
  testID,
  selected,
  badge,
  onPress,
  children,
}: {
  player: Player;
  testID?: string;
  selected?: boolean;
  badge?: string;
  onPress?: () => void;
  children?: React.ReactNode;
}) {
  const content = (
    <>
      <Text style={styles.avatar}>{AVATAR_EMOJI[player.avatarId as AvatarId] ?? "🙂"}</Text>
      <Text style={[styles.name, styles.grow]}>
        {player.name}
        {badge ? <Text style={styles.muted}> · {badge}</Text> : null}
      </Text>
      {selected !== undefined ? <Text style={styles.check}>{selected ? "✅" : "⬜"}</Text> : null}
      {children}
    </>
  );
  return onPress ? (
    <Pressable
      testID={testID}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: selected }}
      onPress={onPress}
      style={[styles.row, selected && styles.selected]}
    >
      {content}
    </Pressable>
  ) : (
    <View style={styles.row}>{content}</View>
  );
}

const styles = StyleSheet.create({
  card: {
    padding: 16,
    borderRadius: 12,
    backgroundColor: "#ffffff",
    borderWidth: 1,
    borderColor: "#e0e1e6",
    gap: 10,
  },
  cardTitle: { fontSize: 18, fontWeight: "600", color: "#11181c" },
  action: { alignSelf: "flex-start" },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 6,
    paddingHorizontal: 8,
    borderRadius: 10,
  },
  selected: { backgroundColor: "#eaf2fe" },
  grow: { flex: 1 },
  avatar: { fontSize: 26 },
  check: { fontSize: 20 },
  name: { fontSize: 16, fontWeight: "600", color: "#11181c" },
  muted: { fontSize: 14, fontWeight: "400", color: "#60646c" },
});
