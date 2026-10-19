import type { PointAmounts } from "@hayattasim/game-engine";
import { useTranslation } from "react-i18next";
import { StyleSheet, Text, View } from "react-native";

import { amountRows } from "./task-model";
import type { Localized } from "./tasks-client";

/** Task başlığı oyuncunun dilinde. */
export function useTitle(): (title: Localized) => string {
  const { i18n } = useTranslation();
  return (title) => (i18n.language === "en" ? title.en : title.tr);
}

/** "+40 Fiziksel · +10 Mutluluk" gibi puan satırı; eksiler kırmızı. */
export function Amounts({ amounts, testID }: { amounts: PointAmounts; testID?: string }) {
  const { t } = useTranslation();
  const rows = amountRows(amounts);
  return (
    <View testID={testID} style={styles.row}>
      {rows.map(([key, value]) => (
        <Text key={key} style={[styles.amount, value < 0 && styles.negative]}>
          {value > 0 ? `+${value}` : value} {t(`categories.${key}`)}
        </Text>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", flexWrap: "wrap", columnGap: 10, rowGap: 2 },
  amount: { fontSize: 15, fontWeight: "600", color: "#1d6b3a" },
  negative: { color: "#b4232a" },
});
