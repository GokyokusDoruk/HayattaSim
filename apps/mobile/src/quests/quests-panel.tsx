import { router, useFocusEffect } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { StyleSheet, Text, View } from "react-native";

import { authClient } from "@/auth/auth-context";
import { Button } from "@/ui/form";

import { collectQuest, fetchQuests, type Quest, type QuestsOverview } from "./quests-client";

type Period = "daily" | "weekly" | "seasonal";

/** Bir zamana kalan gün ve saat (aşağı yuvarlanır). */
function until(iso: string, now: Date) {
  const hours = Math.max(0, Math.floor((new Date(iso).getTime() - now.getTime()) / 3_600_000));
  return { d: Math.floor(hours / 24), h: hours % 24 };
}

/**
 * Görevler (game-rules §11): her görevin ilerlemesi ve ödülü. Biten görevde "Görev tamamlandı" ve
 * Topla düğmesi çıkar; coin Topla ile alınır (Doruk, T27). Ana ekranda günlük görevler, günün ilk
 * açılışındaki giriş ödülü notu ve haftalık/sezonluk görevler sayfasına düğme; o sayfada haftalık ve
 * sezonluk görevler. `refreshKey` değişince (ör. task toplanınca) yenilenir.
 */
export function QuestsPanel({
  periods = ["daily"],
  refreshKey = 0,
  onCoins = () => {},
}: {
  periods?: Period[];
  refreshKey?: number;
  onCoins?(coins: number): void;
}) {
  const { t } = useTranslation();
  const [overview, setOverview] = useState<QuestsOverview | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [notes, setNotes] = useState<string[]>([]);

  const load = useCallback(async () => {
    try {
      const res = await fetchQuests(authClient);
      setOverview(res);
      onCoins(res.coins);
      if (res.loginReward.new && periods.includes("daily")) {
        const note = t("quests.loginReward", { coins: res.loginReward.coins });
        setNotes((old) => [...old, note]);
      }
    } catch {
      // Görevler okunamazsa (ör. henüz karakter yok) bölüm gizli kalır; bir an okunamazsa
      // son bilinen liste görünür kalır.
    }
  }, [onCoins, periods, t]);

  const collect = useCallback(
    async (id: string) => {
      setBusy(id);
      try {
        const res = await collectQuest(authClient, id);
        onCoins(res.coins);
        const swap = (list: Quest[]) => list.map((q) => (q.id === id ? res.quest : q));
        setOverview((old) =>
          old
            ? {
                ...old,
                daily: swap(old.daily),
                weekly: swap(old.weekly),
                seasonal: swap(old.seasonal),
              }
            : old,
        );
      } catch {
        // Ör. başka cihazdan toplandıysa: listeyi yeniden oku.
        void load();
      } finally {
        setBusy(null);
      }
    },
    [load, onCoins],
  );

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );
  useEffect(() => {
    if (refreshKey > 0) void load();
  }, [refreshKey, load]);

  if (!overview) return null;
  const now = new Date();
  const hints: Record<Period, string> = {
    daily: t("quests.hint"),
    weekly: t("quests.weeklyHint", until(overview.weekEndsAt, now)),
    seasonal: t("quests.seasonalHint", until(overview.seasonEndsAt, now)),
  };
  const ready = [...overview.weekly, ...overview.seasonal].filter(
    (q) => q.completed && !q.collected,
  ).length;
  return (
    <View testID="quests" style={styles.section}>
      {periods.map((period) => (
        <View key={period} testID={`quests-${period}`} style={styles.section}>
          <Text style={styles.title} accessibilityRole="header">
            {t(`quests.${period}`)}
          </Text>
          {period === "daily"
            ? notes.map((note, i) => (
                <Text key={i} testID="quests-note" style={styles.note}>
                  {note}
                </Text>
              ))
            : null}
          {overview[period].map((quest) => (
            <QuestRow
              key={quest.id}
              quest={quest}
              busy={busy === quest.id}
              onCollect={() => void collect(quest.id)}
            />
          ))}
          <Text style={styles.hint}>{hints[period]}</Text>
        </View>
      ))}
      {periods.includes("daily") ? (
        <Button
          testID="open-quests"
          title={ready > 0 ? t("quests.moreReady", { count: ready }) : t("quests.more")}
          variant="secondary"
          onPress={() => router.push("/quests")}
        />
      ) : null}
    </View>
  );
}

function QuestRow({ quest, busy, onCollect }: { quest: Quest; busy: boolean; onCollect(): void }) {
  const { t, i18n } = useTranslation();
  const title = i18n.language === "en" ? quest.title.en : quest.title.tr;
  const ready = quest.completed && !quest.collected;
  return (
    <View
      testID={quest.collected ? "quest-collected" : ready ? "quest-done" : "quest-open"}
      style={[styles.row, quest.completed && styles.done]}
    >
      <Text style={styles.rowTitle}>
        {quest.completed ? "✓ " : ""}
        {title}
      </Text>
      <Text style={styles.rowMeta}>
        {t("quests.progress", { progress: quest.progress, target: quest.target })} ·{" "}
        {t("quests.reward", { coins: quest.coins })}
        {quest.collected ? ` · ${t("quests.collected")}` : ""}
      </Text>
      {ready ? (
        <>
          <Text style={styles.ready}>{t("quests.completed")}</Text>
          <Button
            testID="quest-collect"
            title={t("quests.collect")}
            busy={busy}
            onPress={onCollect}
          />
        </>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: 8 },
  title: { fontSize: 22, fontWeight: "700", color: "#11181c" },
  note: {
    padding: 10,
    borderRadius: 10,
    backgroundColor: "#fff8e6",
    borderWidth: 1,
    borderColor: "#f0c45a",
    fontSize: 15,
    fontWeight: "600",
    color: "#11181c",
  },
  row: {
    gap: 4,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#e0e1e6",
    backgroundColor: "#ffffff",
  },
  done: { backgroundColor: "#e5f6ea", borderColor: "#2f9e57" },
  rowTitle: { fontSize: 16, fontWeight: "600", color: "#11181c" },
  rowMeta: { fontSize: 14, color: "#60646c" },
  ready: { fontSize: 15, fontWeight: "700", color: "#2f9e57" },
  hint: { fontSize: 13, color: "#60646c" },
});
