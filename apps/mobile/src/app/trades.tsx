import { useLocalSearchParams } from "expo-router";

import { TradesPanel } from "@/trades/trades-panel";

export default function TradesScreen() {
  const { to } = useLocalSearchParams<{ to?: string }>();
  return <TradesPanel to={to} />;
}
