import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { StyleSheet, Text, View } from "react-native";

import { authClient } from "@/auth/auth-context";
import { useTaskFinished } from "@/realtime/realtime-context";
import { Button, FormError } from "@/ui/form";

import { DIFFICULTY_COLORS, RESULT_COLORS, remaining, slotState } from "./task-model";
import { Amounts, useTitle } from "./task-text";
import {
  collectTask,
  fetchActive,
  type Slots,
  type TaskErrorKey,
  taskErrorKey,
  type TaskRun,
} from "./tasks-client";
import { useNow } from "./use-now";

/** Sonucu hesaplanmayı bekleyen task varken listeyi bu sıklıkla yeniler. */
const WAITING_POLL_MS = 5000;

/**
 * Ana ekrandaki task slotları (game-rules §8): süren tasklar geri sayımla, biten tasklar sonucu
 * ve "Topla" düğmesiyle görünür. Puanlar ancak Topla'ya basınca eklenir ya da düşer (Doruk, T16).
 */
export function TaskSlots() {
  const { t } = useTranslation();
  const router = useRouter();
  const now = useNow();
  const [runs, setRuns] = useState<TaskRun[] | null>(null);
  const [slots, setSlots] = useState<Slots>({ used: 0, total: 3 });
  const [error, setError] = useState<TaskErrorKey | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await fetchActive(authClient);
      setRuns(res.runs);
      setSlots(res.slots);
    } catch (err) {
      setError(taskErrorKey(err));
    }
  }, []);

  // Yeni task ekranından dönünce slotlar yenilenir.
  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  // Task bitti bildirimi gelince sonuç ve Topla hemen görünür.
  useTaskFinished(() => void load());

  const waiting = runs?.some((run) => slotState(run, now) === "waiting") ?? false;
  useEffect(() => {
    if (!waiting) return;
    const id = setInterval(() => void load(), WAITING_POLL_MS);
    return () => clearInterval(id);
  }, [waiting, load]);

  const collect = async (run: TaskRun) => {
    setBusy(run.id);
    setError(null);
    try {
      const res = await collectTask(authClient, run.id);
      setRuns((list) => list?.filter((r) => r.id !== run.id) ?? null);
      setSlots(res.slots);
    } catch (err) {
      setError(taskErrorKey(err));
      void load();
    } finally {
      setBusy(null);
    }
  };

  const empty = Math.max(0, slots.total - (runs?.length ?? 0));
  return (
    <View testID="task-slots" style={styles.section}>
      <View style={styles.header}>
        <Text style={styles.title}>{t("tasks.title")}</Text>
        <Text testID="task-slot-count" style={styles.count}>
          {t("tasks.slots", { used: slots.used, total: slots.total })}
        </Text>
      </View>
      {error ? <FormError>{t(`tasks.errors.${error}`)}</FormError> : null}
      {runs?.map((run) => (
        <Slot
          key={run.id}
          run={run}
          now={now}
          busy={busy === run.id}
          onCollect={() => void collect(run)}
        />
      ))}
      {runs
        ? Array.from({ length: empty }, (_, i) => (
            <View key={`empty-${i}`} style={styles.empty}>
              <Text style={styles.emptyText}>{t("tasks.emptySlot")}</Text>
            </View>
          ))
        : null}
      {runs && empty > 0 ? (
        <Button testID="task-new" title={t("tasks.new")} onPress={() => router.push("/new-task")} />
      ) : runs ? (
        <Text style={styles.hint}>{t("tasks.slotsFull")}</Text>
      ) : null}
    </View>
  );
}

function Slot({
  run,
  now,
  busy,
  onCollect,
}: {
  run: TaskRun;
  now: Date;
  busy: boolean;
  onCollect(): void;
}) {
  const { t } = useTranslation();
  const title = useTitle();
  const state = slotState(run, now);
  const colors =
    state === "succeeded"
      ? RESULT_COLORS.succeeded
      : state === "failed"
        ? RESULT_COLORS.failed
        : DIFFICULTY_COLORS[run.difficulty];
  return (
    <View
      testID={`task-run-${state}`}
      style={[styles.slot, { backgroundColor: colors.background, borderColor: colors.border }]}
    >
      <Text style={styles.slotTitle}>{title(run.title)}</Text>
      <Text style={styles.meta}>
        {t(`difficulties.${run.difficulty}`)} · {t("tasks.success", { pct: run.successPct })}
      </Text>
      {state === "running" ? (
        <Text testID="task-remaining" style={styles.status}>
          {t("tasks.remaining", remaining(run.endsAt, now))}
        </Text>
      ) : state === "waiting" ? (
        <Text style={styles.status}>{t("tasks.waiting")}</Text>
      ) : (
        <>
          <Text testID="task-result" style={styles.status}>
            {t(state === "succeeded" ? "tasks.succeeded" : "tasks.failed")}
          </Text>
          {run.result ? <Amounts testID="task-result-amounts" amounts={run.result} /> : null}
          <Text style={styles.hint}>{t("tasks.collectHint")}</Text>
          <Button
            testID="task-collect"
            title={t("tasks.collect")}
            busy={busy}
            onPress={onCollect}
          />
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: 10 },
  header: { flexDirection: "row", justifyContent: "space-between", alignItems: "baseline" },
  title: { fontSize: 22, fontWeight: "700", color: "#11181c" },
  count: { fontSize: 15, color: "#60646c" },
  slot: { gap: 6, padding: 14, borderRadius: 14, borderWidth: 2 },
  slotTitle: { fontSize: 17, fontWeight: "700", color: "#11181c" },
  meta: { fontSize: 14, color: "#3c3f45" },
  status: { fontSize: 16, fontWeight: "600", color: "#11181c" },
  hint: { fontSize: 13, color: "#60646c" },
  empty: {
    padding: 14,
    borderRadius: 14,
    borderWidth: 2,
    borderStyle: "dashed",
    borderColor: "#d0d1d8",
  },
  emptyText: { fontSize: 15, color: "#8b8d98" },
});
