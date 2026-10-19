import { useLocalSearchParams } from "expo-router";

import { SnapshotView } from "@/leaderboard/archive";

export default function SnapshotScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <SnapshotView key={id} id={id} />;
}
