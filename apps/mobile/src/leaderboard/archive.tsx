import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, Text, View } from "react-native";

import { authClient } from "@/auth/auth-context";
import { Screen } from "@/layout/screen";

import {
  fetchSnapshot,
  fetchSnapshots,
  type SnapshotDetail,
  type SnapshotSummary,
} from "./leaderboard-client";
import { GroupStandings, RankList, ScoreCard, styles } from "./leaderboard-panel";

const DAY_MS = 24 * 60 * 60 * 1000;

const format = (lang: string, date: Date, options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat(lang, { ...options, timeZone: "UTC" }).format(date);

/** Sezon anahtarı (haftanın pazartesisi): "2026-11-02" → "2 Kasım 2026"; eski aylık "2026-10" → "Ekim 2026". */
function formatSeason(key: string, lang: string): string {
  const [year, month, day] = key.split("-").map(Number) as [number, number, number | undefined];
  return format(lang, new Date(Date.UTC(year, month - 1, day ?? 1)), {
    ...(day === undefined ? {} : { day: "numeric" }),
    month: "long",
    year: "numeric",
  });
}

/** Haftalık kaydın pazartesisi biten haftayı adlandırır: "2026-10-19" → 12 Ekim … 18 Ekim 2026. */
function formatWeek(key: string, lang: string): { from: string; to: string } {
  const [year, month, day] = key.split("-").map(Number) as [number, number, number];
  const monday = Date.UTC(year, month - 1, day);
  return {
    from: format(lang, new Date(monday - 7 * DAY_MS), { day: "numeric", month: "long" }),
    to: format(lang, new Date(monday - DAY_MS), {
      day: "numeric",
      month: "long",
      year: "numeric",
    }),
  };
}

function useSnapshotTitle() {
  const { t, i18n } = useTranslation();
  const lang = i18n.language === "en" ? "en" : "tr";
  return (s: SnapshotSummary) =>
    s.kind === "weekly"
      ? t("leaderboard.archive.weekly", formatWeek(s.key, lang))
      : t("leaderboard.archive.final", { season: formatSeason(s.seasonKey, lang) });
}

/**
 * Sıralama arşivi (görev 7.3): her pazartesi 00:00 ve sezon sonunda alınan değişmez kayıtlar,
 * en yenisi önce; her kayıtta oyuncunun o anki sırası.
 */
export function ArchiveList() {
  const { t } = useTranslation();
  const router = useRouter();
  const title = useSnapshotTitle();
  const [list, setList] = useState<SnapshotSummary[] | null>(null);
  const [failed, setFailed] = useState(false);

  useFocusEffect(
    useCallback(() => {
      fetchSnapshots(authClient)
        .then((next) => {
          setList(next);
          setFailed(false);
        })
        .catch(() => setFailed(true));
    }, []),
  );

  return (
    <Screen>
      <Text style={styles.hint}>{t("leaderboard.archive.hint")}</Text>
      {failed ? <Text style={styles.meta}>{t("leaderboard.failed")}</Text> : null}
      {list?.length === 0 ? (
        <Text testID="archive-empty" style={styles.meta}>
          {t("leaderboard.archive.empty")}
        </Text>
      ) : null}
      <View testID="archive-list" style={styles.list}>
        {list?.map((s) => (
          <Pressable
            key={s.id}
            testID="archive-row"
            accessibilityRole="button"
            onPress={() => router.push(`/snapshot/${s.id}`)}
            style={styles.card}
          >
            <Text style={styles.rowTitle}>{title(s)}</Text>
            <Text style={styles.meta}>
              {s.myRank
                ? t("leaderboard.archive.myRank", { rank: s.myRank, players: s.players })
                : t("leaderboard.archive.notRanked", { players: s.players })}
            </Text>
          </Pressable>
        ))}
      </View>
    </Screen>
  );
}

/** Arşivdeki bir kayıt: oyuncunun o anki puanı, ilk 100 ve grupların o anki sırası. */
export function SnapshotView({ id }: { id: string }) {
  const { t } = useTranslation();
  const title = useSnapshotTitle();
  const [snapshot, setSnapshot] = useState<SnapshotDetail | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    fetchSnapshot(authClient, id)
      .then(setSnapshot)
      .catch(() => setFailed(true));
  }, [id]);

  return (
    <Screen>
      {failed ? <Text style={styles.meta}>{t("leaderboard.failed")}</Text> : null}
      {snapshot ? (
        <>
          <Text testID="snapshot-title" style={styles.title} accessibilityRole="header">
            {title(snapshot)}
          </Text>
          <Text style={styles.hint}>{t("leaderboard.archive.frozen")}</Text>
          {snapshot.me ? <ScoreCard me={snapshot.me} /> : null}
          <RankList entries={snapshot.entries} players={snapshot.players} />
          <GroupStandings groups={snapshot.groups} hint={t("leaderboard.archive.groupsHint")} />
        </>
      ) : null}
    </Screen>
  );
}
