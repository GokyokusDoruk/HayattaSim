import {
  ACCESSORY_MERGE_COUNT,
  ACCESSORY_RARITIES,
  type AccessorySlot,
  accessoryById,
  accessorySellPrice,
  nextAccessoryRarity,
} from "@hayattasim/shared";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { Button } from "@/ui/form";

import { AccessoryDetails } from "./accessory-info";
import { RARITY_COLOR, rarityBorderStyle } from "./rarity-colors";
import { CATEGORY_TINT } from "./category-colors";
import type { useAccessories } from "./use-accessories";

type Accessories = ReturnType<typeof useAccessories>;

/**
 * Envanter (Doruk, 2026-10-29/30): kazanılan tüm aksesuarlar, aynı aksesuardan birden fazla olabilir
 * (xN). Karta dokununca Kuşan / Çıkar, Sat (yanında kazanılacak coin) ve 3 tane varsa Birleştir
 * düğmeleri açılır. Kart rengi aksesuarın verdiği özelliğe göredir.
 */
export function InventoryPanel({
  accessories,
  slot,
  onMerged,
}: {
  accessories: Accessories;
  /** Seçili slot: yalnız o slotun eşyaları gösterilir; kuşanılan eşya listede çıkmaz. */
  slot: AccessorySlot | null;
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
  // Seçili slotun, giyili olmayan eşyaları: nadirlik sırasına göre (en yüksek önce), sonra ada göre.
  const rarityRank = (r: (typeof items)[number]["def"]["rarity"]) => ACCESSORY_RARITIES.indexOf(r);
  const list = items
    .filter((i) => i.def.slot === slot && !i.worn)
    .sort(
      (a, b) =>
        rarityRank(b.def.rarity) - rarityRank(a.def.rarity) ||
        a.def.name[lang].localeCompare(b.def.name[lang], lang),
    );
  const wornInSlot = slot ? accessoryById(view?.equipped[slot] ?? "") : undefined;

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
          rarityBorderStyle(def.rarity),
          { backgroundColor: CATEGORY_TINT[def.category] },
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
          <View style={[styles.swatch, { backgroundColor: RARITY_COLOR[def.rarity] }]} />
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
      {slot === null ? (
        <Text testID="inventory-pick-slot" style={styles.hint}>
          {t("accessories.pickSlot")}
        </Text>
      ) : (
        <View testID={`inventory-slot-${slot}`} style={styles.section}>
          <Text style={styles.rarityTitle} accessibilityRole="header">
            {t(`accessories.slot.${slot}`)} ({list.length})
          </Text>
          {slot !== null && wornInSlot ? (
            // Kuşanılmış eşyanın özellikleri slotun altında görünür (Doruk, 2026-12-07).
            <View
              testID={`slot-worn-${slot}`}
              style={[
                styles.card,
                styles.wornCard,
                rarityBorderStyle(wornInSlot.rarity),
                { backgroundColor: CATEGORY_TINT[wornInSlot.category] },
              ]}
            >
              <Text style={styles.worn}>{t("accessories.worn")}</Text>
              <View style={[styles.swatch, { backgroundColor: RARITY_COLOR[wornInSlot.rarity] }]} />
              <AccessoryDetails def={wornInSlot} />
              <Button
                testID={`slot-takeoff-${slot}`}
                title={t("accessories.takeOffNamed", { name: wornInSlot.name[lang] })}
                variant="secondary"
                busy={busy}
                onPress={() => void act(() => accessories.toggle(wornInSlot.id, slot, true))}
              />
            </View>
          ) : null}
          {list.length === 0 && view ? (
            <Text testID="inventory-empty" style={styles.hint}>
              {t("accessories.noneForSlot")}
            </Text>
          ) : null}
          <View style={styles.grid}>{list.map(renderCard)}</View>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wornCard: { alignSelf: "stretch", gap: 6 },
  wrap: { gap: 10 },
  title: { fontSize: 18, fontWeight: "700", color: "#11181c" },
  hint: { fontSize: 13, color: "#60646c" },
  error: { fontSize: 14, color: "#ce2c31" },
  section: { gap: 8 },
  rarityTitle: { fontSize: 16, fontWeight: "800" },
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
