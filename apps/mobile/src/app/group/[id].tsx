import { useLocalSearchParams } from "expo-router";

import { GroupInfoPanel } from "@/chat/group-panels";

export default function GroupInfoScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <GroupInfoPanel key={id} conversationId={id} />;
}
