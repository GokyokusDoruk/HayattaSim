import { useFocusEffect } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { StyleSheet, Text, View } from "react-native";

import { authClient } from "@/auth/auth-context";

import { fetchQuests, type Quest, type QuestsOverview } from "./quests-client";

/**
 * Ana ekrandaki günlük görevler (game-rules §11): her görevin ilerlemesi ve ödülü. Günün ilk
 * açılışındaki giriş ödülü ve yeni tamamlanan görevler bir kez not olarak görünür; coin kendiliğinden
 * eklenir. `refreshKey` değişince (ör. task toplanınca) yenilenir.
 */
export function QuestsPanel({
  refreshKey,
  onCoins,
}: {
  refreshKey: number;
  onCoins(coins: number): void;
}) {
  const { t, i18n } = useTranslation();
  const [overview, setOverview] = useState<QuestsOverview | null>(null);
  const [notes, setNotes] = useState<string[]>([]);

  const load = useCallback(async () => {
    try {
      const res = await fetchQuests(authClient);
      setOverview(res);
      onCoins(res.coins);
      const lang = i18n.language === "en" ? "en" : "tr";
      const fresh = [
        ...(res.loginReward.new ? [t("quests.loginReward", { coins: res.loginReward.coins })] : []),
        ...res.newlyCompleted.map((q) =>
          t("quests.completedNote", { title: q.title[lang], coins: q.coins }),
        ),
      ];
      if (fresh.length > 0) setNotes((old) => [...old, ...fresh]);
    } catch {
      // Görevler okunamazsa (ör. henüz karakter yok) bölüm gizli kalır.
      setOverview(null);
    }
  }, [i18n.language, onCoins, t]);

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
        <QuestRow key={quest.id} quest={quest} />
      ))}
      <Text style={styles.hint}>{t("quests.hint")}</Text>
    </View>
  );
}

function QuestRow({ quest }: { quest: Quest }) {
  const { t, i18n } = useTranslation();
  const title = i18n.language === "en" ? quest.title.en : quest.title.tr;
  return (
    <View
      testID={quest.completed ? "quest-done" : "quest-open"}
      style={[styles.row, quest.completed && styles.done]}
    >
      <Text style={styles.rowTitle}>
        {quest.completed ? "✓ " : ""}
        {title}
      </Text>
      <Text style={styles.rowMeta}>
        {t("quests.progress", { progress: quest.progress, target: quest.target })} ·{" "}
        {t("quests.reward", { coins: quest.coins })}
      </Text>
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
  hint: { fontSize: 13, color: "#60646c" },
});
