import { type AccessoryDef, accessorySuccessPct } from "@hayattasim/shared";
import { useTranslation } from "react-i18next";
import { StyleSheet, Text, View } from "react-native";

import { CATEGORY_COLOR, onCategoryColor } from "./category-colors";

import { RARITY_ACCENT, RARITY_BG, RARITY_COLOR } from "./rarity-colors";

/** Kademe yıldızları: çöp 1 boş yıldız, egzotik 7 yıldız (kısa kalsın diye kademe sayısı kadar). */
const RARITY_STARS: Record<AccessoryDef["rarity"], string> = {
  junk: "☆",
  common: "★",
  uncommon: "★★",
  rare: "★★★",
  epic: "★★★★",
  legendary: "★★★★★",
  mythic: "★★★★★★",
  exotic: "★★★★★★★",
};

/** Kademe rozeti: koyu zeminde kademenin ana rengi, çerçevede vurgu tonu (Doruk'un renk tablosu). */
export function RarityBadge({ rarity }: { rarity: AccessoryDef["rarity"] }) {
  const { t } = useTranslation();
  return (
    <View
      testID={`rarity-badge-${rarity}`}
      style={[
        styles.badge,
        { backgroundColor: RARITY_BG[rarity], borderColor: RARITY_ACCENT[rarity] },
      ]}
    >
      <Text style={[styles.badgeText, { color: RARITY_COLOR[rarity] }]}>
        {RARITY_STARS[rarity]} {t(`accessories.rarity.${rarity}`)}
      </Text>
    </View>
  );
}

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
      <View style={styles.rarityRow}>
        <RarityBadge rarity={def.rarity} />
        <Text style={styles.rarity}>{t(`accessories.slot.${def.slot}`)}</Text>
      </View>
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
  rarityRow: { flexDirection: "row", alignItems: "center", gap: 8, flexWrap: "wrap" },
  rarity: { fontSize: 12, fontWeight: "600", color: "#60646c" },
  badge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
    borderWidth: 1,
  },
  badgeText: { fontSize: 12, fontWeight: "800" },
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
