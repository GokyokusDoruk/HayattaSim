import type { AuthClient } from "@/auth/auth-client";

export interface Quest {
  id: string;
  title: { tr: string; en: string };
  progress: number;
  target: number;
  coins: number;
  completed: boolean;
}

/** `GET /quests`: bugünün görevleri; günün ilk açılışında giriş ödülü verilir. */
export interface QuestsOverview {
  date: string;
  loginReward: { coins: number; new: boolean };
  daily: Quest[];
  /** Son bakıştan beri tamamlanan görevler (bir kez gelir). */
  newlyCompleted: Quest[];
  coins: number;
}

export const fetchQuests = (client: AuthClient) => client.request<QuestsOverview>("GET", "/quests");
