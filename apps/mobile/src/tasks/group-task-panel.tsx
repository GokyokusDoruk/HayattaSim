import { DIFFICULTIES, type Difficulty } from "@hayattasim/shared";
import { useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { authClient } from "@/auth/auth-context";
import { Screen } from "@/layout/screen";
import { useGroupTaskInvite } from "@/realtime/realtime-context";
import { fetchFriends, type FriendPlayer } from "@/social/friends-client";
import { Chips } from "@/ui/chips";
import { Button, FormError } from "@/ui/form";

import {
  createGroupTask,
  fetchGroupTasks,
  type GroupLobby,
  groupTaskAction,
  type GroupTaskErrorKey,
  groupTaskErrorKey,
  type GroupTasksOverview,
} from "./group-tasks-client";
import { DIFFICULTY_COLORS, duration } from "./task-model";
import { Amounts, useTitle } from "./task-text";

/** Grup taskında en fazla 3 arkadaş davet edilir (kendisiyle 4 kişi). */
const MAX_INVITES = 3;

/**
 * Grup taskı sayfası (game-rules §10, OD-20): kural notu, gelen davetler (katıl / reddet),
 * hazırlanan grup taskı (üyeler, ortak şans, başlat / ayrıl) ya da yeni grup taskı formu (zorluk,
 * şablon, en fazla 3 arkadaş). Davet gelince sayfa yenilenir.
 */
export function GroupTaskPanel() {
  const { t } = useTranslation();
  const title = useTitle();
  const [data, setData] = useState<GroupTasksOverview | null>(null);
  const [friends, setFriends] = useState<FriendPlayer[]>([]);
  const [error, setError] = useState<GroupTaskErrorKey | null>(null);
  const [busy, setBusy] = useState(false);
  const [difficulty, setDifficulty] = useState<Difficulty>("easy");
  const [templateId, setTemplateId] = useState<string | null>(null);
  const [picked, setPicked] = useState<string[]>([]);
  const [confirming, setConfirming] = useState(false);

  const load = useCallback(async (keepError = false) => {
    try {
      const [overview, f] = await Promise.all([
        fetchGroupTasks(authClient),
        fetchFriends(authClient),
      ]);
      setData(overview);
      setFriends(f.friends.filter((p) => p.activeThisSeason));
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
  useGroupTaskInvite(() => void load(true));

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

  const toggle = (playerId: string) =>
    setPicked((list) =>
      list.includes(playerId)
        ? list.filter((id) => id !== playerId)
        : list.length < MAX_INVITES
          ? [...list, playerId]
          : list,
    );
  const invite = () => {
    if (!templateId || picked.length === 0) {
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

  return (
    <Screen>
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
              })}
            </Text>
            <Text style={styles.muted}>
              {t(`difficulties.${inv.difficulty}`)} ·{" "}
              {inv.categories.map((c) => t(`categories.${c}`)).join(" + ")}
            </Text>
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
          onStart={() => void run(() => groupTaskAction(authClient, data.lobby!.id, "start"))}
          onLeave={() =>
            confirming
              ? void run(() => groupTaskAction(authClient, data.lobby!.id, "leave"))
              : setConfirming(true)
          }
        />
      ) : (
        <View testID="group-create" style={styles.card}>
          <Text style={styles.cardTitle}>{t("groupTasks.create")}</Text>
          {friends.length === 0 ? (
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
                const colors = DIFFICULTY_COLORS[tpl.difficulty];
                return (
                  <Pressable
                    key={tpl.templateId}
                    testID={`group-template-${tpl.templateId}`}
                    accessibilityRole="radio"
                    accessibilityState={{ selected: active }}
                    onPress={() => setTemplateId(tpl.templateId)}
                    style={[
                      styles.template,
                      { backgroundColor: colors.background, borderColor: colors.border },
                      active && styles.templateActive,
                    ]}
                  >
                    <Text style={styles.strong}>{title(tpl.title)}</Text>
                    <Text style={styles.muted}>
                      {tpl.categories.map((c) => t(`categories.${c}`)).join(" + ")} ·{" "}
                      {t("tasks.duration", duration(tpl.durationMs))}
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
              <Text style={styles.label}>{t("groupTasks.pickFriends")}</Text>
              <View style={styles.buttons}>
                {friends.map((f) => {
                  const active = picked.includes(f.playerId);
                  return (
                    <Pressable
                      key={f.playerId}
                      testID={`group-friend-${f.name}`}
                      accessibilityRole="checkbox"
                      accessibilityState={{ checked: active }}
                      onPress={() => toggle(f.playerId)}
                      style={[styles.chip, active && styles.chipActive]}
                    >
                      <Text style={[styles.chipText, active && styles.chipTextActive]}>
                        {f.name}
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
  onStart,
  onLeave,
}: {
  lobby: GroupLobby;
  busy: boolean;
  confirming: boolean;
  onStart(): void;
  onLeave(): void;
}) {
  const { t } = useTranslation();
  const title = useTitle();
  const { preview } = lobby;
  return (
    <View testID="group-lobby" style={styles.card}>
      <Text style={styles.cardTitle}>{t("groupTasks.lobby")}</Text>
      <Text style={styles.strong}>{title(lobby.title)}</Text>
      <Text style={styles.muted}>
        {t(`difficulties.${lobby.difficulty}`)} ·{" "}
        {lobby.categories.map((c) => t(`categories.${c}`)).join(" + ")} ·{" "}
        {t("tasks.duration", duration(preview.durationMs))}
      </Text>
      <Text style={styles.muted}>{t("groupTasks.leaderLine", { name: lobby.leaderName })}</Text>
      {lobby.members.map((m) => (
        <Text key={m.playerId} testID={`group-member-${m.name}`} style={styles.body}>
          {m.name}
          {m.isLeader ? ` (${t("groupTasks.leader")})` : ""}: {t(`groupTasks.status.${m.status}`)}
        </Text>
      ))}
      <Text testID="group-shared" style={styles.strong}>
        {t("groupTasks.shared", {
          pct: preview.successPct,
          skill: preview.skillBonusPct,
          harmony: preview.harmonyPct,
          bonus: preview.harmonyBonusPct,
        })}
      </Text>
      <Text style={styles.sub}>{t("groupTasks.yours")}</Text>
      <Amounts amounts={preview.rewards} />
      <Amounts
        amounts={Object.fromEntries(Object.entries(preview.losses).map(([k, v]) => [k, -(v ?? 0)]))}
      />
      <Text style={styles.muted}>
        {lobby.isLeader
          ? t("groupTasks.startHint")
          : t("groupTasks.waitLeader", { name: lobby.leaderName })}
      </Text>
      <View style={styles.buttons}>
        {lobby.isLeader ? (
          <Button
            testID="group-start"
            title={t("groupTasks.start")}
            busy={busy}
            onPress={onStart}
          />
        ) : null}
        <Button
          testID="group-leave"
          title={
            confirming
              ? t("groupTasks.sure")
              : lobby.isLeader
                ? t("groupTasks.cancel")
                : t("groupTasks.leave")
          }
          variant="secondary"
          busy={busy}
          onPress={onLeave}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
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
  chipText: { fontSize: 15, color: "#11181c" },
  chipTextActive: { color: "#ffffff", fontWeight: "600" },
});
