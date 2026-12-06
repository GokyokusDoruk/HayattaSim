import { LIFE_STAGE_BONUS } from "@hayattasim/shared";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { bonusEffects, EFFECT_ICON } from "./bonus-effects";
import type { Character } from "./character-client";
import { lifeStripModel } from "./life-strip-model";
import {
  LifeStripPopup,
  PROFESSION_BLUE,
  PROFESSION_ICON,
  STAGE_COLOR,
  STAGE_ICON,
  type StripPopup,
  useEffectLabel,
} from "./life-strip-popups";

/** Şeritte tek bir rozet: dokununca ilgili açıklama pop-up'ı açılır. */
function Chip({
  testID,
  label,
  color,
  filled = false,
  onPress,
}: {
  testID: string;
  label: string;
  color: string;
  filled?: boolean;
  onPress(): void;
}) {
  const { t } = useTranslation();
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityHint={t("lifeStrip.hint")}
      onPress={onPress}
      style={({ pressed }) => [
        styles.chip,
        filled
          ? { backgroundColor: color, borderColor: color }
          : { backgroundColor: `${color}14`, borderColor: `${color}66` },
        pressed && styles.pressed,
      ]}
    >
      <Text style={[styles.chipText, { color: filled ? "#ffffff" : color }]}>{label}</Text>
    </Pressable>
  );
}

/** Ana ekranın üstündeki şerit: dönem, yaş, dönem bonusları, sonraki dönem, sezon ve meslek rozetleri. */
export function LifeStrip({ character }: { character: Character }) {
  const { t } = useTranslation();
  const effectLabel = useEffectLabel();
  const [now, setNow] = useState(() => new Date());
  const [popup, setPopup] = useState<StripPopup | null>(null);

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 30_000);
    return () => clearInterval(timer);
  }, []);

  const model = lifeStripModel(character, now);
  const color = STAGE_COLOR[model.stage];
  const countdown =
    model.seasonLeft.days > 0
      ? t("lifeStrip.seasonChip", model.seasonLeft)
      : t("lifeStrip.seasonChipShort", model.seasonLeft);

  return (
    <View
      testID="life-strip"
      accessibilityLabel={t("lifeStrip.label")}
      style={[styles.strip, { borderBottomColor: color }]}
    >
      <Chip
        testID="strip-stage"
        filled
        color={color}
        label={`${STAGE_ICON[model.stage]} ${t(`lifeStrip.stage.${model.stage}`)} · ${t(
          "lifeStrip.ageDay",
          { age: model.age, day: model.personalDay },
        )}`}
        onPress={() => setPopup("stages")}
      />
      {bonusEffects(LIFE_STAGE_BONUS[model.stage]).map((effect) => (
        <Chip
          key={`${effect.kind}-${"category" in effect ? effect.category : ""}`}
          testID={`strip-bonus-${effect.kind}${"category" in effect ? `-${effect.category}` : ""}`}
          color={color}
          label={`${EFFECT_ICON[effect.kind]} ${effectLabel(effect)}`}
          onPress={() => setPopup("bonus")}
        />
      ))}
      <Chip
        testID="strip-next"
        color={model.next ? STAGE_COLOR[model.next.stage] : color}
        label={
          model.next
            ? `⏭️ ${t(`lifeStrip.nextStage.${model.next.stage}`, { days: model.next.inDays })}`
            : `🏁 ${t("lifeStrip.lastStage")}`
        }
        onPress={() => setPopup("stages")}
      />
      <Chip
        testID="strip-season"
        color="#a35200"
        label={`⏳ ${countdown}`}
        onPress={() => setPopup("season")}
      />
      {character.profession && (
        <Chip
          testID="strip-profession"
          color={PROFESSION_BLUE}
          label={`${PROFESSION_ICON[character.profession]} ${t(
            `profession.names.${character.profession}`,
          )}`}
          onPress={() => setPopup("profession")}
        />
      )}
      <LifeStripPopup
        popup={popup}
        model={model}
        profession={character.profession ?? null}
        countdown={countdown}
        onClose={() => setPopup(null)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  strip: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 8,
    backgroundColor: "#ffffff",
    borderBottomWidth: 3,
  },
  chip: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 1,
  },
  chipText: { fontSize: 13, fontWeight: "700" },
  pressed: { opacity: 0.7, transform: [{ scale: 0.97 }] },
});
