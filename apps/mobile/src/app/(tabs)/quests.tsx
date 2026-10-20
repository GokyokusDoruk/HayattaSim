import { useState } from "react";
import { useTranslation } from "react-i18next";
import { StyleSheet, Text, View } from "react-native";

import { useQuests } from "@/quests/quests-context";
import { type Period, QuestsPanel } from "@/quests/quests-panel";
import { Screen } from "@/layout/screen";
import { Chips } from "@/ui/chips";

const PERIODS: readonly Period[] = ["daily", "weekly", "seasonal"];

/** Görevler sekmesi: üstte coin sayımız, altında günlük / haftalık / sezonluk alt sekmeleri (Doruk, T39). */
export default function QuestsScreen() {
  const { t } = useTranslation();
  const { overview } = useQuests();
  const [period, setPeriod] = useState<Period>("daily");
  return (
    <Screen
      header={
        <View style={styles.coins}>
          <Text testID="quests-coins" style={styles.coinsText}>
            {t("quests.coins", { count: overview?.coins ?? 0 })}
          </Text>
        </View>
      }
    >
      <Chips<Period>
        values={PERIODS}
        selected={period}
        label={(value) => t(`quests.${value}`)}
        testPrefix="quests-tab"
        onSelect={setPeriod}
      />
      <QuestsPanel period={period} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  coins: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    backgroundColor: "#fff8e6",
    borderBottomWidth: 1,
    borderBottomColor: "#f0c45a",
  },
  coinsText: { fontSize: 18, fontWeight: "700", color: "#11181c", textAlign: "center" },
});
