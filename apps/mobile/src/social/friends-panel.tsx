import type { AvatarId } from "@hayattasim/shared";
import { useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { useTranslation } from "react-i18next";
import { StyleSheet, Text, View } from "react-native";

import { authClient } from "@/auth/auth-context";
import { AVATAR_EMOJI } from "@/character/avatars";
import { Screen } from "@/layout/screen";
import { Button, FormError, TextField } from "@/ui/form";

import {
  acceptFriendRequest,
  blockPlayer,
  fetchBlocks,
  fetchFriends,
  type FriendsOverview,
  type Player,
  removeFriendship,
  sendFriendRequest,
  type SocialErrorKey,
  socialErrorKey,
  unblockPlayer,
} from "./friends-client";

/**
 * Arkadaşlar (game-rules §10): adla istek gönderme, gelen istekler, arkadaşlar ve uyum yüzdesi,
 * gönderilen istekler, engellenenler. Çıkarma ve engelleme ikinci dokunuşla onaylanır.
 */
export function FriendsPanel() {
  const { t } = useTranslation();
  const [friends, setFriends] = useState<FriendsOverview | null>(null);
  const [blocked, setBlocked] = useState<Player[]>([]);
  const [name, setName] = useState("");
  const [error, setError] = useState<SocialErrorKey | null>(null);
  const [busy, setBusy] = useState(false);
  /** İkinci dokunuşu bekleyen işlem, ör. "block:<oyuncu>" ya da "remove:<arkadaşlık>". */
  const [confirming, setConfirming] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const [f, b] = await Promise.all([fetchFriends(authClient), fetchBlocks(authClient)]);
      setFriends(f);
      setBlocked(b.blocked);
      setError(null);
    } catch (err) {
      setError(socialErrorKey(err));
    }
  }, []);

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
      setError(socialErrorKey(err));
      void load();
    } finally {
      setBusy(false);
    }
  };
  const updateFriends = (call: Promise<FriendsOverview>) => run(async () => setFriends(await call));
  /** Engelleme arkadaş listesini de değiştirir: ikisi birlikte yenilenir. */
  const updateBlocks = (call: Promise<{ blocked: Player[] }>) =>
    run(async () => {
      setBlocked((await call).blocked);
      setFriends(await fetchFriends(authClient));
    });
  const confirmThen = (key: string, action: () => void) => () =>
    confirming === key ? action() : setConfirming(key);

  const send = () =>
    run(async () => {
      setFriends(await sendFriendRequest(authClient, name));
      setName("");
    });

  if (!friends) {
    return <Screen>{error ? <FormError>{t(`friends.errors.${error}`)}</FormError> : null}</Screen>;
  }
  const full = friends.friends.length >= friends.slots;

  return (
    <Screen>
      <View style={styles.card}>
        <Text style={styles.cardTitle}>{t("friends.add")}</Text>
        <TextField
          testID="friend-name"
          label={t("friends.nameLabel")}
          hint={t("friends.nameHint")}
          value={name}
          onChangeText={setName}
          autoCapitalize="words"
          onSubmitEditing={() => void send()}
        />
        <View style={styles.action}>
          <Button
            testID="friend-send"
            title={t("friends.send")}
            busy={busy}
            onPress={() => void send()}
          />
        </View>
        {error ? <FormError>{t(`friends.errors.${error}`)}</FormError> : null}
      </View>

      {friends.incoming.length > 0 ? (
        <View testID="friend-incoming" style={styles.card}>
          <Text style={styles.cardTitle}>{t("friends.incoming")}</Text>
          {friends.incoming.map((r) => (
            <Row key={r.id} player={r.player}>
              <Button
                testID={`friend-accept-${r.player.name}`}
                title={t("friends.accept")}
                busy={busy}
                onPress={() => void updateFriends(acceptFriendRequest(authClient, r.id))}
              />
              <Button
                testID={`friend-reject-${r.player.name}`}
                title={t("friends.reject")}
                variant="secondary"
                busy={busy}
                onPress={() => void updateFriends(removeFriendship(authClient, r.id))}
              />
              <Button
                testID={`friend-block-${r.player.name}`}
                title={
                  confirming === `block:${r.player.playerId}`
                    ? t("friends.sure")
                    : t("friends.block")
                }
                variant="secondary"
                busy={busy}
                onPress={confirmThen(
                  `block:${r.player.playerId}`,
                  () => void updateBlocks(blockPlayer(authClient, r.player.playerId)),
                )}
              />
            </Row>
          ))}
        </View>
      ) : null}

      <View testID="friend-list" style={styles.card}>
        <Text style={styles.cardTitle}>
          {t("friends.list", { count: friends.friends.length, slots: friends.slots })}
        </Text>
        {friends.friends.length === 0 ? (
          <Text style={styles.muted}>{t("friends.empty")}</Text>
        ) : null}
        {friends.friends.map((f) => (
          <Row key={f.friendshipId} player={f} harmonyPct={f.harmonyPct}>
            <Button
              testID={`friend-remove-${f.name}`}
              title={
                confirming === `remove:${f.friendshipId}` ? t("friends.sure") : t("friends.remove")
              }
              variant="secondary"
              busy={busy}
              onPress={confirmThen(
                `remove:${f.friendshipId}`,
                () => void updateFriends(removeFriendship(authClient, f.friendshipId)),
              )}
            />
            <Button
              testID={`friend-block-${f.name}`}
              title={confirming === `block:${f.playerId}` ? t("friends.sure") : t("friends.block")}
              variant="secondary"
              busy={busy}
              onPress={confirmThen(
                `block:${f.playerId}`,
                () => void updateBlocks(blockPlayer(authClient, f.playerId)),
              )}
            />
          </Row>
        ))}
        {full ? <Text style={styles.muted}>{t("friends.full")}</Text> : null}
      </View>

      {friends.outgoing.length > 0 ? (
        <View testID="friend-outgoing" style={styles.card}>
          <Text style={styles.cardTitle}>{t("friends.outgoing")}</Text>
          {friends.outgoing.map((r) => (
            <Row key={r.id} player={r.player}>
              <Button
                testID={`friend-cancel-${r.player.name}`}
                title={t("friends.cancel")}
                variant="secondary"
                busy={busy}
                onPress={() => void updateFriends(removeFriendship(authClient, r.id))}
              />
            </Row>
          ))}
        </View>
      ) : null}

      {blocked.length > 0 ? (
        <View testID="friend-blocked" style={styles.card}>
          <Text style={styles.cardTitle}>{t("friends.blocked")}</Text>
          {blocked.map((p) => (
            <Row key={p.playerId} player={p}>
              <Button
                testID={`friend-unblock-${p.name}`}
                title={t("friends.unblock")}
                variant="secondary"
                busy={busy}
                onPress={() => void updateBlocks(unblockPlayer(authClient, p.playerId))}
              />
            </Row>
          ))}
        </View>
      ) : null}
    </Screen>
  );
}

function Row({
  player,
  harmonyPct,
  children,
}: {
  player: Player;
  harmonyPct?: number | null;
  children: React.ReactNode;
}) {
  const { t } = useTranslation();
  return (
    <View style={styles.row}>
      <View style={styles.who}>
        <Text style={styles.avatar}>{AVATAR_EMOJI[player.avatarId as AvatarId] ?? "🙂"}</Text>
        <View style={styles.names}>
          <Text style={styles.name}>{player.name}</Text>
          {harmonyPct !== undefined ? (
            <Text testID={`friend-harmony-${player.name}`} style={styles.muted}>
              {harmonyPct === null
                ? t("friends.notThisSeason")
                : t("friends.harmony", { pct: harmonyPct })}
            </Text>
          ) : !player.activeThisSeason ? (
            <Text style={styles.muted}>{t("friends.notThisSeason")}</Text>
          ) : null}
        </View>
      </View>
      <View style={styles.buttons}>{children}</View>
    </View>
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
  row: { gap: 8, paddingVertical: 4 },
  who: { flexDirection: "row", alignItems: "center", gap: 10 },
  avatar: { fontSize: 28 },
  names: { flexShrink: 1 },
  name: { fontSize: 16, fontWeight: "600", color: "#11181c" },
  muted: { fontSize: 14, color: "#60646c" },
  buttons: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
});
