import { useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";

import { authClient } from "@/auth/auth-context";

import {
  type AccessoriesView,
  equipAccessory,
  fetchAccessories,
  unequipAccessory,
} from "./accessories-client";

/** Envanter ve giyilenler; ekrana dönünce yenilenir. Okunamadıysa null. */
export function useAccessories() {
  const [view, setView] = useState<AccessoriesView | null>(null);
  const [failed, setFailed] = useState(false);

  const load = useCallback(async () => {
    try {
      setView(await fetchAccessories(authClient));
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }, []);
  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  /** Giyiliyse çıkarır, değilse giyer (aynı slottakinin yerine geçer). */
  const toggle = useCallback(
    async (accessoryId: string, slot: Parameters<typeof unequipAccessory>[1], worn: boolean) => {
      try {
        setView(
          worn
            ? await unequipAccessory(authClient, slot)
            : await equipAccessory(authClient, accessoryId),
        );
        setFailed(false);
      } catch {
        setFailed(true);
      }
    },
    [],
  );

  return { view, failed, toggle };
}
