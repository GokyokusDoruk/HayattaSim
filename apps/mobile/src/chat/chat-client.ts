import { ApiError, type AuthClient } from "@/auth/auth-client";
import type { Player } from "@/social/friends-client";

export interface ChatMessage {
  id: string;
  senderId: string;
  senderName: string;
  /** Şikâyetle gizlenen mesajda null. */
  body: string | null;
  hidden: boolean;
  mine: boolean;
  reportedByMe: boolean;
  createdAt: string;
}

export interface Conversation {
  id: string;
  kind: "DIRECT" | "GROUP";
  other: (Player & { harmonyPct: number | null }) | null;
  lastMessage: ChatMessage | null;
  unread: number;
  /** Yalnızca arkadaşlar yazışır; arkadaşlık bittiyse geçmiş okunur, yazılamaz. */
  canSend: boolean;
}

export const fetchConversations = (client: AuthClient) =>
  client.request<{ conversations: Conversation[] }>("GET", "/conversations");

export const fetchConversation = (client: AuthClient, id: string) =>
  client.request<Conversation>("GET", `/conversations/${id}`);

export const openDirect = (client: AuthClient, playerId: string) =>
  client.request<Conversation>("POST", "/conversations/direct", { playerId });

export const fetchMessages = (client: AuthClient, id: string, before?: string) =>
  client.request<{ messages: ChatMessage[]; hasMore: boolean }>(
    "GET",
    `/conversations/${id}/messages${before ? `?before=${before}` : ""}`,
  );

export const sendMessage = (client: AuthClient, id: string, body: string) =>
  client.request<ChatMessage>("POST", `/conversations/${id}/messages`, { body });

export const markRead = (client: AuthClient, id: string) =>
  client.request<Conversation>("POST", `/conversations/${id}/read`);

export const reportMessage = (client: AuthClient, id: string) =>
  client.request<ChatMessage>("POST", `/messages/${id}/report`);

const CHAT_ERRORS = [
  "NOT_FRIENDS",
  "TOO_MANY_MESSAGES",
  "CANNOT_REPORT_OWN",
  "CONVERSATION_NOT_FOUND",
  "VALIDATION_FAILED",
  "NETWORK",
] as const;
export type ChatErrorKey = (typeof CHAT_ERRORS)[number] | "UNKNOWN";

export function chatErrorKey(err: unknown): ChatErrorKey {
  if (!(err instanceof ApiError)) return "UNKNOWN";
  return (CHAT_ERRORS as readonly string[]).includes(err.code)
    ? (err.code as ChatErrorKey)
    : "UNKNOWN";
}
