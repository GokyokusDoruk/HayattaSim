import { useLocalSearchParams } from "expo-router";
import { useTranslation } from "react-i18next";

import { useAuth } from "@/auth/auth-context";
import { ConversationsPanel } from "@/chat/conversations-panel";
import { FriendsPanel } from "@/social/friends-panel";
import { TradesPanel } from "@/trades/trades-panel";
import { Segments } from "@/ui/segments";

/**
 * Mesajlar (Doruk, 2026-11-04): Sohbetler, Arkadaşlar (gelen istekler dahil; arkadaşın adına basınca
 * sohbet açılır) ve Takas (gelen takas istekleri). `?segment=friends|trades` ile doğrudan açılır;
 * `to` ve `open` ile gelince takas penceresi o arkadaşla açılır.
 */
export default function MessagesScreen() {
  const { t } = useTranslation();
  const { to, open } = useLocalSearchParams<{ to?: string; open?: string }>();
  const { state } = useAuth();
  const guest = state.status === "signedIn" && state.account.isGuest;
  return (
    <Segments
      testPrefix="segment-messages"
      segments={[
        { key: "chats", label: t("tabs.segments.chats"), render: () => <ConversationsPanel /> },
        { key: "friends", label: t("tabs.segments.friends"), render: () => <FriendsPanel /> },
        ...(guest
          ? []
          : [
              {
                key: "trades",
                label: t("tabs.segments.trades"),
                render: () => <TradesPanel to={to} open={open} />,
              },
            ]),
      ]}
    />
  );
}
