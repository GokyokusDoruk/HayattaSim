import { useLocalSearchParams } from "expo-router";

import { ChatRoom } from "@/chat/chat-room";

export default function ChatScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <ChatRoom key={id} conversationId={id} />;
}
