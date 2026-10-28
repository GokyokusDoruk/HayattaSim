import { accessoryById, accessorySuccessPct } from "@hayattasim/shared";
import { useFocusEffect } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { StyleSheet, Text, View } from "react-native";

import { authClient } from "@/auth/auth-context";
import { Dialog } from "@/ui/dialog";
import { Button, FormError } from "@/ui/form";

import {
  buyAccessory,
  fetchShop,
  type ShopErrorKey,
  type ShopOffer,
  shopErrorKey,
  type ShopView,
  timeUntil,
} from "./shop-client";

const RARITY_COLOR = { common: "#8b8d98", rare: "#3e63dd", legendary: "#e5a100" } as const;

/**
 * Günlük aksesuar mağazası (Doruk, 2026-10-29): her gün yenilenen üç ürün (sıradan, nadir, efsanevi).
 * Satın almadan önce onay sorulur; coin yetmezse uyarı çıkar.
 */
export function ShopPanel() {
  const { t, i18n } = useTranslation();
  const lang = i18n.language === "en" ? "en" : "tr";
  const [shop, setShop] = useState<ShopView | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [now, setNow] = useState(() => new Date());
  const [pending, setPending] = useState<ShopOffer | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<ShopErrorKey | null>(null);

  const load = useCallback(async () => {
    try {
      setShop(await fetchShop(authClient));
      setLoadFailed(false);
    } catch {
      setLoadFailed(true);
    }
  }, []);
  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  // Gece yarısı geçince yeni teklif gelsin: yenilenme anına varınca mağaza yeniden okunur.
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 30_000);
    return () => clearInterval(timer);
  }, []);
  const refreshesAt = shop?.refreshesAt;
  useEffect(() => {
    if (refreshesAt && now.getTime() >= new Date(refreshesAt).getTime()) void load();
  }, [now, refreshesAt, load]);

  const confirm = async () => {
    if (!pending) return;
    setBusy(true);
    setError(null);
    try {
      setShop(await buyAccessory(authClient, pending.accessoryId));
      setPending(null);
    } catch (err) {
      setError(shopErrorKey(err));
    }
    setBusy(false);
  };

  const left = shop ? timeUntil(shop.refreshesAt, now) : null;
  const pendingDef = pending ? accessoryById(pending.accessoryId) : undefined;

  return (
    <View testID="shop" style={styles.wrap}>
      <Text style={styles.title} accessibilityRole="header">
        {t("shop.title")}
      </Text>
      {shop ? (
        <Text testID="shop-coins" style={styles.meta}>
          {t("shop.coins", { count: shop.coins })}
          {left ? ` · ${t("shop.refreshesIn", left)}` : ""}
        </Text>
      ) : null}
      {loadFailed ? <Text style={styles.error}>{t("shop.loadError")}</Text> : null}
      {shop && shop.offers.length === 0 ? <Text style={styles.meta}>{t("shop.empty")}</Text> : null}
      {shop?.offers.map((offer) => {
        const def = accessoryById(offer.accessoryId);
        if (!def) return null;
        return (
          <View
            key={offer.accessoryId}
            testID={`shop-offer-${offer.accessoryId}`}
            style={[styles.card, { borderColor: RARITY_COLOR[offer.rarity] }]}
          >
            <View style={[styles.swatch, { backgroundColor: def.look.color }]} />
            <View style={styles.info}>
              <Text style={styles.name}>{def.name[lang]}</Text>
              <Text style={[styles.rarity, { color: RARITY_COLOR[offer.rarity] }]}>
                {t(`accessories.rarity.${offer.rarity}`)} · {t(`accessories.slot.${def.slot}`)}
              </Text>
              <Text style={styles.bonus}>
                {t("accessories.bonus", {
                  pct: accessorySuccessPct(def),
                  category: t(`categories.${def.category}`),
                })}
              </Text>
              {def.requires?.profession ? (
                <Text style={styles.meta}>
                  {t("accessories.requiresProfession", {
                    profession: t(`profession.names.${def.requires.profession}`),
                  })}
                </Text>
              ) : null}
            </View>
            {offer.owned ? (
              <Text testID={`shop-owned-${offer.accessoryId}`} style={styles.owned}>
                {t("shop.owned")}
              </Text>
            ) : (
              <Button
                testID={`shop-buy-${offer.accessoryId}`}
                title={t("shop.buy", { price: offer.price })}
                onPress={() => {
                  setError(null);
                  setPending(offer);
                }}
              />
            )}
          </View>
        );
      })}
      <Dialog
        visible={pending !== null}
        testID="shop-confirm"
        title={t("shop.confirmTitle")}
        onClose={() => setPending(null)}
      >
        <Text style={styles.meta}>
          {t("shop.confirm", {
            name: pendingDef?.name[lang] ?? "",
            price: pending?.price ?? 0,
          })}
        </Text>
        {error ? <FormError>{t(`shop.errors.${error}`)}</FormError> : null}
        <Button
          testID="shop-confirm-yes"
          title={t("shop.confirmYes")}
          busy={busy}
          onPress={() => void confirm()}
        />
        <Button
          testID="shop-confirm-no"
          title={t("shop.confirmNo")}
          variant="secondary"
          onPress={() => setPending(null)}
        />
      </Dialog>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 12 },
  title: { fontSize: 24, fontWeight: "700", color: "#11181c" },
  meta: { fontSize: 14, color: "#60646c" },
  error: { fontSize: 14, color: "#ce2c31" },
  card: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 14,
    borderRadius: 14,
    borderWidth: 2,
    backgroundColor: "#ffffff",
    flexWrap: "wrap",
  },
  swatch: { width: 36, height: 36, borderRadius: 18, borderWidth: 1, borderColor: "#c7cad1" },
  info: { flex: 1, minWidth: 160, gap: 2 },
  name: { fontSize: 17, fontWeight: "700", color: "#11181c" },
  rarity: { fontSize: 13, fontWeight: "600" },
  bonus: { fontSize: 13, color: "#218358" },
  owned: { fontSize: 14, fontWeight: "700", color: "#218358" },
});
