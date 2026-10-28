// Aksesuarlar (Doruk, 2026-10-29): karakterin giydiği şeyler; her biri bir kategoride task başarı
// oranını artırır. Slot, nadirlik, ad ve görünüm burada; bonus yüzdesi nadirliğe bağlıdır.
// Meslek ya da kimlik grubuna özel aksesuarı yalnızca o meslek / o gruba mensup oyuncu giyebilir.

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

/**
 * Katalog. İlk sürüm: İşçi şapkaları (Doruk'un örneği) ve her slot için birer sıradan aksesuar.
 * Meslek ve kimlik grupları için geri kalan aksesuarlar içerik aşamasında eklenecek.
 */
export const ACCESSORIES: readonly AccessoryDef[] = [
  {
    id: "worker-hardhat",
    slot: "hat",
    rarity: "common",
    name: { tr: "Baret", en: "Hard Hat" },
    category: "physical",
    requires: { profession: "WORKER" },
    look: { style: "helmet", color: "#f2c200" },
  },
  {
    id: "worker-welder-mask",
    slot: "hat",
    rarity: "rare",
    name: { tr: "Kaynakçı Maskesi", en: "Welder's Mask" },
    category: "physical",
    requires: { profession: "WORKER" },
    look: { style: "welder", color: "#4b5563", accent: "#101418" },
  },
  {
    id: "worker-iron-man-mask",
    slot: "hat",
    rarity: "legendary",
    name: { tr: "Demir Adam Maskesi", en: "Iron Man Mask" },
    category: "physical",
    requires: { profession: "WORKER" },
    look: { style: "ironman", color: "#b3141b", accent: "#f2c200" },
  },
  {
    id: "beanie",
    slot: "hat",
    rarity: "common",
    name: { tr: "Bere", en: "Beanie" },
    category: "mental",
    look: { style: "beanie", color: "#3b6fb6" },
  },
  {
    id: "hoodie",
    slot: "top",
    rarity: "common",
    name: { tr: "Kapüşonlu Sweatshirt", en: "Hoodie" },
    category: "physical",
    look: { style: "hoodie", color: "#6b7280" },
  },
  {
    id: "silver-earring",
    slot: "earring",
    rarity: "common",
    name: { tr: "Gümüş Küpe", en: "Silver Earring" },
    category: "mental",
    look: { style: "stud", color: "#d5d9e0" },
  },
  {
    id: "copper-ring",
    slot: "ring",
    rarity: "common",
    name: { tr: "Bakır Yüzük", en: "Copper Ring" },
    category: "financial",
    look: { style: "band", color: "#b87333" },
  },
  {
    id: "jeans",
    slot: "bottom",
    rarity: "common",
    name: { tr: "Kot Pantolon", en: "Jeans" },
    category: "financial",
    look: { style: "pants", color: "#2f4f8a" },
  },
  {
    id: "sneakers",
    slot: "shoes",
    rarity: "common",
    name: { tr: "Spor Ayakkabı", en: "Sneakers" },
    category: "physical",
    look: { style: "sneaker", color: "#e5484d", accent: "#ffffff" },
  },
];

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

/** Mağaza fiyatları (coin): sıradan, nadir, efsanevi (varsayılan, T62). */
export const ACCESSORY_PRICE: Record<AccessoryRarity, number> = {
  common: 150,
  rare: 400,
  legendary: 1000,
};

/** Bir task bitince aksesuar bulma şansı (on binde): şimdilik tüm tasklar için %50 (Doruk). */
export const ACCESSORY_DROP_PER_10000 = 5000;

/** Düşen aksesuarın nadirliği: sıradan çok, efsanevi çok az (varsayılan, T62). */
export const ACCESSORY_DROP_WEIGHTS: Record<AccessoryRarity, number> = {
  common: 75,
  rare: 20,
  legendary: 5,
};
