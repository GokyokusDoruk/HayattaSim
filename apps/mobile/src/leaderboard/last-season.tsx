import { seasonAt } from "@hayattasim/shared";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { StyleSheet, Text, View } from "react-native";

import { authClient } from "@/auth/auth-context";

import { fetchSnapshots, type SnapshotSummary } from "./leaderboard-client";

/** "2026-10" → "Ekim 2026". */
function seasonName(key: string, lang: string): string {
  const [year, month] = key.split("-").map(Number) as [number, number];
  return new Intl.DateTimeFormat(lang, { month: "long", year: "numeric", timeZone: "UTC" }).format(
    new Date(Date.UTC(year, month - 1, 1)),
  );
}

/**
 * Yeni sezonun karakter oluşturma ekranında geçen sezonun sonucu (görev 7.4): oyuncu geçen sezon
 * son sıralamada yer aldıysa sırası ve puanı görünür.
 */
export function LastSeasonCard() {
  const { t, i18n } = useTranslation();
  const [last, setLast] = useState<SnapshotSummary | null>(null);

  useEffect(() => {
    const previous = seasonAt(new Date(seasonAt(new Date()).startsAt.getTime() - 1)).key;
    fetchSnapshots(authClient)
      .then((list) =>
        setLast(
          list.find((s) => s.kind === "final" && s.seasonKey === previous && s.myRank) ?? null,
        ),
      )
      .catch(() => setLast(null));
  }, []);

  if (!last?.myRank) return null;
  const lang = i18n.language === "en" ? "en" : "tr";
  return (
    <View testID="last-season" style={styles.card}>
      <Text style={styles.title} accessibilityRole="header">
        {t("leaderboard.lastSeason.title")}
      </Text>
      <Text style={styles.text}>
        {t("leaderboard.lastSeason.result", {
          season: seasonName(last.seasonKey, lang),
          rank: last.myRank,
          players: last.players,
          score: last.myScore ?? 0,
        })}
      </Text>
      <Text style={styles.hint}>{t("leaderboard.lastSeason.hint")}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: 4,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#3b6fd8",
    backgroundColor: "#eef4ff",
  },
  title: { fontSize: 16, fontWeight: "700", color: "#11181c" },
  text: { fontSize: 14, color: "#11181c" },
  hint: { fontSize: 13, color: "#60646c" },
});
