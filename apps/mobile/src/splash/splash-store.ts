import { useSyncExternalStore } from "react";

let done = false;
const listeners = new Set<() => void>();

/** Açılış animasyonu bitince çağrılır; pop-up'lar bundan önce açılmaz (Doruk, 2026-11-11). */
export function setSplashDone(value: boolean): void {
  if (done === value) return;
  done = value;
  for (const listener of listeners) listener();
}

export function useSplashDone(): boolean {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    () => done,
    () => true,
  );
}
