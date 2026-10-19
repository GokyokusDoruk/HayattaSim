import { isTaskCategoryOpen, lifeStatus } from "@hayattasim/game-engine";
import {
  DIFFICULTIES,
  type Difficulty,
  TASK_CATEGORIES,
  type TaskCategory,
} from "@hayattasim/shared";
import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { authClient } from "@/auth/auth-context";
import { useCharacter } from "@/character/character-context";
import { Screen } from "@/layout/screen";
import { useLayout } from "@/layout/use-layout";
import { DIFFICULTY_COLORS, duration } from "@/tasks/task-model";
import { Amounts, useTitle } from "@/tasks/task-text";
import {
  fetchCandidates,
  startTask,
  type TaskCard,
  type TaskErrorKey,
  taskErrorKey,
} from "@/tasks/tasks-client";
import { authStyles } from "@/ui/auth-styles";
import { Button, FormError } from "@/ui/form";

/**
 * Yeni task (game-rules §8): oyuncu kategori + zorluk seçer, 3 aday kartı görür (tüm bonuslar
 * hesaplı; Kolay mavi, Orta sarı, Zor kırmızı) ve birini başlatır.
 */
export default function NewTaskScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { state: character } = useCharacter();
  const [category, setCategory] = useState<TaskCategory | null>(null);
  const [difficulty, setDifficulty] = useState<Difficulty | null>(null);
  const [cards, setCards] = useState<TaskCard[] | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<TaskErrorKey | null>(null);

  const stage =
    character.status === "ready"
      ? lifeStatus(character.character.birthDate, new Date()).stage
      : null;
  const categories = TASK_CATEGORIES.filter((c) => stage && isTaskCategoryOpen(stage, c));

  useEffect(() => {
    if (!category || !difficulty) return;
    let active = true;
    setCards(null);
    fetchCandidates(authClient, category, difficulty).then(
      (res) => active && setCards(res.candidates),
      (err: unknown) => active && setError(taskErrorKey(err)),
    );
    return () => {
      active = false;
    };
  }, [category, difficulty, attempt]);

  const start = async (card: TaskCard) => {
    if (!category || !difficulty) return;
    setBusy(card.templateId);
    setError(null);
    try {
      await startTask(authClient, { category, difficulty, templateId: card.templateId });
      router.back();
    } catch (err) {
      const key = taskErrorKey(err);
      setError(key);
      // Aday artık sunulmuyorsa (ör. başka cihazda başlatıldı) yeni adaylar getirilir.
      if (key === "NOT_OFFERED") setAttempt((n) => n + 1);
      setBusy(null);
    }
  };

  return (
    <Screen>
      <Text style={authStyles.note}>{t("tasks.pickIntro")}</Text>
      <Text style={styles.label}>{t("tasks.category")}</Text>
      <Chips
        values={categories}
        selected={category}
        label={(c) => t(`categories.${c}`)}
        testPrefix="task-category"
        onSelect={(c) => {
          setError(null);
          setCategory(c);
        }}
      />
      <Text style={styles.label}>{t("tasks.difficulty")}</Text>
      <Chips
        values={DIFFICULTIES}
        selected={difficulty}
        label={(d) => t(`difficulties.${d}`)}
        testPrefix="task-difficulty"
        onSelect={(d) => {
          setError(null);
          setDifficulty(d);
        }}
      />
      {error ? <FormError>{t(`tasks.errors.${error}`)}</FormError> : null}
      {cards ? <Cards cards={cards} busy={busy} onStart={(card) => void start(card)} /> : null}
    </Screen>
  );
}

function Chips<T extends string>({
  values,
  selected,
  label,
  testPrefix,
  onSelect,
}: {
  values: readonly T[];
  selected: T | null;
  label(value: T): string;
  testPrefix: string;
  onSelect(value: T): void;
}) {
  return (
    <View style={styles.chips} accessibilityRole="radiogroup">
      {values.map((value) => {
        const active = value === selected;
        return (
          <Pressable
            key={value}
            testID={`${testPrefix}-${value}`}
            accessibilityRole="radio"
            accessibilityState={{ selected: active }}
            onPress={() => onSelect(value)}
            style={[styles.chip, active && styles.chipActive]}
          >
            <Text style={[styles.chipText, active && styles.chipTextActive]}>{label(value)}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

function Cards({
  cards,
  busy,
  onStart,
}: {
  cards: TaskCard[];
  busy: string | null;
  onStart(card: TaskCard): void;
}) {
  const { t } = useTranslation();
  const title = useTitle();
  const { columns, gutter } = useLayout();
  const width = `${100 / Math.min(columns, cards.length)}%` as const;
  return (
    <View style={[styles.grid, { marginHorizontal: -gutter / 2 }]}>
      {cards.map((card) => {
        const colors = DIFFICULTY_COLORS[card.difficulty];
        return (
          <View key={card.templateId} style={{ width, padding: gutter / 2 }}>
            <View
              testID={`task-card-${card.difficulty}`}
              style={[
                styles.card,
                { backgroundColor: colors.background, borderColor: colors.border },
              ]}
            >
              <Text style={styles.cardTitle}>{title(card.title)}</Text>
              <Text style={styles.meta}>
                {card.categories.map((c) => t(`categories.${c}`)).join(" + ")}
                {card.mixed ? ` · ${t("tasks.mixed")}` : ""}
              </Text>
              <Text style={styles.meta}>
                {t("tasks.duration", duration(card.durationMs))} ·{" "}
                {t("tasks.success", { pct: card.successPct })}
              </Text>
              <Text style={styles.sub}>{t("tasks.gains")}</Text>
              <Amounts amounts={card.rewards} />
              <Text style={styles.sub}>{t("tasks.losses")}</Text>
              <Amounts
                amounts={Object.fromEntries(
                  Object.entries(card.losses).map(([k, v]) => [k, -(v ?? 0)]),
                )}
              />
              {card.fitsSeason ? (
                <Button
                  testID="task-start"
                  title={t("tasks.start")}
                  busy={busy === card.templateId}
                  onPress={() => onStart(card)}
                />
              ) : (
                <Text style={styles.noSeason}>{t("tasks.noSeason")}</Text>
              )}
            </View>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  label: { fontSize: 15, fontWeight: "600", color: "#11181c" },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: "#d0d1d8",
    backgroundColor: "#ffffff",
  },
  chipActive: { backgroundColor: "#11181c", borderColor: "#11181c" },
  chipText: { fontSize: 15, color: "#11181c" },
  chipTextActive: { color: "#ffffff", fontWeight: "600" },
  grid: { flexDirection: "row", flexWrap: "wrap" },
  card: { flex: 1, gap: 6, padding: 14, borderRadius: 14, borderWidth: 2 },
  cardTitle: { fontSize: 17, fontWeight: "700", color: "#11181c" },
  meta: { fontSize: 14, color: "#3c3f45" },
  sub: { fontSize: 13, fontWeight: "600", color: "#60646c", marginTop: 4 },
  noSeason: { fontSize: 14, fontWeight: "600", color: "#b4232a" },
});
