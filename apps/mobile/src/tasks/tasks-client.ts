import type { BonusPart, PointAmounts } from "@hayattasim/game-engine";
import type { Difficulty, LifeStage, TaskCategory, TaskRarity } from "@hayattasim/shared";

import { ApiError, type AuthClient } from "../auth/auth-client";

export interface Localized {
  tr: string;
  en: string;
}

/** Aday kartı: tüm bonuslar uygulanmış (`GET /tasks/candidates`). */
/** Bonusların kaynağa göre dökümü: temel değer + her kaynağın katkısı = kartta yazan değer. */
export interface CardBreakdown {
  stage: LifeStage;
  base: { successPct: number; durationMs: number; rewards: PointAmounts; losses: PointAmounts };
  parts: BonusPart[];
}

export interface TaskCard {
  templateId: string;
  title: Localized;
  /** Kazanılan yetenekler; yazılmamışsa null. */
  skills: Localized | null;
  categories: TaskCategory[];
  difficulty: Difficulty;
  /** Sıradan, nadir (mavi parıltı) ya da efsanevi (altın parıltı). */
  rarity: TaskRarity;
  mixed: boolean;
  durationMs: number;
  successPct: number;
  rewards: PointAmounts;
  losses: PointAmounts;
  breakdown: CardBreakdown;
  endsAt: string;
  /** Sezon bitmeden bitmiyorsa başlatılamaz. */
  fitsSeason: boolean;
}

/** Slottaki task: sürüyor ya da bitti ve "Topla"yı bekliyor. */
export interface TaskRun {
  id: string;
  templateId: string;
  title: Localized;
  skills: Localized | null;
  categories: TaskCategory[];
  difficulty: Difficulty;
  rarity: TaskRarity;
  successPct: number;
  rewards: PointAmounts;
  losses: PointAmounts;
  status: "RUNNING" | "SUCCEEDED" | "FAILED";
  startedAt: string;
  endsAt: string;
  /** Bittiyse Topla ile gelecek değişim (başarısızlıkta eksi). */
  result: PointAmounts | null;
  /** Toplandıysa gerçekten uygulanan değişim. */
  collected: PointAmounts | null;
  /** Grup taskıysa gruptakilerin adları. */
  group: { members: string[] } | null;
  /** Coinle hemen bitirildi mi (zarsız başarılı). */
  spedUp: boolean;
}

/** Başlamamış grup taskı: bir slot tutar. */
export interface ActiveLobby {
  id: string;
  title: Localized;
  joined: string[];
}

export interface Slots {
  used: number;
  total: number;
}

export const fetchCandidates = (
  client: AuthClient,
  category: TaskCategory,
  difficulty: Difficulty,
) =>
  client.request<{ candidates: TaskCard[]; slots: Slots; categoryBusy: boolean }>(
    "GET",
    `/tasks/candidates?category=${category}&difficulty=${difficulty}`,
  );

export const startTask = (
  client: AuthClient,
  choice: { category: TaskCategory; difficulty: Difficulty; templateId: string },
) => client.request<{ run: TaskRun; slots: Slots }>("POST", "/tasks/start", choice);

export const fetchActive = (client: AuthClient) =>
  client.request<{ runs: TaskRun[]; lobby: ActiveLobby | null; slots: Slots }>(
    "GET",
    "/tasks/active",
  );

export const collectTask = (client: AuthClient, runId: string) =>
  client.request<{ run: TaskRun; slots: Slots }>("POST", `/tasks/${runId}/collect`);

/** Süren taskı coinle hemen bitirir; sonuç yine zarla belirlenir. */
export const speedUpTask = (client: AuthClient, runId: string) =>
  client.request<{ run: TaskRun; slots: Slots; coins: number; cost: number }>(
    "POST",
    `/tasks/${runId}/speed-up`,
  );

/** Sunucunun döndürebildiği kural hataları; metinleri `tasks.errors.<kod>`. */
const KNOWN_ERRORS = [
  "CATEGORY_LOCKED",
  "NOT_OFFERED",
  "SEASON_ENDING",
  "SLOTS_FULL",
  "CATEGORY_BUSY",
  "TASK_RUNNING",
  "ALREADY_COLLECTED",
  "NOT_ENOUGH_COINS",
  "TASK_FINISHED",
  "GROUP_TASK_NO_SPEED_UP",
  "SPEED_UP_UNDER_HOUR",
  "NETWORK",
] as const;
export type TaskErrorKey = (typeof KNOWN_ERRORS)[number] | "UNKNOWN";

export function taskErrorKey(err: unknown): TaskErrorKey {
  if (!(err instanceof ApiError)) return "UNKNOWN";
  return (KNOWN_ERRORS as readonly string[]).includes(err.code)
    ? (err.code as TaskErrorKey)
    : "UNKNOWN";
}
