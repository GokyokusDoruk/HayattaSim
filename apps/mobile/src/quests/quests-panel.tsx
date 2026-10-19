import { useFocusEffect } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { StyleSheet, Text, View } from "react-native";

import { authClient } from "@/auth/auth-context";
import { Button } from "@/ui/form";

import { collectQuest, fetchQuests, type Quest, type QuestsOverview } from "./quests-client";

/**
 * Ana ekrandaki günlük görevler (game-rules §11): her görevin ilerlemesi ve ödülü. Günün ilk
 * açılışındaki giriş ödülü bir kez not olarak görünür. Biten görevde "Görev tamamlandı" ve Topla
 * düğmesi çıkar; coin Topla ile alınır (Doruk, T27). `refreshKey` değişince (ör. task toplanınca)
 * yenilenir.
 */
export function QuestsPanel({
  refreshKey,
  onCoins,
}: {
  refreshKey: number;
  onCoins(coins: number): void;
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
      if (res.loginReward.new) {
        const note = t("quests.loginReward", { coins: res.loginReward.coins });
        setNotes((old) => [...old, note]);
      }
    } catch {
      // Görevler okunamazsa (ör. henüz karakter yok) bölüm gizli kalır.
      setOverview(null);
    }
  }, [onCoins, t]);

  const collect = useCallback(
    async (id: string) => {
      setBusy(id);
      try {
        const res = await collectQuest(authClient, id);
        onCoins(res.coins);
        setOverview((old) =>
          old ? { ...old, daily: old.daily.map((q) => (q.id === id ? res.quest : q)) } : old,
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
  return (
    <View testID="quests" style={styles.section}>
      <Text style={styles.title}>{t("quests.daily")}</Text>
      {notes.map((note, i) => (
        <Text key={i} testID="quests-note" style={styles.note}>
          {note}
        </Text>
      ))}
      {overview.daily.map((quest) => (
        <QuestRow
          key={quest.id}
          quest={quest}
          busy={busy === quest.id}
          onCollect={() => void collect(quest.id)}
        />
      ))}
      <Text style={styles.hint}>{t("quests.hint")}</Text>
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
