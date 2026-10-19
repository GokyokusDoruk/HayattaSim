import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { authClient } from "@/auth/auth-context";
import { useGroupTaskEvents, useTaskFinished } from "@/realtime/realtime-context";
import { Button, FormError } from "@/ui/form";

import { KIND_BACKGROUNDS, RESULT_COLORS, remaining, slotState, taskColors } from "./task-model";
import { Amounts, useTitle } from "./task-text";
import { fetchGroupTasks } from "./group-tasks-client";
import {
  type ActiveLobby,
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
  const title = useTitle();
  const now = useNow();
  const [runs, setRuns] = useState<TaskRun[] | null>(null);
  const [lobby, setLobby] = useState<ActiveLobby | null>(null);
  const [invites, setInvites] = useState(0);
  const [slots, setSlots] = useState<Slots>({ used: 0, total: 3 });
  const [error, setError] = useState<TaskErrorKey | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const [res, groups] = await Promise.all([
        fetchActive(authClient),
        fetchGroupTasks(authClient).catch(() => null),
      ]);
      setRuns(res.runs);
      setLobby(res.lobby);
      setSlots(res.slots);
      setInvites(groups?.invites.length ?? 0);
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
  useGroupTaskEvents(() => void load());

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

  const empty = Math.max(0, slots.total - (runs?.length ?? 0) - (lobby ? 1 : 0));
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
      {lobby ? (
        <Pressable
          testID="task-lobby"
          accessibilityRole="button"
          onPress={() => router.push("/group-task")}
          style={styles.lobby}
        >
          <Text style={styles.slotTitle}>
            {t("tasks.lobbyCard", { title: title(lobby.title) })}
          </Text>
          <Text style={styles.meta}>
            {t("tasks.lobbyJoined", { names: lobby.joined.join(", ") })}
          </Text>
        </Pressable>
      ) : null}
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
      {runs ? (
        <Button
          testID="task-group"
          title={
            invites > 0 ? t("groupTasks.openInvites", { count: invites }) : t("groupTasks.open")
          }
          variant="secondary"
          onPress={() => router.push("/group-task")}
        />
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
        : taskColors({ ...run, group: run.group !== null });
  return (
    <View
      testID={`task-run-${state}`}
      style={[styles.slot, { backgroundColor: colors.background, borderColor: colors.border }]}
    >
      <Text style={styles.slotTitle}>{title(run.title)}</Text>
      <Text style={styles.meta}>
        {t(`difficulties.${run.difficulty}`)} · {t("tasks.success", { pct: run.successPct })}
      </Text>
      {run.group ? (
        <Text testID="task-group-members" style={styles.meta}>
          {t("tasks.group", { names: run.group.members.join(", ") })}
        </Text>
      ) : null}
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
  lobby: {
    gap: 6,
    padding: 14,
    borderRadius: 14,
    borderWidth: 2,
    borderStyle: "dashed",
    borderColor: "#8b5a2b",
    backgroundColor: KIND_BACKGROUNDS.group,
  },
});
