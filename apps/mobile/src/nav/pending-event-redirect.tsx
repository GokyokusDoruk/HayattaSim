import { usePathname, useRouter } from "expo-router";
import { useEffect } from "react";

import { usePersonalGate } from "@/events/personal-gate";
import { useRevealing } from "@/events/reveal-store";

/**
 * Bugünün seçimli eventi seçilmediyse oyuncu Olaylar sayfasına yönlendirilir ve seçim yapana kadar
 * başka sayfaya geçemez (Doruk, 2026-10-20).
 */
export function PendingEventRedirect() {
  const router = useRouter();
  const pathname = usePathname();
  const { pending } = usePersonalGate();
  const revealing = useRevealing();
  useEffect(() => {
    if (pending && !revealing && pathname !== "/events") router.replace("/events");
  }, [pending, revealing, pathname, router]);
  return null;
}
