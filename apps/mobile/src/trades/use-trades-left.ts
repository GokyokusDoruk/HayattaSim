import { useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";

import { authClient } from "@/auth/auth-context";

import { fetchTrades } from "./trades-client";

/** Bugün kalan takas hakkı; ekrana dönünce yenilenir. Okunamazsa null (düğme sayısız kalır). */
export function useTradesLeft(): number | null {
  const [left, setLeft] = useState<number | null>(null);
  const load = useCallback(async () => {
    try {
      setLeft((await fetchTrades(authClient)).remainingToday);
    } catch {
      // Bir an okunamazsa son bilinen değer kalır; düğme yazısı zıplamasın.
    }
  }, []);
  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );
  return left;
}
