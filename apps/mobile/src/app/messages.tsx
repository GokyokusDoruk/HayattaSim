import { useLocalSearchParams } from "expo-router";
import { useTranslation } from "react-i18next";

import { useAuth } from "@/auth/auth-context";
import { ConversationsPanel } from "@/chat/conversations-panel";
import { FriendsPanel } from "@/social/friends-panel";
import { TradesPanel } from "@/trades/trades-panel";
import { Segments } from "@/ui/segments";

/**
 * Sohbet bölümü: Sohbetler, Arkadaşlar (istekler dahil; arkadaşın adına basınca sohbeti açılır,
 * oradan takas teklif edilir) ve Takaslar (gelen/giden teklifler). Arkadaş sayfasından `to` ve `open`
 * ile gelince takas penceresi o arkadaşla açılır (Doruk, 2026-11-04).
 */
export default function Messages() {
  const { t } = useTranslation();
  const { state } = useAuth();
  const guest = state.status === "signedIn" && state.account.isGuest;
  const { to, open } = useLocalSearchParams<{ to?: string; open?: string }>();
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
