import { useTranslation } from "react-i18next";
import { StyleSheet, Text, View } from "react-native";

import { Button } from "@/ui/form";

import type { Quest, QuestsOverview } from "./quests-client";
import { useQuests } from "./quests-context";
import { fillPercent } from "./quest-model";

export type Period = "daily" | "weekly" | "seasonal";

/** Bir zamana kalan gün ve saat (aşağı yuvarlanır). */
function until(iso: string, now: Date) {
  const hours = Math.max(0, Math.floor((new Date(iso).getTime() - now.getTime()) / 3_600_000));
  return { d: Math.floor(hours / 24), h: hours % 24 };
}

/**
 * Bir dönemin görevleri (game-rules §11): her görev kartı ilerledikçe soldan yeşile dolar. Biten
 * görevde "Görev tamamlandı" ve Topla düğmesi çıkar; coin Topla ile alınır (Doruk, T27).
 */
export function QuestsPanel({ period }: { period: Period }) {
  const { overview, collect, loginNote } = useQuests();
  if (!overview) return null;
  return <QuestList period={period} overview={overview} onCollect={collect} note={loginNote} />;
}

function QuestList({
  period,
  overview,
  onCollect,
  note,
}: {
  period: Period;
  overview: QuestsOverview;
  onCollect(id: string): Promise<void>;
  note: number | null;
}) {
  const { t } = useTranslation();
  const now = new Date();
  const hints: Record<Period, string> = {
    daily: t("quests.hint"),
    weekly: t("quests.weeklyHint", until(overview.weekEndsAt, now)),
    seasonal: t("quests.seasonalHint", until(overview.seasonEndsAt, now)),
  };
  return (
    <View testID={`quests-${period}`} style={styles.section}>
      {period === "daily" && note !== null ? (
        <Text testID="quests-note" style={styles.note}>
          {t("quests.loginReward", { coins: note })}
        </Text>
      ) : null}
      {overview[period].map((quest) => (
        <QuestRow key={quest.id} quest={quest} onCollect={() => onCollect(quest.id)} />
      ))}
      <Text style={styles.hint}>{hints[period]}</Text>
    </View>
  );
}

function QuestRow({ quest, onCollect }: { quest: Quest; onCollect(): Promise<void> }) {
  const { t, i18n } = useTranslation();
  const title = i18n.language === "en" ? quest.title.en : quest.title.tr;
  const ready = quest.completed && !quest.collected;
  const percent = fillPercent(quest);
  return (
    <View
      testID={quest.collected ? "quest-collected" : ready ? "quest-done" : "quest-open"}
      style={[styles.row, quest.completed && styles.done]}
    >
      <View
        testID="quest-fill"
        accessibilityLabel={`${percent}%`}
        style={[styles.fill, { width: `${percent}%` }]}
      />
      <View style={styles.rowBody}>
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
            <CollectButton onPress={onCollect} />
          </>
        ) : null}
      </View>
    </View>
  );
}

function CollectButton({ onPress }: { onPress(): Promise<void> }) {
  const { t } = useTranslation();
  return (
    <Button testID="quest-collect" title={t("quests.collect")} onPress={() => void onPress()} />
  );
}

const styles = StyleSheet.create({
  section: { gap: 8 },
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
    overflow: "hidden",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#e0e1e6",
    backgroundColor: "#ffffff",
  },
  fill: { position: "absolute", top: 0, bottom: 0, left: 0, backgroundColor: "#cdeed8" },
  rowBody: { gap: 4, padding: 12 },
  done: { borderColor: "#2f9e57" },
  rowTitle: { fontSize: 16, fontWeight: "600", color: "#11181c" },
  rowMeta: { fontSize: 14, color: "#60646c" },
  ready: { fontSize: 15, fontWeight: "700", color: "#2f9e57" },
  hint: { fontSize: 13, color: "#60646c" },
});
