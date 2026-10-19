import type { AuthClient } from "@/auth/auth-client";

export interface Quest {
  id: string;
  title: { tr: string; en: string };
  progress: number;
  target: number;
  coins: number;
  completed: boolean;
  /** Coini "Topla" ile alındı mı. */
  collected: boolean;
}

/** `GET /quests`: günlük, haftalık ve sezonluk görevler; günün ilk açılışında giriş ödülü verilir. */
export interface QuestsOverview {
  date: string;
  loginReward: { coins: number; new: boolean };
  daily: Quest[];
  weekly: Quest[];
  seasonal: Quest[];
  /** Haftalık görevlerin yenileneceği an. */
  weekEndsAt: string;
  /** Sezonluk görevlerin bittiği an (sezon sonu). */
  seasonEndsAt: string;
  coins: number;
}

export const fetchQuests = (client: AuthClient) => client.request<QuestsOverview>("GET", "/quests");

/** Tamamlanan görevin coinini alır; yeni bakiyeyi döner. */
export const collectQuest = (client: AuthClient, id: string) =>
  client.request<{ quest: Quest; coins: number }>("POST", `/quests/${id}/collect`);
