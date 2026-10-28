import type { AccessoryRarity } from "@hayattasim/shared";

import { ApiError, type AuthClient } from "../auth/auth-client";

export interface ShopOffer {
  accessoryId: string;
  rarity: AccessoryRarity;
  price: number;
  owned: boolean;
}

export interface ShopView {
  date: string;
  /** Mağazanın yenileneceği an (ISO). */
  refreshesAt: string;
  coins: number;
  offers: ShopOffer[];
}

export function fetchShop(client: AuthClient): Promise<ShopView> {
  return client.request("GET", "/shop");
}

export function buyAccessory(client: AuthClient, accessoryId: string): Promise<ShopView> {
  return client.request("POST", "/shop/buy", { accessoryId });
}

/** Satın alma hatasının metin anahtarı: `shop.errors.<anahtar>`. */
export type ShopErrorKey =
  "NOT_ENOUGH_COINS" | "ALREADY_OWNED" | "NOT_IN_SHOP" | "NETWORK" | "UNKNOWN";

export function shopErrorKey(err: unknown): ShopErrorKey {
  if (!(err instanceof ApiError)) return "UNKNOWN";
  if (
    err.code === "NOT_ENOUGH_COINS" ||
    err.code === "ALREADY_OWNED" ||
    err.code === "NOT_IN_SHOP" ||
    err.code === "NETWORK"
  ) {
    return err.code;
  }
  return "UNKNOWN";
}

/** Yenilenmeye kalan süre (saat, dakika); geçmişse 0. */
export function timeUntil(refreshesAt: string, now: Date): { hours: number; minutes: number } {
  const total = Math.max(0, Math.floor((new Date(refreshesAt).getTime() - now.getTime()) / 60_000));
  return { hours: Math.floor(total / 60), minutes: total % 60 };
}
