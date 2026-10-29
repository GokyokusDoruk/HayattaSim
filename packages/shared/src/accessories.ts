// Aksesuarlar (Doruk, 2026-10-29): karakterin giydiği şeyler; her biri bir kategoride task başarı
// oranını artırır. Slot, nadirlik, ad ve görünüm burada; bonus yüzdesi nadirliğe bağlıdır.
// Meslek ya da kimlik grubuna özel aksesuarı yalnızca o meslek / o gruba mensup oyuncu giyebilir.

import { ACCESSORY_CATALOG } from "./accessory-catalog.js";
import type { Profession, TaskCategory } from "./game-config.js";
import type { TaskRarity } from "./rarity.js";

export const ACCESSORY_SLOTS = ["hat", "top", "earring", "ring", "bottom", "shoes"] as const;
export type AccessorySlot = (typeof ACCESSORY_SLOTS)[number];

/** Aksesuar nadirlikleri task nadirlikleriyle aynı üç basamaktır: sıradan, nadir, efsanevi. */
export const ACCESSORY_RARITIES = [
  "common",
  "rare",
  "legendary",
] as const satisfies readonly TaskRarity[];
export type AccessoryRarity = (typeof ACCESSORY_RARITIES)[number];

/** Aksesuarın ilgili kategorideki task başarı oranına kattığı yüzde puanı (Doruk: +1 / +2 / +3). */
export const ACCESSORY_SUCCESS_PCT: Record<AccessoryRarity, number> = {
  common: 1,
  rare: 2,
  legendary: 3,
};

/** 3D karakterde aksesuarın nasıl çizileceği: slota göre bir stil ve ana renk. */
export interface AccessoryLook {
  style: string;
  color: string;
  accent?: string;
}

export interface AccessoryDef {
  id: string;
  slot: AccessorySlot;
  rarity: AccessoryRarity;
  name: { tr: string; en: string };
  /** Başarı oranını artırdığı task kategorisi. */
  category: TaskCategory;
  /** Giyebilmek için gerekli meslek ya da (mensup olunan) kimlik grubu; yoksa herkes giyebilir. */
  requires?: { profession?: Profession; identityGroupId?: string };
  look: AccessoryLook;
}

/** Bonus yüzdesi (puan): nadirliğe göre sabit. */
export function accessorySuccessPct(def: Pick<AccessoryDef, "rarity">): number {
  return ACCESSORY_SUCCESS_PCT[def.rarity];
}

/** Katalog verisi `accessory-catalog.ts` içindedir. */
export const ACCESSORIES: readonly AccessoryDef[] = ACCESSORY_CATALOG;

const BY_ID = new Map(ACCESSORIES.map((a) => [a.id, a]));

export function accessoryById(id: string): AccessoryDef | undefined {
  return BY_ID.get(id);
}

/** Karakterin giydikleri: slot → aksesuar kimliği. */
export type Equipped = Partial<Record<AccessorySlot, string>>;

/** Giyilmiş aksesuarların kategori başına başarı oranı artışı (yüzde puanı). */
export function accessorySuccessBonus(equipped: Equipped): Partial<Record<TaskCategory, number>> {
  const total: Partial<Record<TaskCategory, number>> = {};
  for (const id of Object.values(equipped)) {
    const def = id ? accessoryById(id) : undefined;
    if (!def) continue;
    total[def.category] = (total[def.category] ?? 0) + accessorySuccessPct(def);
  }
  return total;
}

/** Oyuncu bu aksesuarı giyebilir mi? Mesleği ya da mensup olduğu grup uyuşmalıdır. */
export function canWear(
  def: AccessoryDef,
  player: { profession: Profession | null; identityGroupIds: readonly string[] },
): boolean {
  const need = def.requires;
  if (!need) return true;
  if (need.profession && need.profession !== player.profession) return false;
  if (need.identityGroupId && !player.identityGroupIds.includes(need.identityGroupId)) return false;
  return true;
}

/** Mağaza fiyatları (coin): sıradan, nadir, efsanevi (Doruk, T64: bere 10 coin). */
export const ACCESSORY_PRICE: Record<AccessoryRarity, number> = {
  common: 10,
  rare: 30,
  legendary: 100,
};

/** Satış fiyatı alış fiyatının yarısıdır (Doruk, T64): bere 10 coine alınır, 5 coine satılır. */
export function accessorySellPrice(rarity: AccessoryRarity): number {
  return Math.floor(ACCESSORY_PRICE[rarity] / 2);
}

/** Aynı aksesuardan bu kadar tane birleştirilip bir üst nadirlikte bir aksesuar elde edilir (T64). */
export const ACCESSORY_MERGE_COUNT = 5;

/** Bir üst nadirlik; efsanevi için yok. */
export function nextAccessoryRarity(rarity: AccessoryRarity): AccessoryRarity | null {
  const i = ACCESSORY_RARITIES.indexOf(rarity);
  return ACCESSORY_RARITIES[i + 1] ?? null;
}

/** Bir task bitince aksesuar bulma şansı (on binde): %25 (Doruk, T64; önce %50 idi). */
export const ACCESSORY_DROP_PER_10000 = 2500;

/** Düşen aksesuarın nadirliği: sıradan çok, efsanevi çok az (varsayılan, T62). */
export const ACCESSORY_DROP_WEIGHTS: Record<AccessoryRarity, number> = {
  common: 75,
  rare: 20,
  legendary: 5,
};
