import { useSyncExternalStore } from "react";

import type { KeyValueStorage } from "@/i18n/language-store";

/** Günün olayının açılış gösterisini görmüş hesaplar; değer son görülen olayın bitiş anıdır. */
export const revealKey = (accountId: string) => `hayattasim.dailyEventReveal.${accountId}`;

/** Okunamazsa gösteri görülmemiş sayılır: bir kez fazla göstermek zarar vermez. */
export async function loadRevealSeen(
  storage: KeyValueStorage,
  accountId: string,
  eventKey: string,
): Promise<boolean> {
  try {
    return (await storage.getItem(revealKey(accountId))) === eventKey;
  } catch {
    return false;
  }
}

export async function saveRevealSeen(
  storage: KeyValueStorage,
  accountId: string,
  eventKey: string,
): Promise<void> {
  try {
    await storage.setItem(revealKey(accountId), eventKey);
  } catch {
    // Kaydedilemese de bu oturumda gösteri tekrar açılmaz.
  }
}

let revealing = false;
const listeners = new Set<() => void>();

/** Gösteri açıkken seçimli olay karşılama penceresi bekler; iki pencere üst üste binmez. */
export function setRevealing(value: boolean): void {
  if (revealing === value) return;
  revealing = value;
  for (const listener of listeners) listener();
}

export function useRevealing(): boolean {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    () => revealing,
    () => false,
  );
}
