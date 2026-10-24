import type { LifeStage } from "@hayattasim/shared";
import { ApiError, type AuthClient } from "@/auth/auth-client";

/** Başka bir oyuncu: oyuncu kimliği, karakter adı, avatar. */
export interface Player {
  playerId: string;
  name: string;
  avatarId: string;
  /** Bu sezon karakteri yoksa false; ad ve avatar son karakterinden gelir. */
  activeThisSeason: boolean;
}

export interface FriendPlayer extends Player {
  friendshipId: string;
  /** Uyum yüzdesi; biri bu sezon oynamıyorsa null. */
  harmonyPct: number | null;
}

export interface FriendRequest {
  id: string;
  player: Player & { harmonyPct: number | null };
  createdAt: string;
}

/** `GET /friends`. */
export interface FriendsOverview {
  slots: number;
  friends: FriendPlayer[];
  incoming: FriendRequest[];
  outgoing: FriendRequest[];
}

/** `GET /friends/profile/:playerId`: arkadaş sayfası. Yetenek ve kimlik puanları gelmez. */
export interface FriendProfile {
  playerId: string;
  friendshipId: string;
  name: string;
  avatarId: string;
  activeThisSeason: boolean;
  harmonyPct: number | null;
  stage: LifeStage | null;
  score: number | null;
  rank: number | null;
  players: number;
}

export const fetchFriendProfile = (client: AuthClient, playerId: string) =>
  client.request<FriendProfile>("GET", `/friends/profile/${playerId}`);

export const fetchFriends = (client: AuthClient) =>
  client.request<FriendsOverview>("GET", "/friends");

export const sendFriendRequest = (client: AuthClient, name: string) =>
  client.request<FriendsOverview>("POST", "/friends/requests", { name });

export const acceptFriendRequest = (client: AuthClient, id: string) =>
  client.request<FriendsOverview>("POST", `/friends/requests/${id}/accept`);

/** Arkadaşı çıkarır, gelen isteği reddeder ya da gönderilen isteği geri alır. */
export const removeFriendship = (client: AuthClient, id: string) =>
  client.request<FriendsOverview>("DELETE", `/friends/${id}`);

export const fetchBlocks = (client: AuthClient) =>
  client.request<{ blocked: Player[] }>("GET", "/blocks");

export const blockPlayer = (client: AuthClient, playerId: string) =>
  client.request<{ blocked: Player[] }>("POST", "/blocks", { playerId });

export const unblockPlayer = (client: AuthClient, playerId: string) =>
  client.request<{ blocked: Player[] }>("DELETE", `/blocks/${playerId}`);

const SOCIAL_ERRORS = [
  "PLAYER_NOT_FOUND",
  "REQUEST_NOT_FOUND",
  "SELF_REQUEST",
  "ALREADY_FRIENDS",
  "REQUEST_EXISTS",
  "BLOCKED_BY_YOU",
  "FRIEND_LIMIT",
  "FRIEND_LIMIT_OTHER",
  "VALIDATION_FAILED",
  "RATE_LIMITED",
  "NETWORK",
] as const;
export type SocialErrorKey = (typeof SOCIAL_ERRORS)[number] | "UNKNOWN";

export function socialErrorKey(err: unknown): SocialErrorKey {
  if (!(err instanceof ApiError)) return "UNKNOWN";
  return (SOCIAL_ERRORS as readonly string[]).includes(err.code)
    ? (err.code as SocialErrorKey)
    : "UNKNOWN";
}
