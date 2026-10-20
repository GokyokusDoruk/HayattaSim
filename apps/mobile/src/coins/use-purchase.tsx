import { useRouter } from "expo-router";
import { type ReactNode, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Text } from "react-native";

import { authClient } from "@/auth/auth-context";
import { Dialog } from "@/ui/dialog";
import { Button, FormError } from "@/ui/form";

import {
  buyFriendSlot,
  buyTaskSlot,
  buyTradeTaxFree,
  type CoinErrorKey,
  coinErrorKey,
  type CoinsOverview,
} from "./coins-client";

export type PurchaseKind = "taskSlot" | "friendSlot" | "taxFree";

const BUY = {
  taskSlot: buyTaskSlot,
  friendSlot: buyFriendSlot,
  taxFree: buyTradeTaxFree,
} as const;

/**
 * Coinle satın alma akışı (Doruk, T41): düğmeye her zaman basılabilir. Coin yetiyorsa "bu kadar coin
 * karşılığı satın almak istiyor musun" penceresi açılır; yetmiyorsa Kasa açılır ve orada coin satın
 * alma yeri gösterilir. `press` düğmeye bağlanır, `dialog` ekrana konur.
 */
export function usePurchase({
  kind,
  price,
  coins,
  slot,
  onBought,
}: {
  kind: PurchaseKind;
  /** Fiyat; satılamıyorsa (son hak alındı) null. */
  price: number | null;
  /** Bilinen coin bakiyesi; bilinmiyorsa null (sunucu yine de kontrol eder). */
  coins: number | null;
  /** Task slotunda satın alınacak slotun sırası (ör. 4). */
  slot?: number;
  onBought(overview: CoinsOverview): void;
}): { press(): void; dialog: ReactNode } {
  const { t } = useTranslation();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<CoinErrorKey | null>(null);
  // Satın alma sonrası fiyat null olur; pencere kapanırken eski fiyat görünsün.
  const shownPrice = useRef(price ?? 0);
  if (price !== null) shownPrice.current = price;

  const press = () => {
    if (price === null) return;
    if (coins !== null && coins < price) {
      router.push({ pathname: "/coins", params: { short: "1" } });
      return;
    }
    setError(null);
    setOpen(true);
  };
  const buy = async () => {
    setBusy(true);
    setError(null);
    try {
      const overview = await BUY[kind](authClient);
      setOpen(false);
      onBought(overview);
    } catch (err) {
      const key = coinErrorKey(err);
      if (key === "NOT_ENOUGH_COINS") {
        setOpen(false);
        router.push({ pathname: "/coins", params: { short: "1" } });
      } else {
        setError(key);
      }
    } finally {
      setBusy(false);
    }
  };

  const dialog = (
    <Dialog
      visible={open}
      title={t("coins.purchase.title")}
      testID="purchase-dialog"
      onClose={() => setOpen(false)}
    >
      <Text style={{ fontSize: 15, color: "#11181c" }}>
        {t(`coins.purchase.${kind}`, { price: shownPrice.current, n: slot ?? 0 })}{" "}
        {t("coins.purchase.balance", { coins: coins ?? 0 })}
      </Text>
      {error ? <FormError>{t(`coins.errors.${error}`)}</FormError> : null}
      <Button
        testID="purchase-yes"
        title={t("coins.purchase.yes", { price: shownPrice.current })}
        busy={busy}
        onPress={() => void buy()}
      />
      <Button
        testID="purchase-no"
        title={t("coins.confirmNo")}
        variant="secondary"
        onPress={() => setOpen(false)}
      />
    </Dialog>
  );
  return { press, dialog };
}
