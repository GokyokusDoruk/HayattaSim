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
import { StyleSheet, Text, View } from "react-native";

import { CardBackground } from "@/backgrounds/card-background";
import { authClient } from "@/auth/auth-context";
import { useCharacter } from "@/character/character-context";
import { Screen } from "@/layout/screen";
import { useLayout } from "@/layout/use-layout";
import { duration, durationKey, rarityGlow, taskColors } from "@/tasks/task-model";
import { DetailedAmounts, DurationDetail, SuccessDetail } from "@/tasks/bonus-breakdown";
import { useTitle } from "@/tasks/task-text";
import {
  fetchActive,
  fetchCandidates,
  startTask,
  type TaskCard,
  type TaskErrorKey,
  taskErrorKey,
} from "@/tasks/tasks-client";
import { authStyles } from "@/ui/auth-styles";
import { Chips } from "@/ui/chips";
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
  /** Bu kategoride süren ya da toplanmamış bir task var: yenisi başlatılamaz (T69). */
  const [categoryBusy, setCategoryBusy] = useState(false);
  /** İşi süren ya da toplanmamış kategoriler: sekmeleri basılamaz (aynı kategoriden tek iş, T69). */
  const [busyCategories, setBusyCategories] = useState<TaskCategory[]>([]);
  const [attempt, setAttempt] = useState(0);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<TaskErrorKey | null>(null);

  const stage =
    character.status === "ready"
      ? lifeStatus(character.character.birthDate, new Date()).stage
      : null;
  const categories = TASK_CATEGORIES.filter((c) => stage && isTaskCategoryOpen(stage, c));

  useEffect(() => {
    let active = true;
    fetchActive(authClient).then(
      // Sunucudaki kuralla aynı: bir işin ana kategorisi (ilk kategorisi) o kategoriyi tutar.
      (res) => active && setBusyCategories(res.runs.flatMap((run) => run.categories.slice(0, 1))),
      () => undefined,
    );
    return () => {
      active = false;
    };
  }, [attempt]);

  // Seçili kategori meşgul çıktıysa seçim kaldırılır.
  useEffect(() => {
    if (category && busyCategories.includes(category)) {
      setCategory(null);
      setCards(null);
    }
  }, [category, busyCategories]);

  useEffect(() => {
    if (!category || !difficulty) return;
    let active = true;
    setCards(null);
    fetchCandidates(authClient, category, difficulty).then(
      (res) => {
        if (!active) return;
        setCards(res.candidates);
        setCategoryBusy(res.categoryBusy);
      },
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
        disabled={busyCategories}
        onSelect={(c) => {
          setError(null);
          setCategory(c);
        }}
      />
      {categories.length > 0 && categories.every((c) => busyCategories.includes(c)) ? (
        <Text testID="task-all-busy" style={authStyles.note}>
          {t("tasks.allCategoriesBusy")}
        </Text>
      ) : busyCategories.some((c) => categories.includes(c)) ? (
        <Text testID="task-category-busy-note" style={authStyles.note}>
          {t("tasks.categoryBusyNote")}
        </Text>
      ) : null}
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
      {cards && categoryBusy ? <FormError>{t("tasks.errors.CATEGORY_BUSY")}</FormError> : null}
      {cards ? (
        <Cards
          cards={cards}
          busy={busy}
          locked={categoryBusy}
          onStart={(card) => void start(card)}
        />
      ) : null}
    </Screen>
  );
}

function Cards({
  cards,
  busy,
  locked,
  onStart,
}: {
  cards: TaskCard[];
  busy: string | null;
  locked: boolean;
  onStart(card: TaskCard): void;
}) {
  const { t } = useTranslation();
  const title = useTitle();
  const { columns, gutter } = useLayout();
  const width = `${100 / Math.min(columns, cards.length)}%` as const;
  return (
    <View style={[styles.grid, { marginHorizontal: -gutter / 2 }]}>
      {cards.map((card) => {
        const colors = taskColors({ ...card, group: false });
        return (
          <View key={card.templateId} style={{ width, padding: gutter / 2 }}>
            <View
              testID={`task-card-${card.difficulty}`}
              style={[
                styles.card,
                { backgroundColor: colors.background, borderColor: colors.border },
                rarityGlow(card.rarity),
              ]}
            >
              <CardBackground
                category={card.categories[0] as TaskCategory}
                seed={card.templateId}
                color={colors.background}
                radius={12}
              />
              <Text
                testID={`task-rarity-${card.rarity}`}
                style={[
                  styles.badge,
                  card.rarity === "common" && styles.badgeCommon,
                  card.rarity === "legendary" && styles.badgeLegendary,
                ]}
              >
                {t(`tasks.rarity.${card.rarity}`)}
              </Text>
              <Text style={styles.cardTitle}>{title(card.title)}</Text>
              {card.skills ? (
                <Text testID="task-skills" style={styles.meta}>
                  {t("tasks.skills", { skills: title(card.skills) })}
                </Text>
              ) : null}
              <Text style={styles.meta}>
                {card.categories.map((c) => t(`categories.${c}`)).join(" + ")}
                {card.mixed ? ` · ${t("tasks.mixed")}` : ""}
              </Text>
              <Text style={styles.meta}>
                {t(durationKey(duration(card.durationMs)), duration(card.durationMs))}
              </Text>
              <DurationDetail card={card} />
              <Text style={styles.meta}>{t("tasks.success", { pct: card.successPct })}</Text>
              <SuccessDetail card={card} />
              <Text style={styles.sub}>{t("tasks.gains")}</Text>
              <DetailedAmounts card={card} side="rewards" />
              <Text style={styles.sub}>{t("tasks.losses")}</Text>
              <DetailedAmounts card={card} side="losses" />
              {card.fitsSeason && !locked ? (
                <Button
                  testID="task-start"
                  title={t("tasks.start")}
                  busy={busy === card.templateId}
                  onPress={() => onStart(card)}
                />
              ) : card.fitsSeason ? null : (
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
  grid: { flexDirection: "row", flexWrap: "wrap" },
  card: { flex: 1, gap: 6, padding: 14, borderRadius: 14, borderWidth: 2 },
  cardTitle: { fontSize: 17, fontWeight: "700", color: "#11181c" },
  meta: { fontSize: 14, color: "#3c3f45" },
  sub: { fontSize: 13, fontWeight: "600", color: "#60646c", marginTop: 4 },
  badge: { alignSelf: "flex-start", fontSize: 13, fontWeight: "800", color: "#1d4ed8" },
  badgeCommon: { color: "#60646c" },
  badgeLegendary: { color: "#a16207" },
  noSeason: { fontSize: 14, fontWeight: "600", color: "#b4232a" },
});
