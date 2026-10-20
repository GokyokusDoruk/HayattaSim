import {
  DIFFICULTIES,
  type Difficulty,
  GROUP_TASK_MAX_MEMBERS,
  type TaskCategory,
} from "@hayattasim/shared";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { authClient } from "@/auth/auth-context";
import { CardBackground } from "@/backgrounds/card-background";
import { Screen } from "@/layout/screen";
import { useGroupTaskEvents } from "@/realtime/realtime-context";
import { Chips } from "@/ui/chips";
import { Button, FormError } from "@/ui/form";

import {
  createGroupTask,
  fetchGroupTasks,
  type GroupFriend,
  type GroupLobby,
  groupTaskAction,
  type GroupTaskErrorKey,
  groupTaskErrorKey,
  type GroupTasksOverview,
  type GroupTemplate,
} from "./group-tasks-client";
import { duration, durationKey, taskColors } from "./task-model";
import { Amounts, useTitle } from "./task-text";

const SIZES = Array.from({ length: GROUP_TASK_MAX_MEMBERS - 1 }, (_, i) => String(i + 2));

/** Arkadaş bu taska davet edilemiyorsa nedeni. */
function blocker(friend: GroupFriend, template: GroupTemplate | null) {
  if (friend.busy) return friend.busy;
  if (template && friend.stage && !template.stages.includes(friend.stage)) return "STAGE";
  return null;
}

/**
 * Grup taskı sayfası (game-rules §10, OD-20, T25): kural notu, gelen davetler (kabul / reddet),
 * hazırlanan grup taskı (üyeler, ortak şans, vazgeç) ya da yeni grup taskı formu (zorluk, task,
 * kişi sayısı, boş slotu olan arkadaşlar). Davet gelince, task başlayınca ya da iptal olunca yenilenir.
 */
export function GroupTaskPanel() {
  const { t } = useTranslation();
  const router = useRouter();
  const title = useTitle();
  const [data, setData] = useState<GroupTasksOverview | null>(null);
  const [error, setError] = useState<GroupTaskErrorKey | null>(null);
  const [busy, setBusy] = useState(false);
  const [difficulty, setDifficulty] = useState<Difficulty>("easy");
  const [templateId, setTemplateId] = useState<string | null>(null);
  const [size, setSize] = useState("2");
  const [picked, setPicked] = useState<string[]>([]);
  const [confirming, setConfirming] = useState(false);

  const load = useCallback(async (keepError = false) => {
    try {
      setData(await fetchGroupTasks(authClient));
      if (!keepError) setError(null);
    } catch (err) {
      setError(groupTaskErrorKey(err));
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );
  useGroupTaskEvents(() => void load(true));

  const run = async (call: () => Promise<GroupTasksOverview>) => {
    setBusy(true);
    setError(null);
    setConfirming(false);
    try {
      setData(await call());
    } catch (err) {
      setError(groupTaskErrorKey(err));
      void load(true);
    } finally {
      setBusy(false);
    }
  };

  const errorText = error ? <FormError>{t(`groupTasks.errors.${error}`)}</FormError> : null;
  if (!data) return <Screen>{errorText}</Screen>;

  const template = data.templates.find((tpl) => tpl.templateId === templateId) ?? null;
  const invites = Number(size) - 1;
  const toggle = (playerId: string) =>
    setPicked((list) =>
      list.includes(playerId)
        ? list.filter((id) => id !== playerId)
        : list.length < invites
          ? [...list, playerId]
          : list,
    );
  const invite = () => {
    if (!templateId || picked.length !== invites) {
      setError("VALIDATION_FAILED");
      return;
    }
    void run(async () => {
      const next = await createGroupTask(authClient, templateId, picked);
      setPicked([]);
      setTemplateId(null);
      return next;
    });
  };
  const templates = data.templates.filter((tpl) => tpl.difficulty === difficulty);
  const slotsFull = data.slots.used >= data.slots.total;

  return (
    <Screen>
      <View style={styles.back}>
        <Button
          testID="group-back"
          title={`← ${t("common.back")}`}
          variant="secondary"
          // Sayfa doğrudan açıldıysa (yenileme, bağlantı) geri gidilecek yığın olmayabilir.
          onPress={() => (router.canGoBack() ? router.back() : router.replace("/tasks"))}
        />
      </View>
      <View testID="group-rule" style={[styles.card, styles.note]}>
        <Text style={styles.body}>{t("groupTasks.rule")}</Text>
        <Text style={styles.strong}>
          {t("tasks.slots", { used: data.slots.used, total: data.slots.total })}
        </Text>
      </View>

      <View testID="group-invites" style={styles.card}>
        <Text style={styles.cardTitle}>{t("groupTasks.invites")}</Text>
        {data.invites.length === 0 ? (
          <Text style={styles.muted}>{t("groupTasks.noInvites")}</Text>
        ) : null}
        {data.invites.map((inv) => (
          <View key={inv.id} style={styles.row}>
            <Text style={styles.body}>
              {t("groupTasks.inviteLine", {
                name: inv.fromName,
                title: title(inv.title),
                joined: inv.joined,
                size: inv.size,
              })}
            </Text>
            <Text style={styles.muted}>
              {t(`difficulties.${inv.difficulty}`)} ·{" "}
              {inv.categories.map((c) => t(`categories.${c}`)).join(" + ")}
            </Text>
            {inv.others.length > 0 ? (
              <Text style={styles.muted}>
                {t("groupTasks.inviteOthers", { names: inv.others.join(", ") })}
              </Text>
            ) : null}
            <Text style={styles.muted}>{t("groupTasks.declineHint")}</Text>
            <View style={styles.buttons}>
              <Button
                testID={`group-join-${inv.fromName}`}
                title={t("groupTasks.join")}
                busy={busy}
                onPress={() => void run(() => groupTaskAction(authClient, inv.id, "join"))}
              />
              <Button
                testID={`group-decline-${inv.fromName}`}
                title={t("groupTasks.decline")}
                variant="secondary"
                busy={busy}
                onPress={() => void run(() => groupTaskAction(authClient, inv.id, "decline"))}
              />
            </View>
          </View>
        ))}
      </View>

      {data.lobby ? (
        <Lobby
          lobby={data.lobby}
          busy={busy}
          confirming={confirming}
          onLeave={() =>
            confirming
              ? void run(() => groupTaskAction(authClient, data.lobby!.id, "leave"))
              : setConfirming(true)
          }
        />
      ) : (
        <View testID="group-create" style={styles.card}>
          <Text style={styles.cardTitle}>{t("groupTasks.create")}</Text>
          {data.inGroupTask ? (
            <Text testID="group-busy" style={styles.muted}>
              {t("groupTasks.inGroupTask")}
            </Text>
          ) : slotsFull ? (
            <Text testID="group-busy" style={styles.muted}>
              {t("groupTasks.noFreeSlot")}
            </Text>
          ) : data.friends.length === 0 ? (
            <Text style={styles.muted}>{t("groupTasks.noFriends")}</Text>
          ) : (
            <>
              <Text style={styles.label}>{t("tasks.difficulty")}</Text>
              <Chips
                values={DIFFICULTIES}
                selected={difficulty}
                label={(d) => t(`difficulties.${d}`)}
                testPrefix="group-difficulty"
                onSelect={(d) => {
                  setDifficulty(d);
                  setTemplateId(null);
                }}
              />
              <Text style={styles.label}>{t("groupTasks.pickTemplate")}</Text>
              {templates.map((tpl) => {
                const active = tpl.templateId === templateId;
                const colors = taskColors({ ...tpl, group: true });
                return (
                  <Pressable
                    key={tpl.templateId}
                    testID={`group-template-${tpl.templateId}`}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: active }}
                    onPress={() => {
                      setTemplateId(tpl.templateId);
                      setPicked([]);
                    }}
                    style={[
                      styles.template,
                      { backgroundColor: colors.background, borderColor: colors.border },
                      active && styles.templateActive,
                    ]}
                  >
                    <CardBackground
                      category={tpl.categories[0] as TaskCategory}
                      seed={tpl.templateId}
                      color={colors.background}
                    />
                    <Text style={styles.commonBadge}>{t("tasks.rarity.common")}</Text>
                    <Text style={styles.strong}>{title(tpl.title)}</Text>
                    <Text style={styles.muted}>
                      {tpl.categories.map((c) => t(`categories.${c}`)).join(" + ")} ·{" "}
                      {t(durationKey(duration(tpl.durationMs)), duration(tpl.durationMs))}
                    </Text>
                    <Text style={styles.muted}>
                      {t("groupTasks.soloSuccess", { pct: tpl.successPct })}
                    </Text>
                    <Text style={styles.sub}>{t("tasks.gains")}</Text>
                    <Amounts amounts={tpl.rewards} />
                    <Text style={styles.sub}>{t("tasks.losses")}</Text>
                    <Amounts
                      amounts={Object.fromEntries(
                        Object.entries(tpl.losses).map(([k, v]) => [k, -(v ?? 0)]),
                      )}
                    />
                  </Pressable>
                );
              })}
              {template ? (
                <>
                  <Text style={styles.label}>{t("groupTasks.pickSize")}</Text>
                  <Chips
                    values={SIZES}
                    selected={size}
                    label={(n) => t("groupTasks.size", { count: Number(n) })}
                    testPrefix="group-size"
                    onSelect={(n) => {
                      setSize(n);
                      setPicked([]);
                    }}
                  />
                  <Text style={styles.label}>
                    {t("groupTasks.pickFriends", { picked: picked.length, count: invites })}
                  </Text>
                  <View style={styles.buttons}>
                    {data.friends.map((f) => {
                      const why = blocker(f, template);
                      const active = picked.includes(f.playerId);
                      return (
                        <Pressable
                          key={f.playerId}
                          testID={`group-friend-${f.name}`}
                          accessibilityRole="checkbox"
                          accessibilityState={{ checked: active, disabled: why !== null }}
                          disabled={why !== null}
                          onPress={() => toggle(f.playerId)}
                          style={[
                            styles.chip,
                            active && styles.chipActive,
                            why !== null && styles.chipDisabled,
                          ]}
                        >
                          <Text style={[styles.chipText, active && styles.chipTextActive]}>
                            {why ? t(`groupTasks.busy.${why}`, { name: f.name }) : f.name}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                  <View style={styles.buttons}>
                    <Button
                      testID="group-invite"
                      title={t("groupTasks.invite")}
                      busy={busy}
                      onPress={invite}
                    />
                  </View>
                </>
              ) : null}
            </>
          )}
        </View>
      )}
      {errorText}
    </Screen>
  );
}

function Lobby({
  lobby,
  busy,
  confirming,
  onLeave,
}: {
  lobby: GroupLobby;
  busy: boolean;
  confirming: boolean;
  onLeave(): void;
}) {
  const { t } = useTranslation();
  const title = useTitle();
  const { preview } = lobby;
  const colors = taskColors({ ...lobby, group: true });
  return (
    <View
      testID="group-lobby"
      style={[styles.card, { backgroundColor: colors.background, borderColor: colors.border }]}
    >
      <CardBackground
        category={lobby.categories[0] as TaskCategory}
        seed={lobby.templateId}
        color={colors.background}
      />
      <Text style={styles.cardTitle}>{t("groupTasks.lobby")}</Text>
      <Text style={styles.commonBadge}>{t("tasks.rarity.common")}</Text>
      <Text style={styles.strong}>{title(lobby.title)}</Text>
      <Text style={styles.muted}>
        {t(`difficulties.${lobby.difficulty}`)} ·{" "}
        {lobby.categories.map((c) => t(`categories.${c}`)).join(" + ")} ·{" "}
        {t(durationKey(duration(preview.durationMs)), duration(preview.durationMs))}
      </Text>
      <Text style={styles.muted}>{t("groupTasks.creatorLine", { name: lobby.creatorName })}</Text>
      {lobby.members.map((m) => (
        <Text key={m.playerId} testID={`group-member-${m.name}`} style={styles.body}>
          {m.name}
          {m.isCreator ? ` (${t("groupTasks.creator")})` : ""}: {t(`groupTasks.status.${m.status}`)}
        </Text>
      ))}
      <Text testID="group-shared" style={styles.strong}>
        {t("groupTasks.shared", {
          pct: preview.successPct,
          skill: preview.skillBonusPct,
        })}
      </Text>
      <Text style={styles.sub}>{t("groupTasks.yours")}</Text>
      <Amounts amounts={preview.rewards} />
      <Amounts
        amounts={Object.fromEntries(Object.entries(preview.losses).map(([k, v]) => [k, -(v ?? 0)]))}
      />
      <Text style={styles.muted}>{t("groupTasks.waitAll")}</Text>
      <View style={styles.buttons}>
        <Button
          testID="group-leave"
          title={confirming ? t("groupTasks.sure") : t("groupTasks.cancel")}
          variant="secondary"
          busy={busy}
          onPress={onLeave}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  commonBadge: { fontSize: 13, fontWeight: "800", color: "#60646c" },
  back: { alignSelf: "flex-start" },
  card: {
    padding: 16,
    borderRadius: 12,
    backgroundColor: "#ffffff",
    borderWidth: 1,
    borderColor: "#e0e1e6",
    gap: 10,
  },
  note: { backgroundColor: "#eaf2fe", borderColor: "#9db7f5" },
  cardTitle: { fontSize: 18, fontWeight: "600", color: "#11181c" },
  label: { fontSize: 15, fontWeight: "600", color: "#11181c", marginTop: 4 },
  body: { fontSize: 15, color: "#3c3f45" },
  strong: { fontSize: 15, fontWeight: "600", color: "#11181c" },
  muted: { fontSize: 14, color: "#60646c" },
  sub: { fontSize: 13, fontWeight: "600", color: "#60646c", marginTop: 4 },
  row: { gap: 6, paddingVertical: 4 },
  buttons: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  template: { gap: 4, padding: 12, borderRadius: 12, borderWidth: 2 },
  templateActive: { borderColor: "#11181c", borderWidth: 3 },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: "#d0d1d8",
    backgroundColor: "#ffffff",
  },
  chipActive: { backgroundColor: "#11181c", borderColor: "#11181c" },
  chipDisabled: { opacity: 0.5 },
  chipText: { fontSize: 15, color: "#11181c" },
  chipTextActive: { color: "#ffffff", fontWeight: "600" },
});
