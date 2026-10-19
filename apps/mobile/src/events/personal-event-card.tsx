import { useFocusEffect } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { StyleSheet, Text, View } from "react-native";

import { authClient } from "@/auth/auth-context";
import { RESULT_COLORS } from "@/tasks/task-model";
import { Amounts, useTitle } from "@/tasks/task-text";
import { useNow } from "@/tasks/use-now";
import { Button, FormError } from "@/ui/form";

import { untilChange } from "./daily-event-model";
import {
  choosePersonalOption,
  fetchPersonalEvent,
  type PersonalErrorKey,
  type PersonalEvent,
  personalErrorKey,
  type PersonalOption,
} from "./events-client";

/**
 * Ana ekrandaki "Bugünün seçimi" (game-rules §9): günde bir durum ve iki seçenek. Seçince sonuç
 * hemen çıkar ve puanlara eklenir; o gün seçilmezse hak gece yarısı yanar.
 */
export function PersonalEventCard() {
  const { t } = useTranslation();
  const title = useTitle();
  const now = useNow(30_000);
  const [state, setState] = useState<{ event: PersonalEvent; offsetMs: number } | null>(null);
  const [error, setError] = useState<PersonalErrorKey | null>(null);
  const [busy, setBusy] = useState(false);

  const show = (event: PersonalEvent | null) =>
    setState(event ? { event, offsetMs: new Date(event.serverTime).getTime() - Date.now() } : null);

  const load = useCallback(async () => {
    try {
      show(await fetchPersonalEvent(authClient));
    } catch {
      // Henüz seçim yapılamıyorsa (ör. meslek seçilmedi) kart gizli kalır.
      setState(null);
    }
  }, []);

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

  const choose = async (choice: 0 | 1) => {
    setBusy(true);
    setError(null);
    try {
      show(await choosePersonalOption(authClient, event.id, choice));
    } catch (err) {
      setError(personalErrorKey(err));
      void load();
    } finally {
      setBusy(false);
    }
  };

  const result = event.result;
  return (
    <View testID="personal-event" style={styles.card}>
      <Text style={styles.title}>{t("personalEvent.title")}</Text>
      <Text testID="personal-situation" style={styles.situation}>
        {title(event.situation)}
      </Text>
      {result ? (
        <ResultView event={event} />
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
      <Text style={styles.hint}>{t("personalEvent.hint", { h: left.h, m: left.m })}</Text>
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

function ResultView({ event }: { event: PersonalEvent }) {
  const { t } = useTranslation();
  const title = useTitle();
  const result = event.result!;
  const chosen = event.options[result.choice];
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
      {Object.keys(result.outcome).length > 0 ? (
        <Amounts testID="personal-outcome" amounts={result.outcome} />
      ) : (
        <Text style={styles.lineLabel}>{t("personalEvent.nothing")}</Text>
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
});
