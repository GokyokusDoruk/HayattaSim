import { useLocalSearchParams } from "expo-router";

import { TradesPanel } from "@/trades/trades-panel";

/**
 * Takas sekmesi. Arkadaş profilinden `to` (oyuncu) ve `open` (her basışta değişen sayı) ile
 * gelince teklif penceresi o arkadaşla açılır.
 */
export default function TradesScreen() {
  const { to, open } = useLocalSearchParams<{ to?: string; open?: string }>();
  return <TradesPanel to={to} open={open} />;
}
