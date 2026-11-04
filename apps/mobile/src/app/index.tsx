import { useFocusEffect, useRouter } from "expo-router";
import { useCallback } from "react";

import { usePersonalGate } from "@/events/personal-gate";
import { TasksScreen } from "@/screens/tasks-screen";

/**
 * Ana ekran (tek ekran, Doruk 2026-11-04): yalnızca işler; üstte yaşam şeridi ve puanlar (puana
 * basınca o alanın yetenek ağacı açılır). Bugünün seçimli eventi seçilmediyse oyuncu önce Olaylar'a
 * gönderilir; seçmeden ana ekrana dönerse yeniden gönderilir (Doruk, 2026-10-20).
 */
export default function Home() {
  const router = useRouter();
  const { pending } = usePersonalGate();
  useFocusEffect(
    useCallback(() => {
      if (pending) router.push({ pathname: "/news", params: { segment: "events" } });
    }, [pending, router]),
  );
  return <TasksScreen />;
}
