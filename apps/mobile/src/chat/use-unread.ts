import { useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";

import { authClient } from "@/auth/auth-context";
import { useChatMessage } from "@/realtime/realtime-context";

import { fetchConversations } from "./chat-client";

/** Tüm sohbetlerdeki okunmamış mesaj sayısı; ekrana dönünce ve yeni mesaj gelince yenilenir. */
export function useUnreadTotal(): number {
  const [total, setTotal] = useState(0);
  const load = useCallback(async () => {
    try {
      const { conversations } = await fetchConversations(authClient);
      setTotal(conversations.reduce((sum, c) => sum + c.unread, 0));
    } catch {
      // Sayı gösterilemezse düğme sayısız kalır.
    }
  }, []);
  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );
  useChatMessage(() => void load());
  return total;
}
