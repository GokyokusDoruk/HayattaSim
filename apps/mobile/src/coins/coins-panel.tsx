import { SPEED_UP_COIN_COST_PER_HOUR } from "@hayattasim/shared";
import { useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { useTranslation } from "react-i18next";
import { StyleSheet, Text, View } from "react-native";

import { authClient } from "@/auth/auth-context";
import { Screen } from "@/layout/screen";
import { Button, FormError } from "@/ui/form";

import {
  buyFriendSlot,
  buyTaskSlot,
  type CoinErrorKey,
  coinErrorKey,
  type CoinsOverview,
  fetchCoins,
} from "./coins-client";

type Purchase = "taskSlot" | "friendSlot";

/**
 * Coin sayfası (game-rules §11): bakiye, kalıcı task slotu ve arkadaş yeri satın alma (onaylı),
 * son coin hareketleri.
 */
export function CoinsPanel() {
  const { t } = useTranslation();
  const [overview, setOverview] = useState<CoinsOverview | null>(null);
  const [confirming, setConfirming] = useState<Purchase | null>(null);
  const [busy, setBusy] = useState(false);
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

  const buy = async (purchase: Purchase) => {
    setBusy(true);
    setError(null);
    try {
      setOverview(
        await (purchase === "taskSlot" ? buyTaskSlot(authClient) : buyFriendSlot(authClient)),
      );
    } catch (err) {
      setError(coinErrorKey(err));
      void load();
    } finally {
      setConfirming(null);
      setBusy(false);
    }
  };

  const offer = (purchase: Purchase, price: number | null) => {
    if (price === null) return <Text style={styles.hint}>{t("coins.maxed")}</Text>;
    if (confirming === purchase) {
      return (
        <View testID={`coins-confirm-${purchase}`} style={styles.confirm}>
          <Text style={styles.confirmText}>
            {t(purchase === "taskSlot" ? "coins.confirmTaskSlot" : "coins.confirmFriendSlot", {
              price,
            })}
          </Text>
          <Button
            testID="coins-confirm-yes"
            title={t("coins.confirmYes")}
            busy={busy}
            onPress={() => void buy(purchase)}
          />
          <Button
            testID="coins-confirm-no"
            title={t("coins.confirmNo")}
            variant="secondary"
            onPress={() => setConfirming(null)}
          />
        </View>
      );
    }
    return (
      <Button
        testID={`coins-buy-${purchase}`}
        title={t(purchase === "taskSlot" ? "coins.buyTaskSlot" : "coins.buyFriendSlot", { price })}
        onPress={() => {
          setError(null);
          setConfirming(purchase);
        }}
      />
    );
  };

  return (
    <Screen>
      <Text testID="coins-balance" style={styles.balance}>
        {t("coins.balance", { count: overview?.coins ?? 0 })}
      </Text>
      <Text style={styles.rule}>{t("coins.rule", { perHour: SPEED_UP_COIN_COST_PER_HOUR })}</Text>
      {error ? <FormError>{t(`coins.errors.${error}`)}</FormError> : null}
      {overview ? (
        <>
          <View style={styles.card}>
            <Text testID="coins-task-slots" style={styles.cardTitle}>
              {t("coins.taskSlots", { count: overview.taskSlots })}
            </Text>
            {offer("taskSlot", overview.nextTaskSlotPrice)}
          </View>
          <View style={styles.card}>
            <Text testID="coins-friend-slots" style={styles.cardTitle}>
              {t("coins.friendSlots", { count: overview.friendSlots })}
            </Text>
            {offer("friendSlot", overview.nextFriendSlotPrice)}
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
        </>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  balance: { fontSize: 32, fontWeight: "700", color: "#11181c" },
  rule: { fontSize: 15, color: "#60646c" },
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
  confirm: { gap: 10 },
  confirmText: { fontSize: 15, color: "#11181c" },
  row: { flexDirection: "row", justifyContent: "space-between" },
  rowText: { fontSize: 15, color: "#11181c" },
  plus: { color: "#2f9e57", fontWeight: "600" },
  minus: { color: "#e5484d", fontWeight: "600" },
});
