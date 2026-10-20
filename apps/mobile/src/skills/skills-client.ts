import type {
  AttributeCategory,
  IdentityCategory,
  SkillBranch,
  SkillLevel,
  TaskCategory,
} from "@hayattasim/shared";

import { ApiError, type AuthClient } from "../auth/auth-client";

export interface OwnedSkill {
  branch: SkillBranch;
  level: SkillLevel;
  upgraded: boolean;
}

/** Oyuncunun puanları, becerileri ve kimlik yatırımları (`GET /skills/me`). */
export interface PointsOverview {
  /** Henüz dağıtılmamış başlangıç puanı; dağıtıldıysa null. */
  startingPoints: number | null;
  wallets: Record<TaskCategory, number>;
  happiness: number;
  skills: OwnedSkill[];
  identity: {
    category: IdentityCategory;
    groups: { id: string; name: { tr: string; en: string }; invested: number }[];
    affiliation: string | null;
  }[];
}

export const fetchPoints = (client: AuthClient) =>
  client.request<PointsOverview>("GET", "/skills/me");

/** Başlangıç 2000 puanının Fiziksel / Zihinsel / Finansal dağılımı. */
export const claimStartingPoints = (client: AuthClient, split: Record<AttributeCategory, number>) =>
  client.request<PointsOverview>("POST", "/skills/start", split);

export const unlockSkill = (client: AuthClient, branch: SkillBranch) =>
  client.request<PointsOverview>("POST", "/skills/unlock", { branch });

export const upgradeSkill = (client: AuthClient, branch: SkillBranch, level: SkillLevel) =>
  client.request<PointsOverview>("POST", "/skills/upgrade", { branch, level });

export const investIdentity = (client: AuthClient, groupId: string, amount: number) =>
  client.request<PointsOverview>("POST", "/skills/invest", { groupId, amount });

/** Sunucunun döndürebildiği kural hataları; metinleri `skills.errors.<kod>`. */
const KNOWN_ERRORS = [
  "INSUFFICIENT_POINTS",
  "SKILL_MAX_LEVEL",
  "SKILL_NOT_OWNED",
  "SKILL_ALREADY_UNLOCKED",
  "SKILL_ALREADY_UPGRADED",
  "START_ALREADY_DONE",
  "START_INVALID_SPLIT",
  "UNKNOWN_GROUP",
  "NETWORK",
] as const;
export type PointsErrorKey = (typeof KNOWN_ERRORS)[number] | "UNKNOWN";

export function pointsErrorKey(err: unknown): PointsErrorKey {
  if (!(err instanceof ApiError)) return "UNKNOWN";
  return (KNOWN_ERRORS as readonly string[]).includes(err.code)
    ? (err.code as PointsErrorKey)
    : "UNKNOWN";
}
