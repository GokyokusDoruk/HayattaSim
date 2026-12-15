import { type Equipped, accessorySetBonuses } from "@hayattasim/shared";
import { useTranslation } from "react-i18next";
import { StyleSheet, Text, View } from "react-native";

import { CATEGORY_COLOR, onCategoryColor } from "./category-colors";

/**
 * Giyilen setler (2026-12-15): aynı meslekten ya da gruptan en az 2 parça giyilince görünür. Kazanılan
 * bonus kategori renginde, sıradaki basamak altında yazar; oyuncu eksik parçayı aramaya yönelir.
 */
export function SetBonusList({ equipped }: { equipped: Equipped }) {
  const { t, i18n } = useTranslation();
  const sets = accessorySetBonuses(equipped);
  const lang = i18n.language.startsWith("en") ? "en" : "tr";
  return (
    <View testID="set-bonuses" style={styles.box}>
      <Text style={styles.title}>{t("accessories.sets.title")}</Text>
      {sets.length === 0 ? <Text style={styles.hint}>{t("accessories.sets.hint")}</Text> : null}
      {sets.map((set) => (
        <View key={set.setId} testID={`set-${set.setId}`} style={styles.row}>
          <View style={styles.rowText}>
            <Text style={styles.name}>{set.name[lang]}</Text>
            <Text style={styles.meta}>
              {t("accessories.sets.pieces", { count: set.pieces })}
              {" · "}
              {set.next
                ? t("accessories.sets.next", { pieces: set.next.pieces, pct: set.next.pct })
                : t("accessories.sets.full")}
            </Text>
            <View style={styles.bar}>
              <View
                style={[
                  styles.fill,
                  {
                    width: `${(set.pieces / 9) * 100}%`,
                    backgroundColor: CATEGORY_COLOR[set.category],
                  },
                ]}
              />
            </View>
          </View>
          {set.pct > 0 ? (
            <Text
              style={[
                styles.badge,
                {
                  backgroundColor: CATEGORY_COLOR[set.category],
                  color: onCategoryColor(set.category),
                },
              ]}
            >
              {t("accessories.sets.active", {
                pct: set.pct,
                category: t(`categories.${set.category}`),
              })}
            </Text>
          ) : null}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { gap: 8, paddingVertical: 4 },
  title: { fontSize: 15, fontWeight: "700", color: "#11181c" },
  hint: { fontSize: 13, color: "#60646c" },
  row: { flexDirection: "row", alignItems: "center", gap: 10 },
  rowText: { flex: 1, gap: 3 },
  name: { fontSize: 14, fontWeight: "600", color: "#11181c" },
  meta: { fontSize: 12, color: "#60646c" },
  bar: { height: 6, borderRadius: 3, backgroundColor: "#eceef1", overflow: "hidden" },
  fill: { height: 6, borderRadius: 3 },
  badge: {
    fontSize: 13,
    fontWeight: "700",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "#d7dae0",
  },
});
