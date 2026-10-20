import { useFocusEffect } from "expo-router";
import { type Dispatch, type SetStateAction, useCallback, useState } from "react";

import { authClient } from "@/auth/auth-context";

import { fetchCoins } from "./coins-client";

/**
 * Coin bakiyesi; ekrana dönünce yenilenir. Hiç okunamadıysa null (düğme sayısız kalır). Harcama yapan
 * bileşen yeni bakiyeyi ikinci değerle bildirir.
 */
export function useCoins(): [number | null, Dispatch<SetStateAction<number | null>>] {
  const [coins, setCoins] = useState<number | null>(null);
  const load = useCallback(async () => {
    try {
      setCoins((await fetchCoins(authClient)).coins);
    } catch {
      // Bakiye bir an okunamazsa son bilinen değer kalır; düğme yazısı zıplamasın.
    }
  }, []);
  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );
  return [coins, setCoins];
}
