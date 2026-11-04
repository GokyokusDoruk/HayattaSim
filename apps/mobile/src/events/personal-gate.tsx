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
  /** Bugünün seçimli eventi seçilmeyi bekliyor: ana ekran yerine Olaylar açılır (Doruk, 2026-10-20). */
  pending: boolean;
  /** Event ilk yüklenene kadar true; bu sırada sekmeler kilitlenmez ve yönlendirme yapılmaz. */
  loading: boolean;
  refresh(): void;
}

const GateContext = createContext<PersonalGate>({ pending: false, loading: false, refresh() {} });

/**
 * Oyuncu her gün bugünün seçimli eventini seçmeden ana ekrana geçemez. Event okunamazsa ya da
 * oyuncuya event çıkmıyorsa kapı açık kalır: ağ hatası oyuncuyu kilitlememeli.
 */
export function PersonalGateProvider({
  children,
  enabled = true,
}: {
  children: ReactNode;
  /** Oyuncu oyundayken (giriş yapmış, karakteri hazır) sorulur; değilse kapı açıktır. */
  enabled?: boolean;
}) {
  const [state, setState] = useState<{ pending: boolean; loading: boolean }>({
    pending: false,
    loading: true,
  });
  const refresh = useCallback(() => {
    if (!enabled) {
      setState({ pending: false, loading: false });
      return;
    }
    void fetchPersonalEvent(authClient).then(
      (event) => setState({ pending: !!event && !event.result, loading: false }),
      () => setState((s) => ({ pending: s.pending, loading: false })),
    );
  }, [enabled]);
  useEffect(() => {
    refresh();
    const id = setInterval(refresh, REFRESH_MS);
    return () => clearInterval(id);
  }, [refresh]);

  const value = useMemo(() => ({ ...state, refresh }), [state, refresh]);
  return <GateContext.Provider value={value}>{children}</GateContext.Provider>;
}

export const usePersonalGate = () => useContext(GateContext);
