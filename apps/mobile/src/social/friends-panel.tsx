import { type AvatarId, nextFriendSlotPrice } from "@hayattasim/shared";
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { authClient } from "@/auth/auth-context";
import { openDirect } from "@/chat/chat-client";
import { AVATAR_EMOJI } from "@/character/avatars";
import { useCoins } from "@/coins/use-coins";
import { usePurchase } from "@/coins/use-purchase";
import { useAuth } from "@/auth/auth-context";
import { Screen } from "@/layout/screen";
import { Chips } from "@/ui/chips";
import { Button, FormError, TextField } from "@/ui/form";

import { useSocial } from "./social-context";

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

type View_ = "friends" | "requests" | "blocked";
const VIEWS: readonly View_[] = ["friends", "requests", "blocked"];

/**
 * Arkadaşlar (sohbet bölümünde; game-rules §10, Doruk T40, T56 ve 2026-11-04). Üç alt sekme: `friends` (adla istek gönderme,
 * arkadaşlar, gönderilen istekler; arkadaşa dokununca arkadaş sayfası açılır),
 * `requests` (gelen istekleri kabul, ret ya da engelleme) ve `blocked` (engellenenler). Engelleme
 * ikinci dokunuşla onaylanır.
 */
export function FriendsPanel() {
  const { t } = useTranslation();
  const router = useRouter();
  const { refresh: refreshSocial } = useSocial();
  const { state: auth } = useAuth();
  const guest = auth.status === "signedIn" && auth.account.isGuest;
  // Bildirimden gelince (`?view=requests`) gelen istekler açılır.
  const { view: requestedView } = useLocalSearchParams<{ view?: string }>();
  const [view, setView] = useState<View_>(
    VIEWS.includes(requestedView as View_) ? (requestedView as View_) : "friends",
  );
  useEffect(() => {
    if (VIEWS.includes(requestedView as View_)) setView(requestedView as View_);
  }, [requestedView]);
  const [coins, setCoins] = useCoins();
  const [friends, setFriends] = useState<FriendsOverview | null>(null);
  const [blocked, setBlocked] = useState<Player[]>([]);
  const [name, setName] = useState("");
  const [error, setError] = useState<SocialErrorKey | null>(null);
  const [busy, setBusy] = useState(false);
  /** İkinci dokunuşu bekleyen işlem, ör. "block:<oyuncu>". */
  const [confirming, setConfirming] = useState<string | null>(null);

  /** Listeyi yeniler; bir işlem hatasından sonra çağrılınca (`keepError`) hata ekranda kalır. */
  const load = useCallback(async (keepError = false) => {
    try {
      const [f, b] = await Promise.all([fetchFriends(authClient), fetchBlocks(authClient)]);
      setFriends(f);
      setBlocked(b.blocked);
      if (!keepError) setError(null);
    } catch (err) {
      setError(socialErrorKey(err));
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load();
      void refreshSocial();
    }, [load, refreshSocial]),
  );

  const run = async (action: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    setConfirming(null);
    try {
      await action();
      void refreshSocial();
    } catch (err) {
      setError(socialErrorKey(err));
      void load(true);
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

  const friendSlot = usePurchase({
    kind: "friendSlot",
    price: friends ? nextFriendSlotPrice(friends.slots) : null,
    coins,
    onBought: (overview) => {
      setCoins(overview.coins);
      void load();
    },
  });

  const send = () =>
    run(async () => {
      setFriends(await sendFriendRequest(authClient, name));
      setName("");
    });

  if (!friends) {
    return <Screen>{error ? <FormError>{t(`friends.errors.${error}`)}</FormError> : null}</Screen>;
  }
  const full = friends.friends.length >= friends.slots;
  const slotPrice = nextFriendSlotPrice(friends.slots);
  const errorText = error ? <FormError>{t(`friends.errors.${error}`)}</FormError> : null;
  const label = (value: View_) =>
    value === "requests"
      ? t("friends.tabs.requests", { count: friends.incoming.length })
      : t(`friends.tabs.${value}`);

  return (
    <Screen>
      <Chips<View_>
        values={VIEWS}
        selected={view}
        label={label}
        testPrefix="friends-tab"
        onSelect={setView}
      />
      {view === "friends" ? (
        <>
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
            {errorText}
          </View>

          <View testID="friend-list" style={styles.card}>
            <Text style={styles.cardTitle}>
              {t("friends.list", { count: friends.friends.length, slots: friends.slots })}
            </Text>
            {friends.friends.length === 0 ? (
              <Text style={styles.muted}>{t("friends.empty")}</Text>
            ) : null}
            {friends.friends.map((f) => (
              <Row
                key={f.friendshipId}
                player={f}
                onPress={() =>
                  void openDirect(authClient, f.playerId).then(
                    (conversation) => router.push(`/chat/${conversation.id}`),
                    () => router.push(`/friend/${f.playerId}`),
                  )
                }
                onProfile={() => router.push(`/friend/${f.playerId}`)}
              >
                {guest || !f.activeThisSeason ? null : (
                  <Button
                    testID={`friend-trade-${f.name}`}
                    title={t("friends.trade")}
                    variant="secondary"
                    onPress={() =>
                      router.navigate({
                        pathname: "/messages",
                        params: { segment: "trades", to: f.playerId, open: String(Date.now()) },
                      })
                    }
                  />
                )}
              </Row>
            ))}
            {friends.friends.length > 0 ? (
              <Text style={styles.muted}>{t("friends.openHint")}</Text>
            ) : null}
            {full ? <Text style={styles.muted}>{t("friends.full")}</Text> : null}
            {slotPrice !== null ? (
              <View style={styles.action}>
                <Button
                  testID="friends-buy-slot"
                  title={t("coins.buyFriendSlot", { price: slotPrice })}
                  variant="secondary"
                  onPress={friendSlot.press}
                />
              </View>
            ) : null}
            {friendSlot.dialog}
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
        </>
      ) : null}

      {view === "requests" ? (
        <View testID="friend-incoming" style={styles.card}>
          <Text style={styles.cardTitle}>{t("friends.incoming")}</Text>
          {friends.incoming.length === 0 ? (
            <Text style={styles.muted}>{t("friends.noRequests")}</Text>
          ) : null}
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
          {errorText}
        </View>
      ) : null}

      {view === "blocked" ? (
        <View testID="friend-blocked" style={styles.card}>
          <Text style={styles.cardTitle}>{t("friends.blocked")}</Text>
          {blocked.length === 0 ? <Text style={styles.muted}>{t("friends.noBlocked")}</Text> : null}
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
          {errorText}
        </View>
      ) : null}
    </Screen>
  );
}

function Row({
  player,
  onPress,
  onProfile,
  children,
}: {
  player: Player;
  /** Verilirse satır dokunulabilir (arkadaş sayfasını açar). */
  onPress?: () => void;
  /** Verilirse satırın sağında "Profil" düğmesi çıkar. */
  onProfile?: () => void;
  children?: React.ReactNode;
}) {
  const { t } = useTranslation();
  return (
    <View style={styles.row}>
      <Pressable
        testID={onPress ? `friend-open-${player.name}` : undefined}
        accessibilityRole={onPress ? "button" : undefined}
        disabled={!onPress}
        onPress={onPress}
        style={styles.who}
      >
        <Text style={styles.avatar}>{AVATAR_EMOJI[player.avatarId as AvatarId] ?? "🙂"}</Text>
        <View style={styles.names}>
          <Text style={styles.name}>{player.name}</Text>
          {!player.activeThisSeason ? (
            <Text style={styles.muted}>{t("friends.notThisSeason")}</Text>
          ) : null}
        </View>
        {onPress ? <Text style={styles.chevron}>›</Text> : null}
      </Pressable>
      {onProfile ? (
        <Pressable
          testID={`friend-profile-${player.name}`}
          accessibilityRole="button"
          onPress={onProfile}
          style={styles.profileButton}
        >
          <Text style={styles.profileText}>{t("friends.profileButton")}</Text>
        </Pressable>
      ) : null}
      {children ? <View style={styles.buttons}>{children}</View> : null}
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
  profileButton: { alignSelf: "flex-start", paddingHorizontal: 10, paddingVertical: 4 },
  profileText: { fontSize: 14, fontWeight: "600", color: "#1c64d9" },
  chevron: { marginLeft: "auto", fontSize: 24, color: "#8b8d98" },
  muted: { fontSize: 14, color: "#60646c" },
  buttons: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
});
