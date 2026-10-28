import type { AccessorySlot, Equipped } from "@hayattasim/shared";

import type { AuthClient } from "../auth/auth-client";

/** Envanterdeki bir aksesuar; `canWear` meslek ya da grup uyumunu söyler. */
export interface OwnedAccessory {
  id: string;
  source: string;
  acquiredAt: string;
  canWear: boolean;
}

export interface AccessoriesView {
  owned: OwnedAccessory[];
  equipped: Equipped;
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
