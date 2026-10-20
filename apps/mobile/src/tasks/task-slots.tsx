import { nextTaskSlotPrice, speedUpCost } from "@hayattasim/shared";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { authClient } from "@/auth/auth-context";
import { useQuests } from "@/quests/quests-context";
import { useGroupTaskEvents, useTaskFinished } from "@/realtime/realtime-context";
import { Dialog } from "@/ui/dialog";
import { Button, FormError } from "@/ui/form";

import { KIND_BACKGROUNDS, RESULT_COLORS, remaining, slotState, taskColors } from "./task-model";
import { Amounts, useTitle } from "./task-text";
import { buyTaskSlot, type CoinErrorKey, coinErrorKey } from "@/coins/coins-client";
import { fetchGroupTasks } from "./group-tasks-client";
import {
  type ActiveLobby,
  collectTask,
  fetchActive,
  speedUpTask,
  type Slots,
  type TaskErrorKey,
  taskErrorKey,
  type TaskRun,
} from "./tasks-client";
import { useNow } from "./use-now";

/** Sonucu hesaplanmayı bekleyen task varken listeyi bu sıklıkla yeniler. */
const WAITING_POLL_MS = 5000;
/** Liste okunamayınca bu kadar sonra yeniden denenir. */
const RETRY_MS = 3000;

/**
 * Ana ekrandaki task slotları (game-rules §8): süren tasklar geri sayımla, biten tasklar sonucu
 * ve "Topla" düğmesiyle görünür. Puanlar ancak Topla'ya basınca eklenir ya da düşer (Doruk, T16).
 * Süren (grup dışı) task coinle onaylanarak hemen bitirilebilir (T26).
 */
export function TaskSlots({
  coins,
  onCoins,
  onActivity,
}: {
  /** Coin bakiyesi (hızlandırma onayında gösterilir). */
  coins: number | null;
  onCoins(coins: number): void;
  /** Task toplanınca (görevler yenilensin). */
  onActivity?: () => void;
}) {
  const { t } = useTranslation();
  const router = useRouter();
  const { refresh: refreshQuests } = useQuests();
  const title = useTitle();
  const now = useNow();
  const [runs, setRuns] = useState<TaskRun[] | null>(null);
  const [lobby, setLobby] = useState<ActiveLobby | null>(null);
  const [invites, setInvites] = useState(0);
  const [slots, setSlots] = useState<Slots>({ used: 0, total: 3 });
  const [error, setError] = useState<TaskErrorKey | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [asking, setAsking] = useState<string | null>(null);
  const [noCoins, setNoCoins] = useState(false);
  const [buying, setBuying] = useState<"ask" | "busy" | null>(null);
  const [buyError, setBuyError] = useState<CoinErrorKey | null>(null);

  const loaded = useRef(false);
  const retry = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const load = useCallback(async () => {
    try {
      const [res, groups] = await Promise.all([
        fetchActive(authClient),
        fetchGroupTasks(authClient).catch(() => null),
      ]);
      loaded.current = true;
      setRuns(res.runs);
      setLobby(res.lobby);
      setSlots(res.slots);
      setInvites(groups?.invites.length ?? 0);
      setError(null);
    } catch (err) {
      // Liste bir an okunamazsa ekran bozulmasın: son bilinen liste kalır, sessizce yeniden denenir.
      // Hiç yüklenememişse hata gösterilir (ve yine yeniden denenir).
      if (!loaded.current) setError(taskErrorKey(err));
      clearTimeout(retry.current);
      retry.current = setTimeout(() => void load(), RETRY_MS);
    }
  }, []);

  useEffect(() => () => clearTimeout(retry.current), []);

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
      onActivity?.();
      void refreshQuests();
    } catch (err) {
      setError(taskErrorKey(err));
      void load();
    } finally {
      setBusy(null);
    }
  };

  const speedUp = async (run: TaskRun) => {
    setBusy(run.id);
    setError(null);
    try {
      const res = await speedUpTask(authClient, run.id);
      setRuns((list) => list?.map((r) => (r.id === run.id ? res.run : r)) ?? null);
      setSlots(res.slots);
      onCoins(res.coins);
      setAsking(null);
    } catch (err) {
      setAsking(null);
      setError(taskErrorKey(err));
      void load();
    } finally {
      setBusy(null);
    }
  };

  const askingRun = runs?.find((run) => run.id === asking) ?? null;
  const askingCost = askingRun
    ? speedUpCost(
        new Date(askingRun.endsAt).getTime() - now.getTime(),
        new Date(askingRun.endsAt).getTime() - new Date(askingRun.startedAt).getTime(),
      )
    : null;
  const notEnough = askingCost !== null && (coins ?? 0) < askingCost;

  const slotPrice = nextTaskSlotPrice(slots.total);
  const canBuy = slotPrice !== null && (coins ?? 0) >= slotPrice;
  const buySlot = async () => {
    setBuying("busy");
    setBuyError(null);
    try {
      const res = await buyTaskSlot(authClient);
      onCoins(res.coins);
      setBuying(null);
      await load();
    } catch (err) {
      setBuyError(coinErrorKey(err));
      setBuying("ask");
    }
  };

  const empty = Math.max(0, slots.total - (runs?.length ?? 0) - (lobby ? 1 : 0));
  return (
    <View testID="task-slots" style={styles.section}>
      <View style={styles.header}>
        <Text style={styles.title} accessibilityRole="header">
          {t("tasks.title")}
        </Text>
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
          onTap={() => {
            setError(null);
            setNoCoins(false);
            setAsking(run.id);
          }}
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
            <Pressable
              key={`empty-${i}`}
              testID="task-empty-slot"
              accessibilityRole="button"
              onPress={() => router.push("/new-task")}
              style={styles.empty}
            >
              <Text style={styles.emptyText}>{t("tasks.emptySlot")}</Text>
              <Text style={styles.hint}>{t("tasks.emptySlotTap")}</Text>
            </Pressable>
          ))
        : null}
      {runs && slotPrice !== null ? (
        <Pressable
          testID="task-buy-slot"
          accessibilityRole="button"
          accessibilityState={{ disabled: !canBuy }}
          onPress={() => {
            if (!canBuy) return;
            setBuyError(null);
            setBuying("ask");
          }}
          style={[styles.locked, !canBuy && styles.lockedOff]}
        >
          <Text style={styles.emptyText}>{t("tasks.lockedSlot", { n: slots.total + 1 })}</Text>
          <Text style={styles.hint}>
            {canBuy
              ? t("tasks.lockedSlotPrice", { price: slotPrice })
              : t("tasks.lockedSlotNoCoins", { price: slotPrice, coins: coins ?? 0 })}
          </Text>
        </Pressable>
      ) : null}
      {runs && empty === 0 ? <Text style={styles.hint}>{t("tasks.slotsFull")}</Text> : null}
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
      <Dialog
        visible={buying !== null}
        title={t("tasks.buySlotTitle")}
        testID="task-buy-slot-dialog"
        onClose={() => buying === "ask" && setBuying(null)}
      >
        <Text style={styles.meta}>
          {t("tasks.buySlotAsk", { price: slotPrice ?? 0, coins: coins ?? 0 })}
        </Text>
        {buyError ? (
          <Text testID="task-buy-slot-error" style={styles.error}>
            {t(`coins.errors.${buyError}` as const)}
          </Text>
        ) : null}
        <Button
          testID="task-buy-slot-yes"
          title={t("tasks.buySlotYes", { price: slotPrice ?? 0 })}
          busy={buying === "busy"}
          onPress={() => void buySlot()}
        />
        <Button
          testID="task-buy-slot-no"
          title={t("tasks.speedUpNo")}
          variant="secondary"
          onPress={() => setBuying(null)}
        />
      </Dialog>
      <Dialog
        visible={askingRun !== null}
        title={t("tasks.speedUpTitle")}
        testID="task-speed-up-dialog"
        onClose={() => setAsking(null)}
      >
        {askingRun && askingCost === null ? (
          <>
            <Text style={styles.meta}>
              {askingRun.group ? t("tasks.speedUpGroup") : t("tasks.speedUpUnderHour")}
            </Text>
            <Button
              testID="task-speed-up-ok"
              title={t("tasks.speedUpOk")}
              onPress={() => setAsking(null)}
            />
          </>
        ) : (
          <>
            <Text style={styles.meta}>
              {t("tasks.speedUpAsk")}{" "}
              {t("tasks.speedUpConfirm", { cost: askingCost ?? 0, coins: coins ?? 0 })}
            </Text>
            {noCoins ? (
              <Text testID="task-speed-up-no-coins" style={styles.error}>
                {t("tasks.speedUpNoCoins")}
              </Text>
            ) : null}
            <Button
              testID="task-speed-up-yes"
              title={t("tasks.speedUpYes")}
              busy={askingRun ? busy === askingRun.id : false}
              onPress={() => {
                if (notEnough) setNoCoins(true);
                else if (askingRun) void speedUp(askingRun);
              }}
            />
            <Button
              testID="task-speed-up-no"
              title={t("tasks.speedUpNo")}
              variant="secondary"
              onPress={() => setAsking(null)}
            />
          </>
        )}
      </Dialog>
    </View>
  );
}

function Slot({
  run,
  now,
  busy,
  onCollect,
  onTap,
}: {
  run: TaskRun;
  now: Date;
  busy: boolean;
  onCollect(): void;
  onTap(): void;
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
  const body = (
    <>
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
        <>
          <Text testID="task-remaining" style={styles.status}>
            {t("tasks.remaining", remaining(run.endsAt, now))}
          </Text>
          <Text style={styles.hint}>{t("tasks.runningTap")}</Text>
        </>
      ) : state === "waiting" ? (
        <Text style={styles.status}>{t("tasks.waiting")}</Text>
      ) : (
        <>
          <Text testID="task-result" style={styles.status}>
            {run.spedUp
              ? t("tasks.spedUp")
              : t(state === "succeeded" ? "tasks.succeeded" : "tasks.failed")}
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
    </>
  );
  const style = [styles.slot, { backgroundColor: colors.background, borderColor: colors.border }];
  // Süren taska dokununca "hemen bitir" penceresi açılır; biten slotta Topla düğmesi vardır.
  return state === "running" ? (
    <Pressable
      testID={`task-run-${state}`}
      accessibilityRole="button"
      onPress={onTap}
      style={style}
    >
      {body}
    </Pressable>
  ) : (
    <View testID={`task-run-${state}`} style={style}>
      {body}
    </View>
  );
}

const styles = StyleSheet.create({
  error: { fontSize: 14, fontWeight: "600", color: "#b42318" },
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
  locked: {
    gap: 4,
    padding: 14,
    borderRadius: 14,
    borderWidth: 2,
    borderColor: "#f0c45a",
    backgroundColor: "#fff8e6",
  },
  lockedOff: { opacity: 0.6, borderStyle: "dashed" },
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
