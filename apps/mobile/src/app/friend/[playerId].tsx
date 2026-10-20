import { useLocalSearchParams } from "expo-router";

import { FriendProfileView } from "@/social/friend-profile";

export default function FriendScreen() {
  const { playerId } = useLocalSearchParams<{ playerId: string }>();
  return <FriendProfileView playerId={playerId} />;
}
