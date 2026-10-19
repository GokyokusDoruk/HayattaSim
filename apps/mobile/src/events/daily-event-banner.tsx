import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { StyleSheet, Text, View } from "react-native";

import { authClient } from "@/auth/auth-context";
import { useNow } from "@/tasks/use-now";
import { useTitle } from "@/tasks/task-text";

import { EVENT_SIZE_COLORS, effectParts, untilChange } from "./daily-event-model";
import { type DailySpecial, fetchTodayEvent, type TodayEvent } from "./events-client";

/** Ana ekranın üstünde, yaşam şeridinin altında günün ortak eventi. Gece yarısı kendini yeniler. */
export function DailyEventBanner() {
  const { t } = useTranslation();
  const title = useTitle();
  const now = useNow(30_000);
  const [today, setToday] = useState<{ data: TodayEvent; offsetMs: number } | null>(null);

  const load = useCallback(async () => {
    try {
      const data = await fetchTodayEvent(authClient);
      setToday({ data, offsetMs: new Date(data.serverTime).getTime() - Date.now() });
    } catch {
      // Event gösterilemezse şerit gizli kalır; bir sonraki denemede yeniden istenir.
      setToday(null);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const left = today ? untilChange(today.data.endsAt, now, today.offsetMs) : null;
  const expired = left?.ms === 0;
  useEffect(() => {
    if (expired) void load();
  }, [expired, load]);

  if (!today || !left) return null;
  const { event } = today.data;
  const colors = EVENT_SIZE_COLORS[event.size];
  const lines = [
    ...event.effects.map((effect) => {
      const parts = effectParts(effect);
      return t("dailyEvent.effect", {
        scope: t(`dailyEvent.scope.${parts.scope}`),
        stat: t(`dailyEvent.stat.${parts.stat}`),
        sign: parts.sign,
        pct: parts.pct,
      });
    }),
    ...event.specials.map((special) => specialText(t, special)),
  ];

  return (
    <View
      testID="daily-event"
      accessibilityLabel={t("dailyEvent.label")}
      style={[styles.banner, { backgroundColor: colors.background, borderColor: colors.border }]}
    >
      <Text style={styles.kicker}>
        {t("dailyEvent.label")} · {t(`dailyEvent.size.${event.size}`)}
      </Text>
      <Text testID="daily-event-name" style={styles.name}>
        {title(event.name)}
      </Text>
      {lines.map((line) => (
        <Text key={line} testID="daily-event-effect" style={styles.effect}>
          {line}
        </Text>
      ))}
      <Text style={styles.hint}>{t("dailyEvent.hint", { h: left.h, m: left.m })}</Text>
    </View>
  );
}

function specialText(t: ReturnType<typeof useTranslation>["t"], special: DailySpecial): string {
  switch (special.type) {
    case "dominantGroupHappiness":
      return t("dailyEvent.special.dominantGroupHappiness", {
        category: t(`categories.${special.category}`),
        amount: special.amount,
      });
    case "riskyOptionChance":
      return t("dailyEvent.special.riskyOptionChance", { pct: special.pct });
    default:
      return t(`dailyEvent.special.${special.type}`, { amount: special.amount });
  }
}

const styles = StyleSheet.create({
  banner: {
    marginHorizontal: 12,
    marginTop: 8,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    gap: 2,
  },
  kicker: { fontSize: 12, fontWeight: "600", color: "#60646c", textTransform: "uppercase" },
  name: { fontSize: 18, fontWeight: "700", color: "#11181c" },
  effect: { fontSize: 15, color: "#11181c" },
  hint: { fontSize: 13, color: "#60646c", marginTop: 4 },
});
