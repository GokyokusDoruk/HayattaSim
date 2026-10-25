import type { BonusSource } from "@hayattasim/game-engine";
import { useTranslation } from "react-i18next";
import { StyleSheet, Text, View } from "react-native";

import { amountRows, bonusSummary, duration, durationKey, formatEquation } from "./task-model";
import type { TaskCard } from "./tasks-client";

/** Kaynağın kart üzerindeki adı: "Yetenek Ağacı", "Günün olayı", dönem bonusunun adı. */
function useSourceLabel(stage: TaskCard["breakdown"]["stage"]): (source: BonusSource) => string {
  const { t } = useTranslation();
  return (source) =>
    source === "stage" ? t(`lifeStrip.bonusName.${stage}`) : t(`tasks.bonus.${source}`);
}

/** Kaynakların adlı katkıları: dönem bonusunun adı ("Zihni Açık"), "Yetenek Ağacı", "Günün olayı". */
function useItems(stage: TaskCard["breakdown"]["stage"]) {
  const label = useSourceLabel(stage);
  return (items: { source: BonusSource; value: number }[]) =>
    items.map(({ source, value }) => ({ label: label(source), value }));
}

/** "%65 (Task) +15 (Yetenek Ağacı) = %80" satırı; bonus yoksa hiçbir şey çizilmez. */
export function SuccessDetail({ card }: { card: TaskCard }) {
  const { t } = useTranslation();
  const named = useItems(card.breakdown.stage);
  const { items } = bonusSummary(card.breakdown.parts, (p) => p.successPct);
  const text = formatEquation({
    base: card.breakdown.base.successPct,
    baseLabel: t("tasks.bonus.base"),
    items: named(items),
    final: card.successPct,
    prefix: "%",
  });
  return text ? (
    <Text testID="success-detail" style={styles.detail}>
      {text}
    </Text>
  ) : null;
}

/** Süre bonusu varsa "4 sa 0 dk 0 sn (Task) − 24 dk 0 sn (Zihni Açık) = 3 sa 36 dk 0 sn". */
export function DurationDetail({ card }: { card: TaskCard }) {
  const { t } = useTranslation();
  const named = useItems(card.breakdown.stage);
  const { items } = bonusSummary(card.breakdown.parts, (p) => p.durationMs);
  const text = formatEquation({
    base: card.breakdown.base.durationMs,
    baseLabel: t("tasks.bonus.base"),
    items: named(items),
    final: card.durationMs,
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
 * Puan satırları ve altlarında kaynak kaynak döküm (Doruk, T58): "Fiziksel: 50 (Task) +5 (Bedensel
 * Gelişim) +15 (Yetenek Ağacı) −5 (Günün olayı) = 65". Kayıpta sayılar eksi yazılır; azaltma artı,
 * kaybı artıran bonus eksi gösterilir: "Fiziksel: −30 (Task) +15 (Gelir Geçer) = −15".
 */
export function DetailedAmounts({ card, side }: { card: TaskCard; side: "rewards" | "losses" }) {
  const { t } = useTranslation();
  const named = useItems(card.breakdown.stage);
  const loss = side === "losses";
  return (
    <View testID={`amounts-${side}`} style={styles.list}>
      {amountRows(card[side]).map(([key, value]) => {
        const { items } = bonusSummary(card.breakdown.parts, (p) => p[side][key] ?? 0);
        const detail = formatEquation({
          base: card.breakdown.base[side][key] ?? 0,
          baseLabel: t("tasks.bonus.base"),
          items: named(items.map((i) => ({ ...i, value: loss ? -i.value : i.value }))),
          final: value,
          prefix: loss ? "−" : "",
        });
        return (
          <View key={key}>
            <Text
              testID={detail ? `detail-${side}-${key}` : undefined}
              style={[styles.amount, loss && styles.negative]}
            >
              {t(`categories.${key}`)}
              {detail ? `: ${detail}` : ` ${loss ? "−" : "+"}${value}`}
            </Text>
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
