import { SPEED_UP_COIN_COST_PER_HOUR } from "@hayattasim/shared";
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useState } from "react";
import { useTranslation } from "react-i18next";
import { StyleSheet, Text, View } from "react-native";

import { authClient } from "@/auth/auth-context";
import { Screen } from "@/layout/screen";
import { Button, FormError } from "@/ui/form";

import { type CoinErrorKey, coinErrorKey, type CoinsOverview, fetchCoins } from "./coins-client";
import { usePurchase } from "./use-purchase";

/**
 * Kasa (game-rules §11, Doruk T41): bakiye, kalıcı task slotu, arkadaş yeri ve takas vergisini sıfırlama
 * satın alma (onaylı), gerçek parayla coin satın alma yeri (yakında) ve son coin hareketleri. Başka
 * bir ekrandan coini yetmediği için gelindiyse (`short`) üstte uyarı çıkar.
 */
export function CoinsPanel() {
  const { t } = useTranslation();
  const router = useRouter();
  const { short } = useLocalSearchParams<{ short?: string }>();
  const [overview, setOverview] = useState<CoinsOverview | null>(null);
  const [error, setError] = useState<CoinErrorKey | null>(null);

  const load = useCallback(async () => {
    try {
      setOverview(await fetchCoins(authClient));
    } catch (err) {
      setError(coinErrorKey(err));
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const coins = overview?.coins ?? null;
  const taskSlot = usePurchase({
    kind: "taskSlot",
    price: overview?.nextTaskSlotPrice ?? null,
    coins,
    slot: (overview?.taskSlots ?? 3) + 1,
    onBought: setOverview,
  });
  const friendSlot = usePurchase({
    kind: "friendSlot",
    price: overview?.nextFriendSlotPrice ?? null,
    coins,
    onBought: setOverview,
  });
  const taxFree = usePurchase({
    kind: "taxFree",
    price: overview?.tradeTaxFreePrice ?? null,
    coins,
    onBought: setOverview,
  });

  return (
    <Screen>
      <Text testID="coins-balance" style={styles.balance}>
        {t("coins.balance", { count: overview?.coins ?? 0 })}
      </Text>
      {short ? (
        <Text testID="coins-short" style={styles.short}>
          {t("coins.short")}
        </Text>
      ) : null}
      <Text style={styles.rule}>{t("coins.rule", { perHour: SPEED_UP_COIN_COST_PER_HOUR })}</Text>
      {error ? <FormError>{t(`coins.errors.${error}`)}</FormError> : null}
      {overview ? (
        <>
          <View style={styles.card}>
            <Text testID="coins-task-slots" style={styles.cardTitle}>
              {t("coins.taskSlots", { count: overview.taskSlots })}
            </Text>
            {overview.nextTaskSlotPrice === null ? (
              <Text style={styles.hint}>{t("coins.maxed")}</Text>
            ) : (
              <Button
                testID="coins-buy-taskSlot"
                title={t("coins.buyTaskSlot", {
                  n: overview.taskSlots + 1,
                  price: overview.nextTaskSlotPrice,
                })}
                onPress={taskSlot.press}
              />
            )}
          </View>
          <View style={styles.card}>
            <Text testID="coins-friend-slots" style={styles.cardTitle}>
              {t("coins.friendSlots", { count: overview.friendSlots })}
            </Text>
            {overview.nextFriendSlotPrice === null ? (
              <Text style={styles.hint}>{t("coins.maxed")}</Text>
            ) : (
              <Button
                testID="coins-buy-friendSlot"
                title={t("coins.buyFriendSlot", { price: overview.nextFriendSlotPrice })}
                onPress={friendSlot.press}
              />
            )}
          </View>
          <View style={styles.card}>
            <Text style={styles.cardTitle}>{t("coins.tradeTax")}</Text>
            {overview.tradeTaxFreePrice === null ? (
              <Text testID="coins-tax-free-owned" style={styles.hint}>
                {t("coins.tradeTaxOwned")}
              </Text>
            ) : (
              <>
                <Text style={styles.hint}>{t("coins.tradeTaxHint")}</Text>
                <Button
                  testID="coins-buy-taxFree"
                  title={t("coins.buyTaxFree", { price: overview.tradeTaxFreePrice })}
                  onPress={taxFree.press}
                />
              </>
            )}
          </View>
          <View style={[styles.card, short ? styles.cardHighlight : null]}>
            <Text style={styles.cardTitle}>{t("coins.buyCoinsTitle")}</Text>
            <Text style={styles.hint}>{t("coins.buyCoinsHint")}</Text>
            <Button
              testID="coins-buy-coins"
              title={t("coins.buyCoins")}
              variant="secondary"
              onPress={() => router.push("/coin-shop")}
            />
          </View>
          <View testID="coins-history" style={styles.card}>
            <Text style={styles.cardTitle}>{t("coins.history")}</Text>
            {overview.history.length === 0 ? (
              <Text style={styles.hint}>{t("coins.noHistory")}</Text>
            ) : (
              overview.history.map((h) => (
                <View key={h.id} style={styles.row}>
                  <Text style={styles.rowText}>{t(`coins.reasons.${h.reason}`)}</Text>
                  <Text style={[styles.rowText, h.delta < 0 ? styles.minus : styles.plus]}>
                    {h.delta > 0 ? `+${h.delta}` : h.delta}
                  </Text>
                </View>
              ))
            )}
          </View>
          {taskSlot.dialog}
          {friendSlot.dialog}
          {taxFree.dialog}
        </>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  balance: { fontSize: 32, fontWeight: "700", color: "#11181c" },
  rule: { fontSize: 15, color: "#60646c" },
  short: {
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#f0c45a",
    backgroundColor: "#fff8e6",
    fontSize: 15,
    fontWeight: "600",
    color: "#11181c",
  },
  cardHighlight: { borderColor: "#f0c45a", borderWidth: 2 },
  card: {
    gap: 10,
    padding: 14,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#e0e1e6",
    backgroundColor: "#ffffff",
  },
  cardTitle: { fontSize: 17, fontWeight: "700", color: "#11181c" },
  hint: { fontSize: 14, color: "#60646c" },
  row: { flexDirection: "row", justifyContent: "space-between" },
  rowText: { fontSize: 15, color: "#11181c" },
  plus: { color: "#2f9e57", fontWeight: "600" },
  minus: { color: "#e5484d", fontWeight: "600" },
});
