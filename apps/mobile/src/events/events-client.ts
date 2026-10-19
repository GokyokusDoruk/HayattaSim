import type { DailyEffect, DailyEventSize } from "@hayattasim/game-engine";

import type { AuthClient } from "../auth/auth-client";
import type { Localized } from "../tasks/tasks-client";

/** Yüzdeyle anlatılamayan kural, ör. { type: "successCoins", amount: 5 }. */
export type DailySpecial =
  | { type: "safeOptionHappiness"; amount: number }
  | { type: "riskyOptionChance"; pct: number }
  | { type: "dominantGroupHappiness"; category: "religion" | "team" | "ideology"; amount: number }
  | { type: "successCoins"; amount: number };

/** Günün ortak eventi (`GET /events/today`). */
export interface TodayEvent {
  date: string;
  startsAt: string;
  /** Event bu anda (00:00 İstanbul) değişir. */
  endsAt: string;
  serverTime: string;
  event: {
    id: string;
    size: DailyEventSize;
    name: Localized;
    effects: DailyEffect[];
    specials: DailySpecial[];
  };
}

export function fetchTodayEvent(client: AuthClient): Promise<TodayEvent> {
  return client.request("GET", "/events/today");
}
