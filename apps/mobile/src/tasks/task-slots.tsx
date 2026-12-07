import { lifeStatus } from "@hayattasim/game-engine";
import {
  type AccessoryDef,
  accessoryById,
  type Gender,
  type LifeStage,
  nextTaskSlotPrice,
  type SkinTone,
  speedUpCost,
  type TaskCategory,
} from "@hayattasim/shared";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Animated, Platform, Pressable, StyleSheet, Text, View } from "react-native";

import { useAccessories } from "@/accessories/use-accessories";
import { authClient } from "@/auth/auth-context";
import { Character3D } from "@/character/character-3d";
import { useCharacter } from "@/character/character-context";
import { ACTION_BY_CATEGORY } from "@/character/pose";
import { CardBackground } from "@/backgrounds/card-background";
import { useQuests } from "@/quests/quests-context";
import { useGroupTaskEvents, useTaskFinished } from "@/realtime/realtime-context";
import { Dialog } from "@/ui/dialog";
import { Button, FormError } from "@/ui/form";

import {
  KIND_BACKGROUNDS,
  progressPercent,
  rarityGlow,
  RESULT_COLORS,
  remaining,
  slotState,
  taskColors,
} from "./task-model";
import { SmoothFill } from "./smooth-fill";
import { Amounts, useTitle } from "./task-text";
import { usePurchase } from "@/coins/use-purchase";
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
  const { state: characterState } = useCharacter();
  const accessories = useAccessories();
  const actor = useMemo<Actor | null>(() => {
    if (characterState.status !== "ready") return null;
    const character = characterState.character;
    const worn = Object.values(accessories.view?.equipped ?? {}).flatMap((id) => {
      const def = id ? accessoryById(id) : undefined;
      return def ? [def] : [];
    });
    return {
      gender: character.gender,
      skinTone: character.skinTone,
      stage: lifeStatus(character.birthDate, new Date()).stage,
      worn,
    };
  }, [characterState, accessories.view]);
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
    ? speedUpCost(new Date(askingRun.endsAt).getTime() - now.getTime())
    : null;
  const notEnough = askingCost !== null && (coins ?? 0) < askingCost;

  const slotPrice = nextTaskSlotPrice(slots.total);
  const purchase = usePurchase({
    kind: "taskSlot",
    price: slotPrice,
    coins,
    slot: slots.total + 1,
    onBought: (overview) => {
      onCoins(overview.coins);
      void load();
    },
  });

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
          actor={actor}
          now={now}
          busy={busy === run.id}
          onCollect={() => void collect(run)}
          onTap={() => {
            setError(null);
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
          onPress={purchase.press}
          style={styles.locked}
        >
          <Text style={styles.emptyText}>{t("tasks.lockedSlot", { n: slots.total + 1 })}</Text>
          <Text style={styles.hint}>{t("tasks.lockedSlotPrice", { price: slotPrice })}</Text>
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
      {purchase.dialog}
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
              {t("tasks.speedUpAsk", { cost: askingCost ?? 0 })}{" "}
              {t("tasks.speedUpConfirm", { coins: coins ?? 0 })}
            </Text>
            <Button
              testID="task-speed-up-yes"
              title={t("tasks.speedUpYes")}
              busy={askingRun ? busy === askingRun.id : false}
              onPress={() => {
                if (notEnough) {
                  // Coini yetmiyorsa Kasa açılır; orada coin satın alma yeri gösterilir.
                  setAsking(null);
                  router.push({ pathname: "/coins", params: { short: "1" } });
                } else if (askingRun) void speedUp(askingRun);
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

/** İşi yapan karakter: görünüm ve giydikleri (iş kartında animasyonla çalışır). */
interface Actor {
  gender: Gender;
  skinTone: SkinTone;
  stage: LifeStage;
  worn: AccessoryDef[];
}

function Slot({
  run,
  actor,
  now,
  busy,
  onCollect,
  onTap,
}: {
  run: TaskRun;
  actor: Actor | null;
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
  // Süre geçtikçe kartın soldan sağa gri dolgusu uzar; task bitince kart sonuç rengine (yeşil ya da
  // kırmızı) döner (Doruk, T42).
  const percent = state === "running" || state === "waiting" ? progressPercent(run, now) : 100;
  const body = (
    <>
      <CardBackground
        category={run.categories[0] as TaskCategory}
        seed={run.templateId}
        color={colors.background}
        radius={12}
      />
      <SmoothFill
        testID="task-progress"
        accessibilityLabel={`${percent}%`}
        run={run}
        active={state === "running"}
        style={[
          styles.progress,
          {
            backgroundColor:
              state === "running" || state === "waiting" ? PROGRESS_GREY : "transparent",
          },
        ]}
      />
      {state === "succeeded" || state === "failed" ? <FinishedBlink color={colors.border} /> : null}
      {state === "running" && actor ? (
        <View testID="task-stage" pointerEvents="none" style={styles.stage}>
          <Character3D
            gender={actor.gender}
            skinTone={actor.skinTone}
            stage={actor.stage}
            worn={actor.worn}
            action={ACTION_BY_CATEGORY[run.categories[0] as TaskCategory]}
            height={136}
          />
        </View>
      ) : (state === "succeeded" || state === "failed") && actor ? (
        // Biten işte karakter sonuca göre güler ya da üzülür.
        <View testID={`task-face-${state}`} pointerEvents="none" style={styles.stage}>
          <Character3D
            gender={actor.gender}
            skinTone={actor.skinTone}
            stage={actor.stage}
            worn={actor.worn}
            action={state === "succeeded" ? "cheer" : "sulk"}
            expression={state === "succeeded" ? "happy" : "sad"}
            height={136}
          />
        </View>
      ) : null}
      <Text
        testID={`task-rarity-${run.rarity}`}
        style={[
          styles.badge,
          run.rarity === "common" && styles.badgeCommon,
          run.rarity === "legendary" && styles.badgeLegendary,
        ]}
      >
        {run.group ? t("tasks.rarity.common") : t(`tasks.rarity.${run.rarity}`)}
      </Text>
      <Text style={styles.slotTitle}>{title(run.title)}</Text>
      {run.skills ? (
        <Text testID="run-skills" style={styles.meta}>
          {t("tasks.skills", { skills: title(run.skills) })}
        </Text>
      ) : null}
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
          <Pending run={run} />
          <Text style={styles.hint}>{t("tasks.runningTap")}</Text>
        </>
      ) : state === "waiting" ? (
        <>
          <Text style={styles.status}>{t("tasks.waiting")}</Text>
          <Pending run={run} />
        </>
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
  const style = [
    styles.slot,
    { backgroundColor: colors.background, borderColor: colors.border },
    rarityGlow(run.rarity),
    state !== "waiting" && actor ? styles.withStage : null,
  ];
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

/**
 * Biten görev toplanana kadar yanıp söner (Doruk, 2026-12-07): kartın üstünde sonuç renginde
 * (yeşil ya da kırmızı) bir çerçeve ve hafif dolgu belirip kaybolur.
 */
function FinishedBlink({ color }: { color: string }) {
  const blink = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const native = Platform.OS !== "web";
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(blink, { toValue: 1, duration: 600, useNativeDriver: native }),
        Animated.timing(blink, { toValue: 0, duration: 600, useNativeDriver: native }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [blink]);
  return (
    <Animated.View
      testID="task-finished-blink"
      pointerEvents="none"
      style={[
        styles.finishedBlink,
        { borderColor: color, backgroundColor: `${color}2e`, opacity: blink },
      ]}
    />
  );
}

/** Süren işin başarıda kazandıkları ve başarısızlıkta kaybettikleri (başlarken kilitlenen değerler). */
function Pending({ run }: { run: TaskRun }) {
  const { t } = useTranslation();
  return (
    <View testID="task-pending" style={styles.pending}>
      <Text style={styles.hint}>{t("tasks.gains")}</Text>
      <Amounts amounts={run.rewards} />
      <Text style={styles.hint}>{t("tasks.losses")}</Text>
      <Amounts
        amounts={Object.fromEntries(Object.entries(run.losses).map(([k, v]) => [k, -(v ?? 0)]))}
      />
    </View>
  );
}

/** Süren taskın ilerleme dolgusu: kartın renginin üstünde yarı saydam gri. */
const PROGRESS_GREY = "rgba(96, 100, 108, 0.28)";

const styles = StyleSheet.create({
  /** Süren işte karakter animasyonu kartın sağ üstünde durur; yazılar solda kalır. */
  stage: { position: "absolute", right: 8, top: 8, width: 120, zIndex: 2 },
  withStage: { paddingRight: 136, minHeight: 156 },
  error: { fontSize: 14, fontWeight: "600", color: "#b42318" },
  section: { gap: 10 },
  header: { flexDirection: "row", justifyContent: "space-between", alignItems: "baseline" },
  title: { fontSize: 22, fontWeight: "700", color: "#11181c" },
  count: { fontSize: 15, color: "#60646c" },
  slot: { gap: 6, padding: 14, borderRadius: 14, borderWidth: 2, overflow: "hidden" },
  progress: { position: "absolute", top: 0, bottom: 0, left: 0 },
  finishedBlink: {
    position: "absolute",
    top: 0,
    bottom: 0,
    left: 0,
    right: 0,
    borderRadius: 12,
    borderWidth: 4,
  },
  slotTitle: { fontSize: 17, fontWeight: "700", color: "#11181c" },
  badge: { fontSize: 13, fontWeight: "800", color: "#1d4ed8" },
  badgeCommon: { color: "#60646c" },
  badgeLegendary: { color: "#a16207" },
  meta: { fontSize: 14, color: "#3c3f45" },
  status: { fontSize: 16, fontWeight: "600", color: "#11181c" },
  hint: { fontSize: 13, color: "#60646c" },
  pending: { gap: 2 },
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
