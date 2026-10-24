import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { StyleSheet, Text, View } from "react-native";

import type { Character } from "./character-client";
import { lifeStripModel } from "./life-strip-model";

const STAGE_COLOR = {
  childhood: "#0d74ce",
  youth: "#12a594",
  adulthood: "#218358",
  middleAge: "#cc7a00",
  oldAge: "#8e4ec6",
} as const;

/** Ana ekranın üstündeki sabit şerit: yaş, dönem, dönem bonusu, sonraki dönem, sezon bitişi. */
export function LifeStrip({ character }: { character: Character }) {
  const { t } = useTranslation();
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 30_000);
    return () => clearInterval(timer);
  }, []);

  const model = lifeStripModel(character, now);
  const items = [
    t("lifeStrip.age", { age: model.age }),
    t("lifeStrip.day", { day: model.personalDay }),
    t(`lifeStrip.bonus.${model.stage}`, { pct: model.bonusPct }),
    model.next
      ? t(`lifeStrip.nextStage.${model.next.stage}`, { days: model.next.inDays })
      : t("lifeStrip.lastStage"),
    model.seasonLeft.days > 0
      ? t("lifeStrip.seasonLeft", model.seasonLeft)
      : t("lifeStrip.seasonLeftShort", model.seasonLeft),
    ...(character.profession ? [t(`profession.names.${character.profession}`)] : []),
  ];

  return (
    <View
      testID="life-strip"
      accessibilityRole="summary"
      accessibilityLabel={t("lifeStrip.label")}
      style={[styles.strip, { borderBottomColor: STAGE_COLOR[model.stage] }]}
    >
      <Text style={[styles.stage, { backgroundColor: STAGE_COLOR[model.stage] }]}>
        {t(`lifeStrip.stage.${model.stage}`)}
      </Text>
      {items.map((item) => (
        <Text key={item} style={styles.item}>
          {item}
        </Text>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  strip: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: "#ffffff",
    borderBottomWidth: 3,
  },
  stage: {
    color: "#ffffff",
    fontWeight: "700",
    fontSize: 14,
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 999,
    overflow: "hidden",
  },
  item: { fontSize: 14, color: "#11181c" },
});
