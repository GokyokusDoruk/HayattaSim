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

export type SnapshotKind = "weekly" | "final";

/** Arşivdeki bir kayıt (görev 7.3). */
export interface SnapshotSummary {
  id: string;
  kind: SnapshotKind;
  /** Haftalıkta pazartesinin tarihi, sezon sonunda sezonun anahtarı. */
  key: string;
  seasonKey: string;
  takenAt: string;
  players: number;
  myRank: number | null;
  myScore: number | null;
}

export interface SnapshotDetail extends SnapshotSummary {
  entries: LeaderboardEntry[];
  me: Leaderboard["me"];
  groups: LeaderboardGroup[];
}

export const fetchSnapshots = (client: AuthClient) =>
  client.request<SnapshotSummary[]>("GET", "/leaderboard/snapshots");

export const fetchSnapshot = (client: AuthClient, id: string) =>
  client.request<SnapshotDetail>("GET", `/leaderboard/snapshots/${id}`);
