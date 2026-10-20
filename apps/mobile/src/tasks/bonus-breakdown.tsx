import type { BonusSource } from "@hayattasim/game-engine";
import { useTranslation } from "react-i18next";
import { StyleSheet, Text, View } from "react-native";

import { amountRows, bonusSummary, duration, durationKey, formatEquation } from "./task-model";
import type { TaskCard } from "./tasks-client";

/** Kaynağın kart üzerindeki adı: "Yetenek ağacı", "Günlük event", "Yetişkinlik dönemi". */
function useSourceLabel(stage: TaskCard["breakdown"]["stage"]): (source: BonusSource) => string {
  const { t } = useTranslation();
  return (source) =>
    source === "stage" ? t(`tasks.bonus.stage.${stage}`) : t(`tasks.bonus.${source}`);
}

/** "%65+15=80 (Yetenek ağacı + Günlük event)" satırı; bonus yoksa hiçbir şey çizilmez. */
export function SuccessDetail({ card }: { card: TaskCard }) {
  const label = useSourceLabel(card.breakdown.stage);
  const { delta, sources } = bonusSummary(card.breakdown.parts, (p) => p.successPct);
  const text = formatEquation({
    base: card.breakdown.base.successPct,
    delta,
    final: card.successPct,
    labels: sources.map(label),
    prefix: "%",
  });
  return text ? (
    <Text testID="success-detail" style={styles.detail}>
      {text}
    </Text>
  ) : null;
}

/** Süre bonusu varsa "4 sa 0 dk 0 sn − 24 dk 0 sn = 3 sa 36 dk 0 sn (Çocukluk dönemi)". */
export function DurationDetail({ card }: { card: TaskCard }) {
  const { t } = useTranslation();
  const label = useSourceLabel(card.breakdown.stage);
  const { delta, sources } = bonusSummary(card.breakdown.parts, (p) => p.durationMs);
  const text = formatEquation({
    base: card.breakdown.base.durationMs,
    delta,
    final: card.durationMs,
    labels: sources.map(label),
    spaced: true,
    format: (ms) => {
      const parts = duration(ms);
      return t(durationKey(parts), parts);
    },
  });
  return text ? (
    <Text testID="duration-detail" style={styles.detail}>
      {text}
    </Text>
  ) : null;
}

/**
 * Puan satırları ve altlarında döküm: "Fiziksel +50+10=60 (Yetenek ağacı)". Kayıpta sayılar eksi
 * yazılır: "Fiziksel −30+15=−15"; azaltma artı, kaybı artıran bonus eksi gösterilir.
 */
export function DetailedAmounts({ card, side }: { card: TaskCard; side: "rewards" | "losses" }) {
  const { t } = useTranslation();
  const label = useSourceLabel(card.breakdown.stage);
  const loss = side === "losses";
  return (
    <View testID={`amounts-${side}`} style={styles.list}>
      {amountRows(card[side]).map(([key, value]) => {
        const { delta, sources } = bonusSummary(card.breakdown.parts, (p) => p[side][key] ?? 0);
        const base = card.breakdown.base[side][key] ?? 0;
        const detail = formatEquation({
          base,
          delta: loss ? -delta : delta,
          final: value,
          labels: sources.map(label),
          prefix: loss ? "−" : "+",
          finalPrefix: loss ? "−" : "",
        });
        return (
          <View key={key}>
            {detail ? (
              <Text
                testID={`detail-${side}-${key}`}
                style={[styles.amount, loss && styles.negative]}
              >
                {t(`categories.${key}`)} {detail}
              </Text>
            ) : (
              <Text style={[styles.amount, loss && styles.negative]}>
                {t(`categories.${key}`)} {loss ? "−" : "+"}
                {value}
              </Text>
            )}
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: 3 },
  amount: { fontSize: 15, fontWeight: "600", color: "#1d6b3a" },
  negative: { color: "#b4232a" },
  detail: { fontSize: 12, color: "#60646c" },
});
