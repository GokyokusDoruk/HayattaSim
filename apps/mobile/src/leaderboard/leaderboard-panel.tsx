import { type AvatarId, IDENTITY_CATEGORIES } from "@hayattasim/shared";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useState } from "react";
import { useTranslation } from "react-i18next";
import { StyleSheet, Text, View } from "react-native";

import { authClient } from "@/auth/auth-context";
import { AVATAR_EMOJI } from "@/character/avatars";
import { Screen } from "@/layout/screen";
import { Chips } from "@/ui/chips";
import { Button } from "@/ui/form";

import {
  fetchLeaderboard,
  type Leaderboard,
  type LeaderboardEntry,
  type LeaderboardGroup,
  type LeaderboardScope,
} from "./leaderboard-client";

const SCOPES = ["all", "friends"] as const;
const STANDING_PCT = { first: "×1,2", middle: "×1", last: "×0,8" } as const;

/**
 * Sıralama sayfası (game-rules §12, görev 7.2): oyuncunun profil puanı (Mutluluk Sayısı + Özellik
 * Puanı + Kimlik Puanı) ve sırası, herkesin ya da arkadaşların canlı sıralaması, grupların sezon
 * sırası (kimlik puanı çarpanı).
 */
export function LeaderboardPanel() {
  const { t } = useTranslation();
  const router = useRouter();
  const [scope, setScope] = useState<LeaderboardScope>("all");
  const [board, setBoard] = useState<Leaderboard | null>(null);
  const [failed, setFailed] = useState(false);

  const load = useCallback(async (next: LeaderboardScope) => {
    try {
      setBoard(await fetchLeaderboard(authClient, next));
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load(scope);
    }, [load, scope]),
  );

  return (
    <Screen>
      {board?.me ? <ScoreCard me={board.me} /> : null}
      <Button
        testID="open-leaderboard-archive"
        title={t("leaderboard.archive.open")}
        variant="secondary"
        onPress={() => router.push("/leaderboard-archive")}
      />
      <Chips
        values={SCOPES}
        selected={scope}
        label={(s) => t(`leaderboard.scopes.${s}`)}
        testPrefix="leaderboard-scope"
        onSelect={(s) => {
          setScope(s);
          void load(s);
        }}
      />
      {failed ? <Text style={styles.meta}>{t("leaderboard.failed")}</Text> : null}
      {board ? <RankList entries={board.entries} players={board.players} /> : null}
      {board ? <GroupStandings groups={board.groups} hint={t("leaderboard.groupsHint")} /> : null}
    </Screen>
  );
}

/** Oyuncunun profil puanı, sırası ve puanın üç parçası. */
export function ScoreCard({ me }: { me: NonNullable<Leaderboard["me"]> }) {
  const { t } = useTranslation();
  return (
    <View testID="leaderboard-me" style={styles.card}>
      <Text style={styles.score}>
        {t("leaderboard.myScore", { score: me.total, rank: me.rank })}
      </Text>
      <Text style={styles.meta}>{t("leaderboard.happiness", { n: me.happiness })}</Text>
      <Text style={styles.meta}>{t("leaderboard.attributes", { n: me.attributes })}</Text>
      <Text style={styles.meta}>{t("leaderboard.identity", { n: me.identity })}</Text>
      <Text style={styles.hint}>{t("leaderboard.formula")}</Text>
    </View>
  );
}

/** Sıralama listesi (ilk 100); oyuncunun satırı vurgulanır. */
export function RankList({ entries, players }: { entries: LeaderboardEntry[]; players: number }) {
  const { t } = useTranslation();
  return (
    <View testID="leaderboard-list" style={styles.list}>
      {entries.length === 0 ? <Text style={styles.meta}>{t("leaderboard.empty")}</Text> : null}
      {entries.map((entry) => (
        <View
          key={entry.characterId}
          testID={entry.me ? "leaderboard-row-me" : "leaderboard-row"}
          style={[styles.row, entry.me && styles.rowMe]}
        >
          <Text style={styles.rank}>#{entry.rank}</Text>
          <Text style={styles.avatar}>{AVATAR_EMOJI[entry.avatarId as AvatarId] ?? "🙂"}</Text>
          <Text style={styles.name}>{entry.name}</Text>
          <Text style={styles.rowScore}>{entry.score}</Text>
        </View>
      ))}
      {players > entries.length ? (
        <Text style={styles.hint}>
          {t("leaderboard.more", { shown: entries.length, total: players })}
        </Text>
      ) : null}
    </View>
  );
}

/** Her alanda grupların toplamı ve çarpanı. */
export function GroupStandings({ groups, hint }: { groups: LeaderboardGroup[]; hint: string }) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language === "en" ? "en" : "tr";
  return (
    <View testID="leaderboard-groups" style={styles.list}>
      <Text style={styles.title} accessibilityRole="header">
        {t("leaderboard.groups")}
      </Text>
      {IDENTITY_CATEGORIES.map((category) => (
        <View key={category} style={styles.card}>
          <Text style={styles.rowTitle}>{t(`categories.${category}`)}</Text>
          {groups
            .filter((g) => g.category === category)
            .sort((a, b) => b.total - a.total)
            .map((g) => (
              <Text key={g.id} style={styles.meta}>
                {g.name[lang]}: {t("leaderboard.groupTotal", { n: g.total })} ·{" "}
                {STANDING_PCT[g.standing]}
              </Text>
            ))}
        </View>
      ))}
      <Text style={styles.hint}>{hint}</Text>
    </View>
  );
}

export const styles = StyleSheet.create({
  card: {
    gap: 4,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#e0e1e6",
    backgroundColor: "#ffffff",
  },
  score: { fontSize: 20, fontWeight: "700", color: "#11181c" },
  title: { fontSize: 20, fontWeight: "700", color: "#11181c" },
  list: { gap: 8 },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    padding: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#e0e1e6",
    backgroundColor: "#ffffff",
  },
  rowMe: { backgroundColor: "#eef4ff", borderColor: "#3b6fd8" },
  rank: { width: 44, fontSize: 16, fontWeight: "700", color: "#11181c" },
  avatar: { fontSize: 22 },
  name: { flex: 1, fontSize: 16, color: "#11181c" },
  rowScore: { fontSize: 16, fontWeight: "700", color: "#11181c" },
  rowTitle: { fontSize: 16, fontWeight: "600", color: "#11181c" },
  meta: { fontSize: 14, color: "#60646c" },
  hint: { fontSize: 13, color: "#60646c" },
});
