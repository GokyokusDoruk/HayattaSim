import { useFocusEffect } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Modal, StyleSheet, Text, View } from "react-native";

import { authClient } from "@/auth/auth-context";
import { RESULT_COLORS } from "@/tasks/task-model";
import { Amounts, useTitle } from "@/tasks/task-text";
import { useNow } from "@/tasks/use-now";
import { Button, FormError } from "@/ui/form";

import { useQuests } from "@/quests/quests-context";
import { untilChange } from "./daily-event-model";
import { useSplashDone } from "@/splash/splash-store";
import { useRevealing } from "./reveal-store";
import { usePersonalGate } from "./personal-gate";
import {
  choosePersonalOption,
  collectPersonalEvent,
  fetchPersonalEvent,
  type PersonalErrorKey,
  type PersonalEvent,
  personalErrorKey,
  type PersonalOption,
} from "./events-client";

/**
 * Ana ekrandaki "Bugünün seçimi" (game-rules §9): günde bir durum ve iki seçenek. Seçince sonuç
 * hemen çıkar, puanlar "Topla" ile hesaba geçer; o gün seçilmezse hak gece yarısı yanar.
 * Gece yarısından sonraki ilk açılışta yeni günün eventi bir pencerede karşılar (T20).
 */
export function PersonalEventCard({
  onActivity,
  resultOnly = false,
}: {
  /** Seçim ya da Topla sonrası (görevler yenilensin). */
  onActivity?: () => void;
  /** Ana Sayfa görünümü: yalnızca seçilmiş eventin sonucu gösterilir, karşılama penceresi açılmaz. */
  resultOnly?: boolean;
} = {}) {
  const gate = usePersonalGate();
  const { refresh: refreshQuests } = useQuests();
  const { t } = useTranslation();
  const title = useTitle();
  const now = useNow(30_000);
  const [state, setState] = useState<{ event: PersonalEvent; offsetMs: number } | null>(null);
  const [error, setError] = useState<PersonalErrorKey | null>(null);
  const [busy, setBusy] = useState(false);
  const [welcome, setWelcome] = useState(false);
  const revealing = useRevealing();
  const splashDone = useSplashDone();

  const show = (event: PersonalEvent | null) =>
    setState(event ? { event, offsetMs: new Date(event.serverTime).getTime() - Date.now() } : null);

  const load = useCallback(async () => {
    try {
      const event = await fetchPersonalEvent(authClient);
      show(event);
      // Seçilmemiş event her zaman pencerede açılır: seçmeden başlanamaz (Doruk, 2026-10-20).
      if (!resultOnly && event && !event.result) setWelcome(true);
    } catch {
      // Henüz seçim yapılamıyorsa (ör. meslek seçilmedi) kart gizli kalır; bir an okunamazsa
      // son bilinen kart görünür kalır.
    }
  }, [resultOnly]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const left = state ? untilChange(state.event.endsAt, now, state.offsetMs) : null;
  const expired = left?.ms === 0;
  useEffect(() => {
    if (expired) void load();
  }, [expired, load]);

  if (!state || !left) return null;
  const { event } = state;
  if (resultOnly && !event.result) return null;

  const act = async (call: () => Promise<PersonalEvent>) => {
    setBusy(true);
    setError(null);
    try {
      show(await call());
      gate.refresh();
      onActivity?.();
      void refreshQuests();
    } catch (err) {
      setError(personalErrorKey(err));
      void load();
    } finally {
      setBusy(false);
    }
  };
  const choose = (choice: 0 | 1) => act(() => choosePersonalOption(authClient, event.id, choice));
  const collect = () => act(() => collectPersonalEvent(authClient, event.id));

  const body = (
    <>
      <Text testID="personal-situation" style={styles.situation}>
        {title(event.situation)}
      </Text>
      {event.result ? (
        <ResultView event={event} busy={busy} onCollect={collect} />
      ) : (
        <View style={styles.options}>
          {event.options.map((option, i) => (
            <OptionView
              key={i}
              index={i as 0 | 1}
              option={option}
              disabled={busy}
              onChoose={choose}
            />
          ))}
        </View>
      )}
      {error ? <FormError>{t(`personalEvent.errors.${error}`)}</FormError> : null}
    </>
  );
  return (
    <View testID={resultOnly ? "personal-event-home" : "personal-event"} style={styles.card}>
      <Text style={styles.title} accessibilityRole="header">
        {t("personalEvent.title")}
      </Text>
      {welcome ? null : body}
      <Text style={styles.hint}>{t("personalEvent.hint", { h: left.h, m: left.m })}</Text>
      <Modal
        visible={welcome && !revealing && splashDone}
        transparent
        animationType="fade"
        onRequestClose={() => {
          if (event.result) setWelcome(false);
        }}
      >
        <View style={styles.backdrop}>
          <View testID="personal-welcome" style={[styles.card, styles.welcome]}>
            <Text style={styles.title} accessibilityRole="header">
              {t("personalEvent.welcomeTitle")}
            </Text>
            {body}
            {event.result ? (
              <View style={styles.action}>
                <Button
                  testID="personal-welcome-close"
                  variant="secondary"
                  title={t("personalEvent.close")}
                  onPress={() => setWelcome(false)}
                />
              </View>
            ) : (
              // Seçmeden başlanamaz: seçim yapılana kadar pencere kapanmaz (Doruk, 2026-10-20).
              <Text style={styles.hint}>{t("personalEvent.gate")}</Text>
            )}
          </View>
        </View>
      </Modal>
    </View>
  );
}

function OptionView({
  index,
  option,
  disabled,
  onChoose,
}: {
  index: 0 | 1;
  option: PersonalOption;
  disabled: boolean;
  onChoose: (choice: 0 | 1) => void;
}) {
  const { t } = useTranslation();
  const title = useTitle();
  return (
    <View testID={`personal-option-${index}`} style={styles.option}>
      <Text style={styles.label}>{title(option.label)}</Text>
      <Text style={styles.kind}>
        {option.kind === "risky"
          ? t("personalEvent.risky", { pct: option.chancePct ?? 0 })
          : t("personalEvent.safe")}
      </Text>
      {option.kind === "risky" ? (
        <>
          <Line label={t("personalEvent.onSuccess")} amounts={option.success} />
          <Line label={t("personalEvent.onFailure")} amounts={option.failure} />
        </>
      ) : null}
      {Object.keys(option.always).length > 0 ? (
        <Line label={t("personalEvent.certain")} amounts={option.always} />
      ) : null}
      <View style={styles.action}>
        <Button
          testID={`personal-choose-${index}`}
          title={t("personalEvent.choose")}
          busy={disabled}
          onPress={() => onChoose(index)}
        />
      </View>
    </View>
  );
}

function Line({ label, amounts }: { label: string; amounts: PersonalOption["always"] }) {
  return (
    <View style={styles.line}>
      <Text style={styles.lineLabel}>{label}</Text>
      <Amounts amounts={amounts} />
    </View>
  );
}

function ResultView({
  event,
  busy,
  onCollect,
}: {
  event: PersonalEvent;
  busy: boolean;
  onCollect: () => void;
}) {
  const { t } = useTranslation();
  const title = useTitle();
  const result = event.result!;
  const chosen = event.options[result.choice];
  // Toplandıysa gerçekten uygulanan (kayıp bakiyeyle sınırlı), toplanmadıysa gelecek değişim.
  const amounts = result.collected ?? result.change;
  const colors =
    result.succeeded === false
      ? RESULT_COLORS.failed
      : result.succeeded === true
        ? RESULT_COLORS.succeeded
        : null;
  const heading =
    result.succeeded === true
      ? t("personalEvent.succeeded")
      : result.succeeded === false
        ? t("personalEvent.failed")
        : t("personalEvent.done");
  return (
    <View
      testID="personal-result"
      style={[
        styles.option,
        colors && { backgroundColor: colors.background, borderColor: colors.border },
      ]}
    >
      <Text style={styles.label}>{title(chosen.label)}</Text>
      <Text style={styles.kind}>{heading}</Text>
      {Object.keys(amounts).length > 0 ? (
        <Amounts testID="personal-outcome" amounts={amounts} />
      ) : (
        <Text style={styles.lineLabel}>{t("personalEvent.nothing")}</Text>
      )}
      {result.collected ? (
        <Text testID="personal-collected" style={styles.lineLabel}>
          {t("personalEvent.collected")}
        </Text>
      ) : (
        <>
          <Text style={styles.lineLabel}>{t("personalEvent.pending")}</Text>
          <View style={styles.action}>
            <Button
              testID="personal-collect"
              title={t("personalEvent.collect")}
              busy={busy}
              onPress={onCollect}
            />
          </View>
        </>
      )}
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
    gap: 8,
  },
  title: { fontSize: 20, fontWeight: "700", color: "#11181c" },
  situation: { fontSize: 16, color: "#11181c" },
  options: { gap: 8 },
  option: {
    padding: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#e0e1e6",
    backgroundColor: "#f9f9fb",
    gap: 4,
  },
  label: { fontSize: 16, fontWeight: "600", color: "#11181c" },
  kind: { fontSize: 14, color: "#60646c" },
  line: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", columnGap: 8 },
  lineLabel: { fontSize: 14, color: "#60646c" },
  action: { alignSelf: "flex-start", marginTop: 4 },
  hint: { fontSize: 13, color: "#60646c" },
  backdrop: {
    flex: 1,
    padding: 16,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "rgba(0, 0, 0, 0.45)",
  },
  welcome: { width: "100%", maxWidth: 480 },
});
