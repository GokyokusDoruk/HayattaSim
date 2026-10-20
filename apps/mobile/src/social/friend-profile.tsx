import type { AvatarId } from "@hayattasim/shared";
import { useRouter } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { StyleSheet, Text, View } from "react-native";

import { authClient } from "@/auth/auth-context";
import { AVATAR_EMOJI } from "@/character/avatars";
import { openDirect } from "@/chat/chat-client";
import { Screen } from "@/layout/screen";
import { Dialog } from "@/ui/dialog";
import { Button, FormError } from "@/ui/form";

import {
  blockPlayer,
  fetchFriendProfile,
  type FriendProfile,
  removeFriendship,
  type SocialErrorKey,
  socialErrorKey,
} from "./friends-client";
import { useSocial } from "./social-context";

type Asking = "remove" | "block" | null;

/**
 * Arkadaş sayfası (Doruk, T40): avatar, ad, yaşam dönemi, sezon puanı ve sırası, uyum yüzdesi; altında
 * mesaj, takas, grup taskı, arkadaşlıktan çıkarma ve engelleme. Yetenek ve kimlik puanları gösterilmez.
 * Çıkarma ve engelleme onay penceresiyle sorulur.
 */
export function FriendProfileView({ playerId }: { playerId: string }) {
  const { t } = useTranslation();
  const router = useRouter();
  const { refresh: refreshSocial } = useSocial();
  const [profile, setProfile] = useState<FriendProfile | null>(null);
  const [error, setError] = useState<SocialErrorKey | null>(null);
  const [busy, setBusy] = useState(false);
  const [asking, setAsking] = useState<Asking>(null);

  const load = useCallback(async () => {
    try {
      setProfile(await fetchFriendProfile(authClient, playerId));
      setError(null);
    } catch (err) {
      setError(socialErrorKey(err));
    }
  }, [playerId]);
  useEffect(() => {
    void load();
  }, [load]);

  const run = async (action: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    try {
      await action();
    } catch (err) {
      setError(socialErrorKey(err));
      setAsking(null);
    } finally {
      setBusy(false);
    }
  };
  const leave = () =>
    run(async () => {
      if (!profile) return;
      if (asking === "block") await blockPlayer(authClient, profile.playerId);
      else await removeFriendship(authClient, profile.friendshipId);
      setAsking(null);
      void refreshSocial();
      router.back();
    });

  if (!profile) {
    return (
      <Screen>
        {error ? (
          <FormError>
            {error === "PLAYER_NOT_FOUND"
              ? t("friends.profile.gone")
              : t(`friends.errors.${error}`)}
          </FormError>
        ) : null}
      </Screen>
    );
  }
  return (
    <Screen>
      <View testID="friend-profile" style={styles.card}>
        <Text style={styles.avatar}>{AVATAR_EMOJI[profile.avatarId as AvatarId] ?? "🙂"}</Text>
        <Text testID="friend-profile-name" style={styles.name} accessibilityRole="header">
          {profile.name}
        </Text>
        {profile.stage ? (
          <Text testID="friend-profile-stage" style={styles.line}>
            {t(`lifeStrip.stage.${profile.stage}`)}
          </Text>
        ) : (
          <Text style={styles.muted}>{t("friends.notThisSeason")}</Text>
        )}
        <Text testID="friend-profile-score" style={styles.line}>
          {profile.score !== null && profile.rank !== null
            ? t("friends.profile.score", { score: profile.score, rank: profile.rank })
            : t("friends.profile.noScore")}
        </Text>
        {profile.harmonyPct !== null ? (
          <Text testID="friend-profile-harmony" style={styles.line}>
            {t("friends.harmony", { pct: profile.harmonyPct })}
          </Text>
        ) : null}
      </View>
      {error ? <FormError>{t(`friends.errors.${error}`)}</FormError> : null}
      <View style={styles.buttons}>
        <Button
          testID="friend-profile-message"
          title={t("friends.message")}
          busy={busy}
          onPress={() =>
            void run(async () => {
              const conversation = await openDirect(authClient, profile.playerId);
              router.push(`/chat/${conversation.id}`);
            })
          }
        />
        {profile.activeThisSeason ? (
          <Button
            testID="friend-profile-trade"
            title={t("friends.trade")}
            variant="secondary"
            onPress={() =>
              router.push({
                pathname: "/trades",
                params: { to: profile.playerId, open: String(Date.now()) },
              })
            }
          />
        ) : null}
        {profile.activeThisSeason ? (
          <Button
            testID="friend-profile-group-task"
            title={t("friends.groupTask")}
            variant="secondary"
            onPress={() => router.push("/group-task")}
          />
        ) : null}
        <Button
          testID="friend-profile-remove"
          title={t("friends.removeFriend")}
          variant="secondary"
          onPress={() => setAsking("remove")}
        />
        <Button
          testID="friend-profile-block"
          title={t("friends.block")}
          variant="secondary"
          onPress={() => setAsking("block")}
        />
      </View>
      <Dialog
        visible={asking !== null}
        title={
          asking === "block" ? t("friends.profile.blockTitle") : t("friends.profile.removeTitle")
        }
        testID="friend-profile-dialog"
        onClose={() => setAsking(null)}
      >
        <Text style={styles.line}>
          {asking === "block"
            ? t("friends.profile.blockAsk", { name: profile.name })
            : t("friends.profile.removeAsk", { name: profile.name })}
        </Text>
        <Button
          testID="friend-profile-yes"
          title={asking === "block" ? t("friends.block") : t("friends.removeFriend")}
          variant="danger"
          busy={busy}
          onPress={() => void leave()}
        />
        <Button
          testID="friend-profile-no"
          title={t("tasks.speedUpNo")}
          variant="secondary"
          onPress={() => setAsking(null)}
        />
      </Dialog>
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: {
    alignItems: "center",
    gap: 6,
    padding: 20,
    borderRadius: 16,
    backgroundColor: "#ffffff",
    borderWidth: 1,
    borderColor: "#e0e1e6",
  },
  avatar: { fontSize: 64 },
  name: { fontSize: 26, fontWeight: "700", color: "#11181c" },
  line: { fontSize: 16, color: "#11181c" },
  muted: { fontSize: 14, color: "#60646c" },
  buttons: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
});
