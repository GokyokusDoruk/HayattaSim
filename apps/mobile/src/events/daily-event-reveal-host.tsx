import AsyncStorage from "@react-native-async-storage/async-storage";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";

import { useSplashDone } from "@/splash/splash-store";
import { authClient, useAuth } from "@/auth/auth-context";
import { useTitle } from "@/tasks/task-text";

import { eventLines } from "./daily-event-banner";
import { eventTone } from "./daily-event-model";
import { DailyEventReveal } from "./daily-event-reveal";
import { fetchTodayEvent, type TodayEvent } from "./events-client";
import { loadRevealSeen, saveRevealSeen, setRevealing } from "./reveal-store";

/**
 * Günün olayının açılış gösterisi Olaylar sayfasından ayrıldı (Doruk, 2026-11-10): oyuncu içeri
 * girer girmez, hangi sayfada olursa olsun, o gün ilk kez gösterilir. Seçimli olay yönlendirmesi
 * ve karşılama penceresi gösteri kapanana kadar bekler.
 */
export function DailyEventRevealHost() {
  const { t } = useTranslation();
  const title = useTitle();
  const { state } = useAuth();
  const accountId = state.status === "signedIn" ? state.account.id : null;
  const [today, setToday] = useState<TodayEvent | null>(null);
  const [open, setOpen] = useState(false);
  const splashDone = useSplashDone();

  useEffect(() => {
    if (!accountId || !splashDone) return;
    let active = true;
    setRevealing(true); // Karar verilene kadar diğer pencereler beklesin.
    void (async () => {
      try {
        const data = await fetchTodayEvent(authClient);
        const seen = await loadRevealSeen(AsyncStorage, accountId, data.endsAt);
        if (!active) return;
        if (seen) {
          setRevealing(false);
          return;
        }
        setToday(data);
        setOpen(true);
        void saveRevealSeen(AsyncStorage, accountId, data.endsAt);
      } catch {
        if (active) setRevealing(false);
      }
    })();
    return () => {
      active = false;
      setRevealing(false);
    };
  }, [accountId, splashDone]);

  if (!open || !today) return null;
  const { event } = today;
  return (
    <DailyEventReveal
      tone={eventTone(event)}
      size={event.size}
      name={title(event.name)}
      lines={eventLines(t, event)}
      onClose={() => {
        setOpen(false);
        setRevealing(false);
      }}
    />
  );
}
