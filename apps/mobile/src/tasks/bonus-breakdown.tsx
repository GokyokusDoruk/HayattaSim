import type { BonusSource } from "@hayattasim/game-engine";
import { useTranslation } from "react-i18next";
import { StyleSheet, Text, View } from "react-native";

import { amountRows, bonusTerms, duration, durationKey, formatTerms } from "./task-model";
import type { TaskCard } from "./tasks-client";

/** Kaynağın kart üzerindeki adı: "yetenek ağacından", "Günlük eventten", "Yetişkinlik döneminden". */
function useSourceLabel(stage: TaskCard["breakdown"]["stage"]): (source: BonusSource) => string {
  const { t } = useTranslation();
  return (source) =>
    source === "stage" ? t(`tasks.bonus.stage.${stage}`) : t(`tasks.bonus.${source}`);
}

/** "75 + 15 (yetenek ağacından)" satırı; bonus yoksa hiçbir şey çizilmez. */
export function SuccessDetail({ card }: { card: TaskCard }) {
  const label = useSourceLabel(card.breakdown.stage);
  const text = formatTerms(
    card.breakdown.base.successPct,
    bonusTerms(card.breakdown.parts, (p) => p.successPct),
    label,
  );
  return text ? (
    <Text testID="success-detail" style={styles.detail}>
      {text}
    </Text>
  ) : null;
}

/** Süre bonusu varsa "4 sa 0 dk 0 sn − 24 dk 0 sn (Çocukluk döneminden)". */
export function DurationDetail({ card }: { card: TaskCard }) {
  const { t } = useTranslation();
  const label = useSourceLabel(card.breakdown.stage);
  const text = formatTerms(
    card.breakdown.base.durationMs,
    bonusTerms(card.breakdown.parts, (p) => p.durationMs),
    label,
    (ms) => {
      const parts = duration(ms);
      return t(durationKey(parts), parts);
    },
  );
  return text ? (
    <Text testID="duration-detail" style={styles.detail}>
      {text}
    </Text>
  ) : null;
}

/**
 * Puan satırları ve altlarında kaynaklara göre döküm: "+60 Fiziksel" / "40 + 12 (yetenek ağacından)".
 * Kayıpta sayılar eksi gösterilir, dökümde azaltma eksi, artış artı yazar.
 */
export function DetailedAmounts({ card, side }: { card: TaskCard; side: "rewards" | "losses" }) {
  const { t } = useTranslation();
  const label = useSourceLabel(card.breakdown.stage);
  const sign = side === "losses" ? -1 : 1;
  return (
    <View testID={`amounts-${side}`} style={styles.list}>
      {amountRows(card[side]).map(([key, value]) => {
        const detail = formatTerms(
          card.breakdown.base[side][key] ?? 0,
          bonusTerms(card.breakdown.parts, (p) => p[side][key] ?? 0),
          label,
        );
        return (
          <View key={key}>
            <Text style={[styles.amount, side === "losses" && styles.negative]}>
              {sign * value > 0 ? `+${value}` : `−${value}`} {t(`categories.${key}`)}
            </Text>
            {detail ? (
              <Text testID={`detail-${side}-${key}`} style={styles.detail}>
                {detail}
              </Text>
            ) : null}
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
