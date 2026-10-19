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
  /** Engellediğin oyuncunun mesajı: grupta görünmez. */
  fromBlocked: boolean;
  createdAt: string;
}

export interface Conversation {
  id: string;
  kind: "DIRECT" | "GROUP";
  other: (Player & { harmonyPct: number | null }) | null;
  /** Grup sohbetinin adı; bire bir sohbette null. */
  name: string | null;
  ownerId: string | null;
  /** Grubun yöneticisi sen misin: üye çıkarır, adı değiştirir. */
  isOwner: boolean;
  /** Yönetici ayrıldı, grup dağıldı: mesajlar okunur, yazılamaz. */
  closed: boolean;
  /** Grubun diğer üyeleri; bire bir sohbette boş. */
  members: (Player & { harmonyPct: number | null })[];
  lastMessage: ChatMessage | null;
  unread: number;
  /** Bire bir sohbette yalnızca arkadaşlar yazışır; grupta her üye yazar. */
  canSend: boolean;
}

export const fetchConversations = (client: AuthClient) =>
  client.request<{ conversations: Conversation[] }>("GET", "/conversations");

export const fetchConversation = (client: AuthClient, id: string) =>
  client.request<Conversation>("GET", `/conversations/${id}`);

export const openDirect = (client: AuthClient, playerId: string) =>
  client.request<Conversation>("POST", "/conversations/direct", { playerId });

export const createGroup = (client: AuthClient, name: string, playerIds: string[]) =>
  client.request<Conversation>("POST", "/conversations/groups", { name, playerIds });

export const renameGroup = (client: AuthClient, id: string, name: string) =>
  client.request<Conversation>("PATCH", `/conversations/${id}`, { name });

export const addGroupMembers = (client: AuthClient, id: string, playerIds: string[]) =>
  client.request<Conversation>("POST", `/conversations/${id}/members`, { playerIds });

export const leaveGroup = (client: AuthClient, id: string) =>
  client.request<{ ok: true }>("POST", `/conversations/${id}/leave`);

/** Yönetici üyeyi gruptan çıkarır. */
export const removeGroupMember = (client: AuthClient, id: string, playerId: string) =>
  client.request<{ ok: true }>("DELETE", `/conversations/${id}/members/${playerId}`);

/** Sohbet listesinde ve başlıkta görünen ad. */
export const conversationTitle = (c: Conversation) => c.name ?? c.other?.name ?? "";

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
  "NOT_GROUP_OWNER",
  "GROUP_CLOSED",
  "MEMBERS_NOT_FRIENDS",
  "GROUP_TOO_SMALL",
  "CONVERSATION_NOT_FOUND",
  "VALIDATION_FAILED",
  "RATE_LIMITED",
  "NETWORK",
] as const;
export type ChatErrorKey = (typeof CHAT_ERRORS)[number] | "UNKNOWN";

export function chatErrorKey(err: unknown): ChatErrorKey {
  if (!(err instanceof ApiError)) return "UNKNOWN";
  return (CHAT_ERRORS as readonly string[]).includes(err.code)
    ? (err.code as ChatErrorKey)
    : "UNKNOWN";
}
