import {
  ACCESSORY_MERGE_COUNT,
  ACCESSORY_SLOTS,
  type AccessoryRarity,
  accessoryById,
  accessorySellPrice,
  nextAccessoryRarity,
  type TaskCategory,
} from "@hayattasim/shared";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { Button } from "@/ui/form";

import { AccessoryDetails } from "./accessory-info";
import { CATEGORY_COLOR, CATEGORY_TINT } from "./category-colors";
import type { useAccessories } from "./use-accessories";

const RARITY_DESC: AccessoryRarity[] = ["legendary", "rare", "common"];
const CATEGORY_ORDER: TaskCategory[] = [
  "physical",
  "mental",
  "financial",
  "religion",
  "team",
  "ideology",
];
const RARITY_STYLE = {
  legendary: { color: "#b7791f" },
  rare: { color: "#3e63dd" },
  common: { color: "#60646c" },
} as const;

/** Çerçeve nadirliği gösterir (Doruk, 2026-11-14); kartın zemini yine kategorinin rengidir. */
const RARITY_BORDER: Record<AccessoryRarity, string> = {
  common: "#9aa0a8",
  rare: "#3e63dd",
  legendary: "#e5a000",
};

type Accessories = ReturnType<typeof useAccessories>;

/**
 * Envanter (Doruk, 2026-10-29/30): kazanılan tüm aksesuarlar, aynı aksesuardan birden fazla olabilir
 * (xN). Karta dokununca Kuşan / Çıkar, Sat (yanında kazanılacak coin) ve 5 tane varsa Birleştir
 * düğmeleri açılır. Kart rengi aksesuarın verdiği özelliğe göredir.
 */
export function InventoryPanel({
  accessories,
  onMerged,
}: {
  accessories: Accessories;
  /** Birleştirme sonucu yeni aksesuarın kimliğiyle bildirilir (pop-up için). */
  onMerged?(accessoryId: string): void;
}) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language === "en" ? "en" : "tr";
  const { view, failed, error } = accessories;
  const [selected, setSelected] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const items = (view?.owned ?? []).flatMap((o) => {
    const def = accessoryById(o.id);
    return def
      ? [
          {
            def,
            quantity: o.quantity,
            canWear: o.canWear,
            worn: view?.equipped[def.slot] === def.id,
          },
        ]
      : [];
  });
  items.sort(
    (a, b) =>
      ACCESSORY_SLOTS.indexOf(a.def.slot) - ACCESSORY_SLOTS.indexOf(b.def.slot) ||
      a.def.name[lang].localeCompare(b.def.name[lang], lang),
  );

  // Nadirliğe göre bölümler (efsanevi en üstte), her bölümde kategoriye göre alt gruplar.
  const sections = RARITY_DESC.flatMap((rarity) => {
    const inRarity = items.filter((i) => i.def.rarity === rarity);
    if (inRarity.length === 0) return [];
    const groups = CATEGORY_ORDER.flatMap((category) => {
      const list = inRarity.filter((i) => i.def.category === category);
      return list.length > 0 ? [{ category, list }] : [];
    });
    return [{ rarity, total: inRarity.reduce((n, i) => n + i.quantity, 0), groups }];
  });

  const act = async (op: () => Promise<unknown>) => {
    setBusy(true);
    await op();
    setBusy(false);
  };

  const renderCard = ({ def, quantity, canWear, worn }: (typeof items)[number]) => {
    const open = selected === def.id;
    const sell = accessorySellPrice(def.rarity);
    const next = nextAccessoryRarity(def.rarity);
    const canMerge = next !== null && quantity >= ACCESSORY_MERGE_COUNT;
    return (
      <View
        key={def.id}
        testID={`accessory-card-${def.id}`}
        style={[
          styles.card,
          {
            borderColor: RARITY_BORDER[def.rarity],
            backgroundColor: CATEGORY_TINT[def.category],
          },
          worn && styles.cardWorn,
          !canWear && styles.cardLocked,
        ]}
      >
        <Pressable
          testID={`accessory-${def.id}`}
          accessibilityRole="button"
          accessibilityState={{ selected: open }}
          onPress={() => setSelected(open ? null : def.id)}
          style={styles.cardTop}
        >
          <View style={[styles.swatch, { backgroundColor: def.look.color }]} />
          {quantity > 1 ? (
            <Text testID={`accessory-qty-${def.id}`} style={styles.qty}>
              x{quantity}
            </Text>
          ) : null}
          {worn ? <Text style={styles.worn}>{t("accessories.worn")}</Text> : null}
          <AccessoryDetails def={def} />
        </Pressable>
        {open ? (
          <View style={styles.actions}>
            {canWear ? (
              <Button
                testID={`accessory-wear-${def.id}`}
                title={worn ? t("accessories.takeOff") : t("accessories.wear")}
                variant={worn ? "secondary" : "primary"}
                busy={busy}
                onPress={() => void act(() => accessories.toggle(def.id, def.slot, worn))}
              />
            ) : (
              <Text style={styles.hint}>{t("accessories.cannotWear")}</Text>
            )}
            <Button
              testID={`accessory-sell-${def.id}`}
              title={t("accessories.sell", { coins: sell })}
              variant="secondary"
              busy={busy}
              onPress={() =>
                void act(async () => {
                  const res = await accessories.sell(def.id);
                  if (res && !res.owned.some((o) => o.id === def.id)) setSelected(null);
                })
              }
            />
            {next ? (
              <Button
                testID={`accessory-merge-${def.id}`}
                title={t("accessories.merge", {
                  count: ACCESSORY_MERGE_COUNT,
                  rarity: t(`accessories.rarity.${next}`),
                })}
                variant="secondary"
                busy={busy}
                onPress={() =>
                  void act(async () => {
                    const res = await accessories.merge(def.id);
                    if (res) onMerged?.(res.result);
                  })
                }
                disabled={!canMerge}
              />
            ) : null}
            {next && !canMerge ? (
              <Text style={styles.hint}>
                {t("accessories.mergeNeed", { count: ACCESSORY_MERGE_COUNT, have: quantity })}
              </Text>
            ) : null}
          </View>
        ) : null}
      </View>
    );
  };

  return (
    <View testID="inventory" style={styles.wrap}>
      <Text style={styles.title} accessibilityRole="header">
        {t("accessories.title")}
      </Text>
      <Text style={styles.hint}>{t("accessories.hint")}</Text>
      {failed ? <Text style={styles.error}>{t("accessories.loadError")}</Text> : null}
      {error ? (
        <Text testID="inventory-error" style={styles.error}>
          {t(`accessories.errors.${error}`)}
        </Text>
      ) : null}
      {items.length === 0 && view ? (
        <Text testID="inventory-empty" style={styles.hint}>
          {t("accessories.empty")}
        </Text>
      ) : null}
      {sections.map(({ rarity, total, groups }) => (
        <View key={rarity} testID={`inventory-rarity-${rarity}`} style={styles.section}>
          <Text style={[styles.rarityTitle, RARITY_STYLE[rarity]]} accessibilityRole="header">
            {t(`accessories.rarity.${rarity}`)} ({total})
          </Text>
          {groups.map(({ category, list }) => (
            <View
              key={category}
              testID={`inventory-group-${rarity}-${category}`}
              style={styles.group}
            >
              <View style={styles.groupHead}>
                <View style={[styles.dot, { backgroundColor: CATEGORY_COLOR[category] }]} />
                <Text style={styles.groupTitle}>{t(`categories.${category}`)}</Text>
              </View>
              <View style={styles.grid}>{list.map(renderCard)}</View>
            </View>
          ))}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 10 },
  title: { fontSize: 18, fontWeight: "700", color: "#11181c" },
  hint: { fontSize: 13, color: "#60646c" },
  error: { fontSize: 14, color: "#ce2c31" },
  section: { gap: 8 },
  rarityTitle: { fontSize: 16, fontWeight: "800" },
  group: { gap: 6 },
  groupHead: { flexDirection: "row", alignItems: "center", gap: 6 },
  dot: { width: 10, height: 10, borderRadius: 5 },
  groupTitle: { fontSize: 13, fontWeight: "700", color: "#3c3f45" },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  card: { width: 190, gap: 8, padding: 10, borderRadius: 12, borderWidth: 4 },
  cardWorn: { shadowColor: "#000", shadowOpacity: 0.18, shadowRadius: 6, elevation: 4 },
  cardLocked: { opacity: 0.55 },
  cardTop: { gap: 6 },
  swatch: { width: 24, height: 24, borderRadius: 12, borderWidth: 1, borderColor: "#c7cad1" },
  qty: {
    position: "absolute",
    right: 0,
    top: 0,
    fontSize: 14,
    fontWeight: "800",
    color: "#11181c",
  },
  worn: { fontSize: 11, fontWeight: "800", color: "#3e63dd" },
  actions: { gap: 6 },
});
