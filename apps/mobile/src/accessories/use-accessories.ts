import { useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";

import { authClient } from "@/auth/auth-context";

import {
  type AccessoriesView,
  type AccessoryErrorKey,
  accessoryErrorKey,
  equipAccessory,
  fetchAccessories,
  mergeAccessory,
  saveOutfit,
  sellAccessory,
  unequipAccessory,
  wearOutfit,
} from "./accessories-client";

/** Envanter ve giyilenler; ekrana dönünce yenilenir. Okunamadıysa `failed`. */
export function useAccessories() {
  const [view, setView] = useState<AccessoriesView | null>(null);
  const [failed, setFailed] = useState(false);
  const [error, setError] = useState<AccessoryErrorKey | null>(null);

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

  /** İşlemi çalıştırır; başarıda yeni görünümü yazar, hatada hata anahtarını. */
  const run = useCallback(async <T extends AccessoriesView>(op: () => Promise<T>) => {
    try {
      const next = await op();
      setView(next);
      setError(null);
      return next;
    } catch (err) {
      setError(accessoryErrorKey(err));
      return null;
    }
  }, []);

  /** Giyiliyse çıkarır, değilse giyer (aynı slottakinin yerine geçer). */
  const toggle = useCallback(
    (accessoryId: string, slot: Parameters<typeof unequipAccessory>[1], worn: boolean) =>
      run(() =>
        worn ? unequipAccessory(authClient, slot) : equipAccessory(authClient, accessoryId),
      ),
    [run],
  );
  const sell = useCallback(
    (accessoryId: string) => run(() => sellAccessory(authClient, accessoryId)),
    [run],
  );
  const merge = useCallback(
    (accessoryId: string) => run(() => mergeAccessory(authClient, accessoryId)),
    [run],
  );

  const outfits = {
    save: (index: number) => run(() => saveOutfit(authClient, index)),
    wear: (index: number) => run(() => wearOutfit(authClient, index)),
  };

  return {
    view,
    outfits,
    failed,
    error,
    clearError: () => setError(null),
    toggle,
    sell,
    merge,
    reload: load,
  };
}
