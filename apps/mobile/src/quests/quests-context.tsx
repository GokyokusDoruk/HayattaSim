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
import { useShowQuestNotice } from "@/realtime/realtime-context";

import { collectQuest, fetchQuests, type Quest, type QuestsOverview } from "./quests-client";

/** Görev listesi bu sıklıkla yenilenir (biten görev kartı için). */
const POLL_MS = 15_000;

interface QuestsValue {
  overview: QuestsOverview | null;
  /** Bakiye ya da görevler değişmiş olabilir: listeyi hemen yeniler. */
  refresh(): Promise<void>;
  /** Biten görevin coinini alır; ağ hatasında listeyi yeniden okur. */
  collect(id: string): Promise<void>;
  /** Günün giriş ödülü notu (yalnızca ilk açılışta). */
  loginNote: number | null;
}

const QuestsContext = createContext<QuestsValue | null>(null);

/**
 * Görevlerin tek kaynağı: Görevler sekmesi, coin sayacı ve "görev bitti" kartı buradan beslenir. Liste
 * girişte, her 15 saniyede ve `refresh` ile yenilenir; daha önce açık görünen bir görev biterse
 * ekranın üstünde kart çıkar (Doruk, 2026-10-20).
 */
export function QuestsProvider({ children }: { children: ReactNode }) {
  const { state } = useAuth();
  const signedIn = state.status === "signedIn";
  const showQuest = useShowQuestNotice();
  const [overview, setOverview] = useState<QuestsOverview | null>(null);
  const [loginNote, setLoginNote] = useState<number | null>(null);
  // Bilinen görevlerin bitmiş olup olmadığı; ilk okumada kart çıkmaz.
  const known = useRef<Map<string, boolean> | null>(null);
  const notify = useRef(showQuest);
  notify.current = showQuest;

  const apply = useCallback((res: QuestsOverview) => {
    setOverview(res);
    if (res.loginReward.new) setLoginNote(res.loginReward.coins);
    const before = known.current;
    const next = new Map<string, boolean>();
    for (const period of ["daily", "weekly", "seasonal"] as const) {
      for (const quest of res[period]) {
        next.set(quest.id, quest.completed);
        if (before && before.get(quest.id) === false && quest.completed) {
          notify.current({ period, title: quest.title });
        }
      }
    }
    known.current = next;
  }, []);

  const refresh = useCallback(async () => {
    try {
      apply(await fetchQuests(authClient));
    } catch {
      // Görevler okunamazsa (ör. henüz karakter yok) son bilinen liste kalır.
    }
  }, [apply]);

  const collect = useCallback(
    async (id: string) => {
      try {
        const res = await collectQuest(authClient, id);
        const swap = (list: Quest[]) => list.map((q) => (q.id === id ? res.quest : q));
        setOverview((old) =>
          old
            ? {
                ...old,
                coins: res.coins,
                daily: swap(old.daily),
                weekly: swap(old.weekly),
                seasonal: swap(old.seasonal),
              }
            : old,
        );
      } catch {
        await refresh();
      }
    },
    [refresh],
  );

  useEffect(() => {
    if (!signedIn) {
      known.current = null;
      setOverview(null);
      return;
    }
    void refresh();
    const id = setInterval(() => void refresh(), POLL_MS);
    return () => clearInterval(id);
  }, [signedIn, refresh]);

  return (
    <QuestsContext.Provider value={{ overview, refresh, collect, loginNote }}>
      {children}
    </QuestsContext.Provider>
  );
}

export function useQuests(): QuestsValue {
  const value = useContext(QuestsContext);
  if (!value) throw new Error("useQuests needs QuestsProvider");
  return value;
}
