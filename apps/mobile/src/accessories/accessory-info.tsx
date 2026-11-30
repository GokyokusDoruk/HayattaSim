import { type AccessoryDef, accessorySuccessPct } from "@hayattasim/shared";
import { useTranslation } from "react-i18next";
import { StyleSheet, Text, View } from "react-native";

import { CATEGORY_COLOR, onCategoryColor } from "./category-colors";

import { rarityTextColor } from "./rarity-colors";

/** Kademe yıldızları: hurda 1, kozmik 10 yerine 1–5 yıldız + kozmikte ✦ (kısa kalsın). */
const RARITY_STARS: Record<AccessoryDef["rarity"], string> = {
  junk: "☆",
  common: "★",
  uncommon: "★",
  rare: "★★",
  superior: "★★",
  epic: "★★★",
  legendary: "★★★",
  mythic: "★★★★",
  ancient: "★★★★★",
  cosmic: "✦★★★★★✦",
};

/** Aksesuarın özellik kategorisini gösteren renkli etiket (fiziksel mavi, zihinsel sarı ...). */
export function CategoryChip({ category }: { category: AccessoryDef["category"] }) {
  const { t } = useTranslation();
  return (
    <View
      testID={`category-chip-${category}`}
      style={[
        styles.chip,
        { backgroundColor: CATEGORY_COLOR[category] },
        category === "ideology" && styles.chipWhite,
      ]}
    >
      <Text style={[styles.chipText, { color: onCategoryColor(category) }]}>
        {t(`categories.${category}`)}
      </Text>
    </View>
  );
}

/** Ad, nadirlik/slot, özellik etiketi ve bonus satırı: envanter, mağaza ve pop-up'ta ortak. */
export function AccessoryDetails({ def }: { def: AccessoryDef }) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language === "en" ? "en" : "tr";
  return (
    <View style={styles.wrap}>
      <Text style={styles.name}>{def.name[lang]}</Text>
      <Text style={[styles.rarity, { color: rarityTextColor(def.rarity) }]}>
        {RARITY_STARS[def.rarity]} {t(`accessories.rarity.${def.rarity}`)} ·{" "}
        {t(`accessories.slot.${def.slot}`)}
      </Text>
      <CategoryChip category={def.category} />
      <Text style={styles.bonus}>
        {t("accessories.bonus", {
          pct: accessorySuccessPct(def),
          category: t(`categories.${def.category}`),
        })}
      </Text>
      {def.requires?.profession ? (
        <Text style={styles.requires}>
          {t("accessories.requiresProfession", {
            profession: t(`profession.names.${def.requires.profession}`),
          })}
        </Text>
      ) : null}
      {def.requires?.identityGroupId ? (
        <Text style={styles.requires}>{t("accessories.requiresGroup")}</Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 3 },
  name: { fontSize: 16, fontWeight: "700", color: "#11181c" },
  rarity: { fontSize: 12, fontWeight: "600", color: "#60646c" },
  bonus: { fontSize: 12, color: "#218358" },
  requires: { fontSize: 12, color: "#60646c" },
  chip: {
    alignSelf: "flex-start",
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
  },
  chipWhite: { borderWidth: 1, borderColor: "#9aa0a6" },
  chipText: { fontSize: 11, fontWeight: "700" },
});
