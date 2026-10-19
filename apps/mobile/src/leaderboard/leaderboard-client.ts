import type { AuthClient } from "@/auth/auth-client";

export type LeaderboardScope = "all" | "friends";

export interface LeaderboardEntry {
  rank: number;
  characterId: string;
  name: string;
  avatarId: string;
  score: number;
  me: boolean;
}

export interface LeaderboardGroup {
  id: string;
  category: "religion" | "team" | "ideology";
  name: { tr: string; en: string };
  total: number;
  standing: "first" | "middle" | "last";
}

/** `GET /leaderboard`: canlı sıralama, oyuncunun puan ayrıntısı ve grup sıraları. */
export interface Leaderboard {
  scope: LeaderboardScope;
  players: number;
  entries: LeaderboardEntry[];
  me: {
    rank: number;
    happiness: number;
    attributes: number;
    identity: number;
    total: number;
  } | null;
  groups: LeaderboardGroup[];
}

export const fetchLeaderboard = (client: AuthClient, scope: LeaderboardScope) =>
  client.request<Leaderboard>("GET", `/leaderboard?scope=${scope}`);
