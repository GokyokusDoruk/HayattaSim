import type { PointAmounts } from "@hayattasim/game-engine";
import type { Difficulty, TaskCategory } from "@hayattasim/shared";

import { ApiError, type AuthClient } from "@/auth/auth-client";

import type { Localized, Slots } from "./tasks-client";

export interface GroupTemplate {
  templateId: string;
  title: Localized;
  categories: TaskCategory[];
  difficulty: Difficulty;
  durationMs: number;
  /** Yalnızca oyuncunun kendi bonuslarıyla şans. */
  successPct: number;
  rewards: PointAmounts;
  losses: PointAmounts;
}

export type GroupMemberStatus = "JOINED" | "INVITED" | "DECLINED" | "LEFT";

export interface GroupLobby {
  id: string;
  templateId: string;
  title: Localized;
  categories: TaskCategory[];
  difficulty: Difficulty;
  isLeader: boolean;
  leaderName: string;
  members: {
    playerId: string;
    name: string;
    avatarId: string;
    status: GroupMemberStatus;
    isLeader: boolean;
  }[];
  preview: {
    durationMs: number;
    successPct: number;
    harmonyPct: number;
    skillBonusPct: number;
    harmonyBonusPct: number;
    rewards: PointAmounts;
    losses: PointAmounts;
  };
  canStart: boolean;
}

export interface GroupInvite {
  id: string;
  fromName: string;
  title: Localized;
  categories: TaskCategory[];
  difficulty: Difficulty;
  joined: number;
}

/** `GET /group-tasks`. */
export interface GroupTasksOverview {
  templates: GroupTemplate[];
  lobby: GroupLobby | null;
  invites: GroupInvite[];
  slots: Slots;
}

export const fetchGroupTasks = (client: AuthClient) =>
  client.request<GroupTasksOverview>("GET", "/group-tasks");

export const createGroupTask = (client: AuthClient, templateId: string, playerIds: string[]) =>
  client.request<GroupTasksOverview>("POST", "/group-tasks", { templateId, playerIds });

export const groupTaskAction = (
  client: AuthClient,
  id: string,
  action: "join" | "decline" | "leave" | "start",
) => client.request<GroupTasksOverview>("POST", `/group-tasks/${id}/${action}`);

const GROUP_ERRORS = [
  "START_PENDING",
  "NOT_FRIENDS",
  "PARTNER_NOT_PLAYING",
  "GROUP_TOO_LARGE",
  "GROUP_TOO_SMALL",
  "TEMPLATE_STAGE_OTHER",
  "ALREADY_IN_GROUP_TASK",
  "SLOTS_FULL",
  "SEASON_ENDING",
  "NOT_LEADER",
  "GROUP_TASK_NOT_FOUND",
  "TEMPLATE_NOT_FOUND",
  "VALIDATION_FAILED",
  "NETWORK",
] as const;
export type GroupTaskErrorKey = (typeof GROUP_ERRORS)[number] | "UNKNOWN";

export function groupTaskErrorKey(err: unknown): GroupTaskErrorKey {
  if (!(err instanceof ApiError)) return "UNKNOWN";
  return (GROUP_ERRORS as readonly string[]).includes(err.code)
    ? (err.code as GroupTaskErrorKey)
    : "UNKNOWN";
}
