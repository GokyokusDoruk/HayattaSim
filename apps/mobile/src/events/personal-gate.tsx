import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";

import { authClient } from "@/auth/auth-context";

import { fetchPersonalEvent } from "./events-client";

/** Seçim bekleyen event gece yarısı değişebilir; kapı bu sıklıkla da yenilenir. */
const REFRESH_MS = 60_000;

interface PersonalGate {
  /** Bugünün seçimli eventi seçilmeyi bekliyor: diğer sayfalar kilitlidir (Doruk, 2026-10-20). */
  pending: boolean;
  /** Event ilk yüklenene kadar true; bu sırada sayfalar kilitlenmez ve yönlendirme yapılmaz. */
  loading: boolean;
  refresh(): void;
}

const GateContext = createContext<PersonalGate>({ pending: false, loading: false, refresh() {} });

/**
 * Oyuncu her gün bugünün seçimli eventini seçmeden başka sayfaya geçemez. Event okunamazsa ya da
 * oyuncuya event çıkmıyorsa kapı açık kalır: ağ hatası oyuncuyu kilitlememeli.
 */
export function PersonalGateProvider({
  children,
  enabled = true,
}: {
  children: ReactNode;
  /** Oyuncu oyuna girmeden (giriş, karakter oluşturma) event sorulmaz. */
  enabled?: boolean;
}) {
  const [state, setState] = useState<{ pending: boolean; loading: boolean }>({
    pending: false,
    loading: true,
  });
  const refresh = useCallback(() => {
    void fetchPersonalEvent(authClient).then(
      (event) => setState({ pending: !!event && !event.result, loading: false }),
      () => setState((s) => ({ pending: s.pending, loading: false })),
    );
  }, []);
  useEffect(() => {
    if (!enabled) {
      setState({ pending: false, loading: true });
      return;
    }
    refresh();
    const id = setInterval(refresh, REFRESH_MS);
    return () => clearInterval(id);
  }, [enabled, refresh]);

  const value = useMemo(() => ({ ...state, refresh }), [state, refresh]);
  return <GateContext.Provider value={value}>{children}</GateContext.Provider>;
}

export const usePersonalGate = () => useContext(GateContext);
