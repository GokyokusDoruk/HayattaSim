import type { AccessorySlot, Equipped } from "@hayattasim/shared";

import { ApiError, type AuthClient } from "../auth/auth-client";

/** Envanterdeki bir aksesuar; `quantity` kaç tane olduğu, `canWear` meslek ya da grup uyumu. */
export interface OwnedAccessory {
  id: string;
  quantity: number;
  source: string;
  acquiredAt: string;
  canWear: boolean;
}

export interface AccessoriesView {
  owned: OwnedAccessory[];
  equipped: Equipped;
  /** Kayıtlı kombinler (3 tane; boşu {}). */
  outfits: Equipped[];
}

export function fetchAccessories(client: AuthClient): Promise<AccessoriesView> {
  return client.request("GET", "/accessories/me");
}

export function equipAccessory(client: AuthClient, accessoryId: string): Promise<AccessoriesView> {
  return client.request("POST", "/accessories/equip", { accessoryId });
}

export function unequipAccessory(
  client: AuthClient,
  slot: AccessorySlot,
): Promise<AccessoriesView> {
  return client.request("POST", "/accessories/unequip", { slot });
}

/** Giyilenleri `index`. kombine kaydeder. */
export function saveOutfit(client: AuthClient, index: number): Promise<AccessoriesView> {
  return client.request("POST", "/accessories/outfits/save", { index });
}

/** Kombini giyer; `skipped` artık elde olmayan ya da giyilemeyen parça sayısı. */
export function wearOutfit(
  client: AuthClient,
  index: number,
): Promise<AccessoriesView & { skipped: number }> {
  return client.request("POST", "/accessories/outfits/wear", { index });
}

/** Bir tane satar; alış fiyatının yarısı coin olarak gelir. `coins` yeni bakiyedir. */
export function sellAccessory(
  client: AuthClient,
  accessoryId: string,
): Promise<AccessoriesView & { coins: number }> {
  return client.request("POST", "/accessories/sell", { accessoryId });
}

/** 5 tane aynı aksesuarı bir üst nadirlikte bir aksesuara birleştirir; `result` yeni aksesuar. */
export function mergeAccessory(
  client: AuthClient,
  accessoryId: string,
): Promise<AccessoriesView & { result: string }> {
  return client.request("POST", "/accessories/merge", { accessoryId });
}

/** Envanter işlemi hatasının metin anahtarı: `accessories.errors.<anahtar>`. */
export type AccessoryErrorKey =
  | "WORN_LAST_COPY"
  | "NOT_ENOUGH_COPIES"
  | "CANNOT_MERGE"
  | "CANNOT_WEAR"
  | "NOT_OWNED"
  | "NETWORK"
  | "UNKNOWN";

export function accessoryErrorKey(err: unknown): AccessoryErrorKey {
  if (!(err instanceof ApiError)) return "UNKNOWN";
  const known: string[] = [
    "WORN_LAST_COPY",
    "NOT_ENOUGH_COPIES",
    "CANNOT_MERGE",
    "CANNOT_WEAR",
    "NOT_OWNED",
    "NETWORK",
  ];
  return known.includes(err.code) ? (err.code as AccessoryErrorKey) : "UNKNOWN";
}
