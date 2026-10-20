import type { DailyEffect, DailyEventSize, PointAmounts } from "@hayattasim/game-engine";

import { ApiError, type AuthClient } from "../auth/auth-client";
import type { Localized } from "../tasks/tasks-client";

/** Yüzdeyle anlatılamayan kural, ör. { type: "successCoins", amount: 5 }. */
export type DailySpecial =
  | { type: "safeOptionHappiness"; amount: number }
  | { type: "riskyOptionChance"; pct: number }
  | { type: "dominantGroupHappiness"; category: "religion" | "team" | "ideology"; amount: number }
  | { type: "rareAppearPct"; pct: number }
  | { type: "legendaryAppearPct"; pct: number }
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

/** Seçimli eventin bir seçeneği: bonuslar ve günün eventi uygulanmış. */
export interface PersonalOption {
  kind: "risky" | "safe";
  label: Localized;
  /** Riskli seçenekte başarı şansı (yüzde); güvenli seçenekte null. */
  chancePct: number | null;
  success: PointAmounts;
  failure: PointAmounts;
  always: PointAmounts;
}

/** Bugünün kişisel seçimli eventi (`GET /events/personal/today`). */
export interface PersonalEvent {
  id: string;
  date: string;
  endsAt: string;
  serverTime: string;
  eventId: string;
  situation: Localized;
  options: [PersonalOption, PersonalOption];
  /** Bugün ilk kez mi gösteriliyor: gece yarısından sonraki ilk açılışta pencerede karşılanır. */
  isNew: boolean;
  result: {
    choice: 0 | 1;
    succeeded: boolean | null;
    /** "Topla" ile gelecek değişim. */
    change: PointAmounts;
    /** Toplandıysa bakiyelere uygulanan değişim; toplanmadıysa null. */
    collected: PointAmounts | null;
  } | null;
}

export async function fetchPersonalEvent(client: AuthClient): Promise<PersonalEvent | null> {
  const res = await client.request<{ event: PersonalEvent | null }>(
    "GET",
    "/events/personal/today",
  );
  return res.event;
}

export async function choosePersonalOption(
  client: AuthClient,
  id: string,
  choice: 0 | 1,
): Promise<PersonalEvent> {
  const res = await client.request<{ event: PersonalEvent }>(
    "POST",
    `/events/personal/${id}/choose`,
    { choice },
  );
  return res.event;
}

export async function collectPersonalEvent(client: AuthClient, id: string): Promise<PersonalEvent> {
  const res = await client.request<{ event: PersonalEvent }>(
    "POST",
    `/events/personal/${id}/collect`,
  );
  return res.event;
}

const PERSONAL_ERRORS = [
  "ALREADY_CHOSEN",
  "EVENT_EXPIRED",
  "NOT_CHOSEN",
  "ALREADY_COLLECTED",
  "NETWORK",
] as const;
export type PersonalErrorKey = (typeof PERSONAL_ERRORS)[number] | "UNKNOWN";

export function personalErrorKey(err: unknown): PersonalErrorKey {
  if (!(err instanceof ApiError)) return "UNKNOWN";
  return (PERSONAL_ERRORS as readonly string[]).includes(err.code)
    ? (err.code as PersonalErrorKey)
    : "UNKNOWN";
}
