import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";

import { authClient, useAuth } from "@/auth/auth-context";
import { useShowFriendRequestNotice } from "@/realtime/realtime-context";

import { fetchFriends } from "./friends-client";

/** Gelen arkadaşlık istekleri bu sıklıkla yoklanır (kart ve sekme rozeti için). */
const POLL_MS = 15_000;

interface SocialValue {
  /** Bekleyen gelen arkadaşlık isteği sayısı. */
  incoming: number;
  /** İstek kabul/ret/engel sonrası sayıyı hemen yeniler. */
  refresh(): Promise<void>;
}

const SocialContext = createContext<SocialValue | null>(null);

/**
 * Gelen arkadaşlık isteklerinin sayısı: sekme rozeti buradan beslenir. Liste girişte ve 15 saniyede bir
 * yenilenir; yeni bir istek gelirse ekranın üstünde kart çıkar (Doruk, T40).
 */
export function SocialProvider({ children }: { children: ReactNode }) {
  const { state } = useAuth();
  // Misafirlerin arkadaşlığı yoktur (API 403 verir), yoklama yapılmaz.
  const signedIn = state.status === "signedIn" && !state.account.isGuest;
  const showRequest = useShowFriendRequestNotice();
  const notify = useRef(showRequest);
  notify.current = showRequest;
  const [incoming, setIncoming] = useState(0);
  // Bilinen istek kimlikleri; ilk okumada kart çıkmaz.
  const known = useRef<Set<string> | null>(null);

  const refresh = useCallback(async () => {
    try {
      const res = await fetchFriends(authClient);
      setIncoming(res.incoming.length);
      const before = known.current;
      const next = new Set(res.incoming.map((r) => r.id));
      if (before) {
        const fresh = res.incoming.find((r) => !before.has(r.id));
        if (fresh) notify.current(fresh.player.name);
      }
      known.current = next;
    } catch {
      // Okunamazsa son bilinen sayı kalır (ör. henüz karakter yok).
    }
  }, []);

  useEffect(() => {
    if (!signedIn) {
      known.current = null;
      setIncoming(0);
      return;
    }
    void refresh();
    const id = setInterval(() => void refresh(), POLL_MS);
    return () => clearInterval(id);
  }, [signedIn, refresh]);

  return <SocialContext.Provider value={{ incoming, refresh }}>{children}</SocialContext.Provider>;
}

export function useSocial(): SocialValue {
  const value = useContext(SocialContext);
  if (!value) throw new Error("useSocial needs SocialProvider");
  return value;
}
