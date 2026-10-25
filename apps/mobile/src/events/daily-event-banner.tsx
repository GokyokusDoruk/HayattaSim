import AsyncStorage from "@react-native-async-storage/async-storage";
import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { StyleSheet, Text, View } from "react-native";

import { authClient, useAuth } from "@/auth/auth-context";
import { useNow } from "@/tasks/use-now";
import { useTitle } from "@/tasks/task-text";

import { DailyEventReveal } from "./daily-event-reveal";
import { loadRevealSeen, saveRevealSeen, setRevealing } from "./reveal-store";
import { EVENT_COLORS, effectParts, eventTone, untilChange } from "./daily-event-model";
import { type DailySpecial, fetchTodayEvent, type TodayEvent } from "./events-client";

/** Eventler sekmesinde günün ortak eventi; arka planı avantaj/dezavantaja ve boyuta göre renklenir. Gece yarısı kendini yeniler. */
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
      // Event bir an okunamazsa son bilinen event görünür kalır; bir sonraki denemede yenilenir.
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const { state } = useAuth();
  const accountId = state.status === "signedIn" ? state.account.id : null;
  const [reveal, setReveal] = useState(false);
  // Günün olayı o gün ilk görüldüğünde büyük bir gösteriyle açılır (Doruk, T59).
  const eventKey = today?.data.endsAt ?? null;
  useEffect(() => {
    if (!accountId || !eventKey) return;
    let active = true;
    void loadRevealSeen(AsyncStorage, accountId, eventKey).then((seen) => {
      if (!active || seen) return;
      setReveal(true);
      setRevealing(true);
      void saveRevealSeen(AsyncStorage, accountId, eventKey);
    });
    return () => {
      active = false;
    };
  }, [accountId, eventKey]);
  const closeReveal = () => {
    setReveal(false);
    setRevealing(false);
  };
  useEffect(() => () => setRevealing(false), []);

  const left = today ? untilChange(today.data.endsAt, now, today.offsetMs) : null;
  const expired = left?.ms === 0;
  useEffect(() => {
    if (expired) void load();
  }, [expired, load]);

  if (!today || !left) return null;
  const { event } = today.data;
  const colors = EVENT_COLORS[eventTone(event)][event.size];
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
        {t("dailyEvent.label")} · {t(`dailyEvent.size.${event.size}`)} ·{" "}
        {t(`dailyEvent.tone.${eventTone(event)}`)}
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
      {reveal ? (
        <DailyEventReveal
          tone={eventTone(event)}
          size={event.size}
          name={title(event.name)}
          lines={lines}
          onClose={closeReveal}
        />
      ) : null}
    </View>
  );
}

function specialText(
  typedT: ReturnType<typeof useTranslation>["t"],
  special: DailySpecial,
): string {
  // Anahtarlar özel etkinin türünden kurulur; tür denetimi bu kadar derin çözümlenemediği için
  // çeviri işlevi düz anahtarla çağrılır.
  const t = typedT as unknown as (key: string, options?: Record<string, unknown>) => string;
  switch (special.type) {
    case "dominantGroupHappiness":
      return t("dailyEvent.special.dominantGroupHappiness", {
        category: t(`categories.${special.category}`),
        amount: special.amount,
      });
    case "riskyOptionChance":
    case "rareAppearPct":
    case "legendaryAppearPct":
      return t(`dailyEvent.special.${special.type}`, { pct: special.pct });
    default:
      return t(`dailyEvent.special.${special.type}`, { amount: special.amount });
  }
}

const styles = StyleSheet.create({
  banner: {
    padding: 14,
    borderRadius: 12,
    borderWidth: 1,
    gap: 2,
  },
  kicker: { fontSize: 12, fontWeight: "600", color: "#3c3f45", textTransform: "uppercase" },
  name: { fontSize: 18, fontWeight: "700", color: "#11181c" },
  effect: { fontSize: 15, color: "#11181c" },
  hint: { fontSize: 13, color: "#3c3f45", marginTop: 4 },
});
