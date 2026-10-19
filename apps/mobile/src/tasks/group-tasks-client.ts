import type { PointAmounts } from "@hayattasim/game-engine";
import type { Difficulty, LifeStage, TaskCategory } from "@hayattasim/shared";

import { ApiError, type AuthClient } from "@/auth/auth-client";

import type { Localized, Slots } from "./tasks-client";

export interface GroupTemplate {
  templateId: string;
  /** Taskı yapabilen dönemler: davet edilen arkadaş da bunlardan birinde olmalı. */
  stages: LifeStage[];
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
  creatorName: string;
  members: {
    playerId: string;
    name: string;
    avatarId: string;
    status: GroupMemberStatus;
    isCreator: boolean;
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
}

export interface GroupInvite {
  id: string;
  fromName: string;
  title: Localized;
  categories: TaskCategory[];
  difficulty: Difficulty;
  /** Kabul eden ve toplam kişi sayısı (kuran dahil). */
  joined: number;
  size: number;
  /** Davetteki diğer oyuncular (kuran ve ben hariç). */
  others: string[];
}

/** Davet edilebilecek arkadaş; `busy` doluysa davet edilemez. */
export interface GroupFriend {
  playerId: string;
  name: string;
  stage: LifeStage | null;
  busy: "NOT_PLAYING" | "SLOTS_FULL" | "IN_GROUP_TASK" | null;
}

/** `GET /group-tasks`. */
export interface GroupTasksOverview {
  templates: GroupTemplate[];
  lobby: GroupLobby | null;
  invites: GroupInvite[];
  friends: GroupFriend[];
  /** Aynı anda yalnızca bir grup taskı (bekleyen ya da süren/toplanmamış). */
  inGroupTask: boolean;
  slots: Slots;
}

export const fetchGroupTasks = (client: AuthClient) =>
  client.request<GroupTasksOverview>("GET", "/group-tasks");

export const createGroupTask = (client: AuthClient, templateId: string, playerIds: string[]) =>
  client.request<GroupTasksOverview>("POST", "/group-tasks", { templateId, playerIds });

export const groupTaskAction = (
  client: AuthClient,
  id: string,
  action: "join" | "decline" | "leave",
) => client.request<GroupTasksOverview>("POST", `/group-tasks/${id}/${action}`);

const GROUP_ERRORS = [
  "START_PENDING",
  "NOT_FRIENDS",
  "PARTNER_NOT_PLAYING",
  "PARTNER_SLOTS_FULL",
  "PARTNER_IN_GROUP_TASK",
  "GROUP_TOO_LARGE",
  "GROUP_TOO_SMALL",
  "TEMPLATE_STAGE_OTHER",
  "ALREADY_IN_GROUP_TASK",
  "SLOTS_FULL",
  "SEASON_ENDING",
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
