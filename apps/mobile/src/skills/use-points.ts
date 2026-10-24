import { useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";

import { authClient } from "@/auth/auth-context";

import {
  fetchPoints,
  type PointsErrorKey,
  pointsErrorKey,
  type PointsOverview,
} from "./skills-client";

type State =
  { status: "loading" } | { status: "error" } | { status: "ready"; points: PointsOverview };

/**
 * Oyuncunun puanlarını yükler. `run` bir işlemi (beceri açma, yatırım) çalıştırır ve sunucunun
 * döndürdüğü güncel durumu gösterir; hata olursa kodunu döner.
 */
export function usePoints() {
  const [state, setState] = useState<State>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<PointsErrorKey | null>(null);

  // Sekmeler açık kaldığından ekran her odaklandığında yenilenir: başka ekranda (task toplama,
  // olay, takas) değişen puanlar yetenek ağacında da güncel görünür. Veri varken "yükleniyor"
  // göstermeden arka planda yenilenir.
  useFocusEffect(
    useCallback(() => {
      let active = true;
      if (attempt > 0) setState({ status: "loading" });
      fetchPoints(authClient).then(
        (points) => active && setState({ status: "ready", points }),
        () => active && setState((prev) => (prev.status === "ready" ? prev : { status: "error" })),
      );
      return () => {
        active = false;
      };
    }, [attempt]),
  );

  const run = useCallback(async (key: string, action: () => Promise<PointsOverview>) => {
    setBusy(key);
    setError(null);
    try {
      setState({ status: "ready", points: await action() });
      return true;
    } catch (err) {
      setError(pointsErrorKey(err));
      return false;
    } finally {
      setBusy(null);
    }
  }, []);

  return { state, busy, error, run, reload: () => setAttempt((n) => n + 1) };
}
