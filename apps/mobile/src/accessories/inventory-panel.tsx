import {
  ACCESSORY_SLOTS,
  type AccessoryDef,
  accessoryById,
  accessorySuccessPct,
} from "@hayattasim/shared";
import { useTranslation } from "react-i18next";
import { Pressable, StyleSheet, Text, View } from "react-native";

import type { AccessoriesView } from "./accessories-client";

const RARITY_COLOR = { common: "#8b8d98", rare: "#3e63dd", legendary: "#e5a100" } as const;

/**
 * Envanter: kazanılan tüm aksesuarlar. Birine dokununca karakterin üstüne geçer ve bonusunu verir;
 * giyiliyken dokununca çıkar. Mesleği/grubu uymayan aksesuar soluk görünür, giyilemez.
 */
export function InventoryPanel({
  view,
  failed,
  onToggle,
}: {
  view: AccessoriesView | null;
  failed: boolean;
  onToggle(accessoryId: string, slot: AccessoryDef["slot"], worn: boolean): void;
}) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language === "en" ? "en" : "tr";
  const items = (view?.owned ?? []).flatMap((o) => {
    const def = accessoryById(o.id);
    return def ? [{ def, canWear: o.canWear, worn: view?.equipped[def.slot] === def.id }] : [];
  });
  items.sort(
    (a, b) =>
      ACCESSORY_SLOTS.indexOf(a.def.slot) - ACCESSORY_SLOTS.indexOf(b.def.slot) ||
      a.def.name[lang].localeCompare(b.def.name[lang], lang),
  );

  return (
    <View testID="inventory" style={styles.wrap}>
      <Text style={styles.title} accessibilityRole="header">
        {t("accessories.title")}
      </Text>
      {failed ? <Text style={styles.error}>{t("accessories.loadError")}</Text> : null}
      {items.length === 0 && view ? (
        <Text testID="inventory-empty" style={styles.note}>
          {t("accessories.empty")}
        </Text>
      ) : null}
      <View style={styles.grid}>
        {items.map(({ def, canWear, worn }) => (
          <Pressable
            key={def.id}
            testID={`accessory-${def.id}`}
            accessibilityRole="button"
            accessibilityState={{ selected: worn, disabled: !canWear }}
            disabled={!canWear}
            onPress={() => onToggle(def.id, def.slot, worn)}
            style={[
              styles.item,
              { borderColor: RARITY_COLOR[def.rarity] },
              worn && styles.itemWorn,
              !canWear && styles.itemLocked,
            ]}
          >
            <View style={[styles.swatch, { backgroundColor: def.look.color }]} />
            <Text style={styles.name}>{def.name[lang]}</Text>
            <Text style={[styles.rarity, { color: RARITY_COLOR[def.rarity] }]}>
              {t(`accessories.rarity.${def.rarity}`)} · {t(`accessories.slot.${def.slot}`)}
            </Text>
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
            <Text style={styles.action}>
              {worn ? t("accessories.takeOff") : canWear ? t("accessories.wear") : ""}
            </Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 10 },
  title: { fontSize: 18, fontWeight: "700", color: "#11181c" },
  note: { fontSize: 14, color: "#60646c" },
  error: { fontSize: 14, color: "#ce2c31" },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  item: {
    width: 150,
    gap: 3,
    padding: 10,
    borderRadius: 12,
    borderWidth: 2,
    backgroundColor: "#ffffff",
  },
  itemWorn: { backgroundColor: "#eef4ff" },
  itemLocked: { opacity: 0.5 },
  swatch: { width: 26, height: 26, borderRadius: 13, borderWidth: 1, borderColor: "#c7cad1" },
  name: { fontSize: 15, fontWeight: "700", color: "#11181c" },
  rarity: { fontSize: 12, fontWeight: "600" },
  bonus: { fontSize: 12, color: "#218358" },
  requires: { fontSize: 12, color: "#60646c" },
  action: { fontSize: 13, fontWeight: "700", color: "#3e63dd" },
});
