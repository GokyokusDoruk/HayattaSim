import {
  AGE_YEARS_PER_DAY,
  LIFE_STAGE_BONUS,
  LIFE_STAGE_DAYS,
  LIFE_STAGES,
  type LifeStage,
  PROFESSION_ATTRIBUTE,
  PROFESSION_BONUS,
  PROFESSIONS,
  type Profession,
} from "@hayattasim/shared";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

import { Dialog } from "@/ui/dialog";

import { type BonusEffect, bonusEffects, EFFECT_ICON } from "./bonus-effects";
import type { LifeStripModel } from "./life-strip-model";

export const STAGE_COLOR: Record<LifeStage, string> = {
  childhood: "#0d74ce",
  youth: "#12a594",
  adulthood: "#218358",
  middleAge: "#cc7a00",
  oldAge: "#8e4ec6",
};

export const STAGE_ICON: Record<LifeStage, string> = {
  childhood: "🧒",
  youth: "🧑",
  adulthood: "💼",
  middleAge: "🧔",
  oldAge: "👴",
};

export const PROFESSION_ICON: Record<Profession, string> = {
  WHITE_COLLAR: "👔",
  WORKER: "🔧",
  ARTIST: "🎨",
};

/** Seçilen mesleği gösteren çerçeve rengi (Doruk: "mavi çerçeveli"). */
export const PROFESSION_BLUE = "#0d74ce";

export type StripPopup = "stages" | "bonus" | "season" | "profession";

/** Bir etkinin kısa adı: "Finansal kazanç +%10". */
export function useEffectLabel() {
  const { t } = useTranslation();
  return (effect: BonusEffect, help = false) =>
    t(`lifeStrip.${help ? "effectHelp" : "effect"}.${effect.kind}`, {
      pct: effect.pct,
      category: "category" in effect ? t(`categories.${effect.category}`) : "",
    });
}

function useStageDays() {
  const { t } = useTranslation();
  return (stage: LifeStage) => {
    const { firstDay, lastDay } = LIFE_STAGE_DAYS[stage];
    const fromAge = (firstDay - 1) * AGE_YEARS_PER_DAY;
    if (lastDay === null) {
      return {
        days: t("lifeStrip.popup.stages.dayOpen", { first: firstDay }),
        ages: t("lifeStrip.popup.stages.ageOpen", { age: fromAge }),
      };
    }
    const toAge = (lastDay - 1) * AGE_YEARS_PER_DAY;
    return {
      days:
        lastDay === firstDay
          ? t("lifeStrip.popup.stages.day", { first: firstDay })
          : t("lifeStrip.popup.stages.dayRange", { first: firstDay, last: lastDay }),
      ages:
        toAge === fromAge
          ? t("lifeStrip.popup.stages.age", { age: fromAge })
          : t("lifeStrip.popup.stages.ageRange", { from: fromAge, to: toAge }),
    };
  };
}

function EffectPill({ effect, color }: { effect: BonusEffect; color: string }) {
  const label = useEffectLabel();
  return (
    <Text style={[styles.pill, { color, borderColor: color }]}>
      {EFFECT_ICON[effect.kind]} {label(effect)}
    </Text>
  );
}

function StagesBody({ model }: { model: LifeStripModel }) {
  const { t } = useTranslation();
  const stageDays = useStageDays();
  const current = LIFE_STAGES.indexOf(model.stage);
  return (
    <>
      <Text style={styles.intro}>{t("lifeStrip.popup.stages.intro")}</Text>
      <View style={styles.timeline}>
        {LIFE_STAGES.map((stage, index) => {
          const color = STAGE_COLOR[stage];
          const isNow = index === current;
          const { days, ages } = stageDays(stage);
          return (
            <View
              key={stage}
              testID={`stage-row-${stage}`}
              style={[
                styles.stageRow,
                isNow && { borderColor: color, backgroundColor: `${color}14` },
                index < current && styles.past,
              ]}
            >
              <View style={styles.rail}>
                <View style={[styles.dot, { backgroundColor: color }]}>
                  <Text style={styles.dotIcon}>{STAGE_ICON[stage]}</Text>
                </View>
                {index < LIFE_STAGES.length - 1 && (
                  <View style={[styles.line, { backgroundColor: color }]} />
                )}
              </View>
              <View style={styles.stageBody}>
                <View style={styles.stageHead}>
                  <Text style={[styles.stageName, { color }]}>{t(`lifeStrip.stage.${stage}`)}</Text>
                  {isNow && (
                    <Text style={[styles.nowTag, { backgroundColor: color }]}>
                      {t("lifeStrip.popup.now")}
                    </Text>
                  )}
                </View>
                <Text style={styles.meta}>
                  {days} · {ages} · {t(`lifeStrip.bonusName.${stage}`)}
                </Text>
                <View style={styles.pills}>
                  {bonusEffects(LIFE_STAGE_BONUS[stage]).map((effect) => (
                    <EffectPill
                      key={`${effect.kind}-${"category" in effect ? effect.category : ""}`}
                      effect={effect}
                      color={color}
                    />
                  ))}
                </View>
              </View>
            </View>
          );
        })}
      </View>
      <Text style={styles.footer}>
        {model.next
          ? t("lifeStrip.popup.stages.next", {
              stage: t(`lifeStrip.stage.${model.next.stage}`),
              days: model.next.inDays,
            })
          : t("lifeStrip.popup.stages.last")}
      </Text>
    </>
  );
}

function BonusBody({ model }: { model: LifeStripModel }) {
  const { t } = useTranslation();
  const label = useEffectLabel();
  const stageDays = useStageDays();
  const color = STAGE_COLOR[model.stage];
  return (
    <>
      <Text style={styles.intro}>
        {t("lifeStrip.popup.bonus.intro", {
          stage: t(`lifeStrip.stage.${model.stage}`),
          days: stageDays(model.stage).days,
        })}
      </Text>
      {bonusEffects(LIFE_STAGE_BONUS[model.stage]).map((effect) => (
        <View
          key={`${effect.kind}-${"category" in effect ? effect.category : ""}`}
          style={[styles.effectCard, { borderLeftColor: color }]}
        >
          <Text style={[styles.effectTitle, { color }]}>
            {EFFECT_ICON[effect.kind]} {label(effect)}
          </Text>
          <Text style={styles.effectHelp}>{label(effect, true)}</Text>
        </View>
      ))}
      <Text style={styles.footer}>
        {model.next
          ? t("lifeStrip.popup.bonus.after", {
              stage: t(`lifeStrip.stage.${model.next.stage}`),
              name: t(`lifeStrip.bonusName.${model.next.stage}`),
              days: model.next.inDays,
            })
          : t("lifeStrip.popup.bonus.afterLast")}
      </Text>
    </>
  );
}

function SeasonBody({ countdown }: { countdown: string }) {
  const { t } = useTranslation();
  return (
    <>
      <Text style={styles.intro}>{t("lifeStrip.popup.season.intro")}</Text>
      <View style={styles.countdown}>
        <Text style={styles.countdownLabel}>{t("lifeStrip.popup.season.left")}</Text>
        <Text style={styles.countdownValue}>⏳ {countdown}</Text>
      </View>
      <Text style={styles.sectionTitle}>{t("lifeStrip.popup.season.endTitle")}</Text>
      {(["end1", "end2", "end3", "end4"] as const).map((key, i) => (
        <Text key={key} style={styles.bullet}>
          {["✨", "📦", "🏆", "🔄"][i]} {t(`lifeStrip.popup.season.${key}`)}
        </Text>
      ))}
    </>
  );
}

function ProfessionBody({ profession }: { profession: Profession | null }) {
  const { t } = useTranslation();
  return (
    <>
      <Text style={styles.intro}>{t("lifeStrip.popup.profession.intro")}</Text>
      {PROFESSIONS.map((p) => {
        const mine = p === profession;
        return (
          <View
            key={p}
            testID={`profession-card-${p}`}
            accessibilityState={{ selected: mine }}
            style={[styles.professionCard, mine && styles.professionMine]}
          >
            <View style={styles.stageHead}>
              <Text style={styles.professionName}>
                {PROFESSION_ICON[p]} {t(`profession.names.${p}`)}
              </Text>
              {mine && (
                <Text style={[styles.nowTag, { backgroundColor: PROFESSION_BLUE }]}>
                  {t("lifeStrip.popup.profession.yours")}
                </Text>
              )}
            </View>
            <View style={styles.pills}>
              {bonusEffects(PROFESSION_BONUS[p]).map((effect) => (
                <EffectPill key={effect.kind} effect={effect} color="#11181c" />
              ))}
            </View>
            <Text style={styles.effectHelp}>{t(`profession.bonus.${p}`)}</Text>
            <Text style={styles.effectHelp}>
              {t("profession.happiness", {
                category: t(`categories.${PROFESSION_ATTRIBUTE[p]}`),
              })}
            </Text>
          </View>
        );
      })}
      {!profession && (
        <Text style={styles.footer}>{t("lifeStrip.popup.profession.notChosen")}</Text>
      )}
    </>
  );
}

/** Şerit rozetlerine basınca açılan açıklama pop-up'ı. */
export function LifeStripPopup({
  popup,
  model,
  profession,
  countdown,
  onClose,
}: {
  popup: StripPopup | null;
  model: LifeStripModel;
  profession: Profession | null;
  countdown: string;
  onClose(): void;
}) {
  const { t } = useTranslation();
  let title = "";
  let body: ReactNode = null;
  if (popup === "stages") {
    title = t("lifeStrip.popup.stages.title");
    body = <StagesBody model={model} />;
  } else if (popup === "bonus") {
    title = t("lifeStrip.popup.bonus.title", { name: t(`lifeStrip.bonusName.${model.stage}`) });
    body = <BonusBody model={model} />;
  } else if (popup === "season") {
    title = t("lifeStrip.popup.season.title");
    body = <SeasonBody countdown={countdown} />;
  } else if (popup === "profession") {
    title = t("lifeStrip.popup.profession.title");
    body = <ProfessionBody profession={profession} />;
  }
  return (
    <Dialog
      visible={popup !== null}
      title={title}
      onClose={onClose}
      testID={popup ? `strip-popup-${popup}` : "strip-popup"}
    >
      <ScrollView style={styles.scroll} contentContainerStyle={styles.content}>
        {body}
      </ScrollView>
      <Pressable
        testID="strip-popup-close"
        accessibilityRole="button"
        onPress={onClose}
        style={styles.close}
      >
        <Text style={styles.closeText}>{t("lifeStrip.popup.close")}</Text>
      </Pressable>
    </Dialog>
  );
}

const styles = StyleSheet.create({
  scroll: { maxHeight: 460 },
  content: { gap: 10 },
  intro: { fontSize: 14, color: "#3c4248", lineHeight: 20 },
  footer: { fontSize: 13, color: "#60646c", fontStyle: "italic" },
  timeline: { gap: 4 },
  stageRow: {
    flexDirection: "row",
    gap: 10,
    padding: 8,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: "transparent",
  },
  past: { opacity: 0.5 },
  rail: { alignItems: "center", width: 36 },
  dot: { width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center" },
  dotIcon: { fontSize: 18 },
  line: { width: 3, flex: 1, minHeight: 8, marginTop: 2, borderRadius: 2, opacity: 0.4 },
  stageBody: { flex: 1, gap: 4 },
  stageHead: { flexDirection: "row", alignItems: "center", gap: 8, flexWrap: "wrap" },
  stageName: { fontSize: 16, fontWeight: "700" },
  nowTag: {
    color: "#ffffff",
    fontSize: 11,
    fontWeight: "700",
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
    overflow: "hidden",
  },
  meta: { fontSize: 12, color: "#60646c" },
  pills: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  pill: {
    fontSize: 12,
    fontWeight: "600",
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
    borderWidth: 1,
    overflow: "hidden",
  },
  effectCard: {
    gap: 4,
    padding: 10,
    borderRadius: 10,
    borderLeftWidth: 4,
    backgroundColor: "#f6f7f9",
  },
  effectTitle: { fontSize: 15, fontWeight: "700" },
  effectHelp: { fontSize: 13, color: "#3c4248", lineHeight: 18 },
  countdown: {
    alignItems: "center",
    gap: 2,
    padding: 12,
    borderRadius: 12,
    backgroundColor: "#fff4e5",
  },
  countdownLabel: { fontSize: 12, color: "#8a5300", fontWeight: "600" },
  countdownValue: { fontSize: 24, fontWeight: "800", color: "#8a5300" },
  sectionTitle: { fontSize: 15, fontWeight: "700", color: "#11181c" },
  bullet: { fontSize: 13, color: "#3c4248", lineHeight: 19 },
  professionCard: {
    gap: 6,
    padding: 12,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: "#e0e1e6",
  },
  professionMine: { borderColor: PROFESSION_BLUE, backgroundColor: "#eef6ff" },
  professionName: { fontSize: 16, fontWeight: "700", color: "#11181c" },
  close: {
    alignSelf: "stretch",
    alignItems: "center",
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: "#11181c",
  },
  closeText: { color: "#ffffff", fontWeight: "700", fontSize: 15 },
});
