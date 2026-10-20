import { ApiError, type AuthClient } from "@/auth/auth-client";

export type CoinReason = "quest" | "login_reward" | "task_slot" | "friend_slot" | "speed_up";

/** `GET /coins`: bakiye, kalıcı haklar ve bir sonrakinin fiyatı (alınamıyorsa null), son hareketler. */
export interface CoinsOverview {
  coins: number;
  taskSlots: number;
  nextTaskSlotPrice: number | null;
  friendSlots: number;
  nextFriendSlotPrice: number | null;
  tradeTaxFree: boolean;
  tradeTaxFreePrice: number | null;
  history: { id: string; delta: number; reason: CoinReason; balanceAfter: number; at: string }[];
}

export const fetchCoins = (client: AuthClient) => client.request<CoinsOverview>("GET", "/coins");

export const buyTaskSlot = (client: AuthClient) =>
  client.request<CoinsOverview>("POST", "/coins/task-slot");

export const buyTradeTaxFree = (client: AuthClient) =>
  client.request<CoinsOverview>("POST", "/coins/trade-tax-free");

export const buyFriendSlot = (client: AuthClient) =>
  client.request<CoinsOverview>("POST", "/coins/friend-slot");

const COIN_ERRORS = [
  "NOT_ENOUGH_COINS",
  "MAX_TASK_SLOTS",
  "MAX_FRIEND_SLOTS",
  "ALREADY_TAX_FREE",
  "NETWORK",
] as const;
export type CoinErrorKey = (typeof COIN_ERRORS)[number] | "UNKNOWN";

export function coinErrorKey(err: unknown): CoinErrorKey {
  if (!(err instanceof ApiError)) return "UNKNOWN";
  return (COIN_ERRORS as readonly string[]).includes(err.code)
    ? (err.code as CoinErrorKey)
    : "UNKNOWN";
}
