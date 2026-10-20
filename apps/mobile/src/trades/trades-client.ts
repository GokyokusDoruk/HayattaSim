import type { TradableKind } from "@hayattasim/shared";

import { ApiError, type AuthClient } from "@/auth/auth-client";
import type { Player } from "@/social/friends-client";

/** Bir taraftaki puan: verilen miktar ve vergi kesilince karşıya ulaşan miktar. */
export interface TradeSide {
  kind: TradableKind;
  amount: number;
  received: number;
}

export interface Trade {
  id: string;
  /** Karşıdaki oyuncu. */
  player: Player;
  /** Teklifi ben mi verdim. */
  mine: boolean;
  /** Teklifi verenin verdiği puan. */
  give: TradeSide;
  /** Teklifi verenin istediği puan. */
  want: TradeSide;
  status: "PENDING" | "ACCEPTED" | "DECLINED" | "CANCELLED" | "COUNTERED";
}

/** `GET /trades`: bugünün takas sayfası. */
export interface TradesOverview {
  date: string;
  remainingToday: number;
  /** Takas vergisini sıfırlama hakkım var mı (Kasa). */
  taxFree: boolean;
  wallets: Record<TradableKind, number>;
  incoming: Trade[];
  outgoing: Trade | null;
  completed: Trade | null;
  /** Bugünkü takas hakkını kullanmış arkadaşlar (oyuncu kimlikleri). */
  friendsTradedToday: string[];
}

export interface TradeTerms {
  giveKind: TradableKind;
  giveAmount: number;
  wantKind: TradableKind;
  wantAmount: number;
}

export interface TradeProposal extends TradeTerms {
  playerId: string;
}

export const fetchTrades = (client: AuthClient) => client.request<TradesOverview>("GET", "/trades");

export const proposeTrade = (client: AuthClient, proposal: TradeProposal) =>
  client.request<TradesOverview>("POST", "/trades", proposal);

export const acceptTrade = (client: AuthClient, id: string) =>
  client.request<TradesOverview>("POST", `/trades/${id}/accept`);

export const counterTrade = (client: AuthClient, id: string, terms: TradeTerms) =>
  client.request<TradesOverview>("POST", `/trades/${id}/counter`, terms);

export const declineTrade = (client: AuthClient, id: string) =>
  client.request<TradesOverview>("POST", `/trades/${id}/decline`);

export const cancelTrade = (client: AuthClient, id: string) =>
  client.request<TradesOverview>("DELETE", `/trades/${id}`);

const TRADE_ERRORS = [
  "START_PENDING",
  "NOT_FRIENDS",
  "PARTNER_NOT_PLAYING",
  "TRADE_SAME_KIND",
  "TRADE_PENDING_EXISTS",
  "TRADE_DAILY_LIMIT",
  "TRADE_DAILY_LIMIT_OTHER",
  "INSUFFICIENT_POINTS",
  "INSUFFICIENT_POINTS_OTHER",
  "TRADE_EXPIRED",
  "TRADE_NOT_FOUND",
  "VALIDATION_FAILED",
  "NETWORK",
] as const;
export type TradeErrorKey = (typeof TRADE_ERRORS)[number] | "UNKNOWN";

export function tradeErrorKey(err: unknown): TradeErrorKey {
  if (!(err instanceof ApiError)) return "UNKNOWN";
  return (TRADE_ERRORS as readonly string[]).includes(err.code)
    ? (err.code as TradeErrorKey)
    : "UNKNOWN";
}
