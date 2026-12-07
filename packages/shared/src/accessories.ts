// Aksesuarlar (Doruk, 2026-10-29): karakterin giydiği şeyler; her biri bir kategoride task başarı
// oranını artırır. Slot, nadirlik, ad ve görünüm burada; bonus yüzdesi nadirliğe bağlıdır.
// Meslek ya da kimlik grubuna özel aksesuarı yalnızca o meslek / o gruba mensup oyuncu giyebilir.

import { ACCESSORY_CATALOG } from "./accessory-catalog.js";
import type { Difficulty, Profession, TaskCategory } from "./game-config.js";
import type { TaskRarity } from "./rarity.js";

export const ACCESSORY_SLOTS = [
  "hat",
  "top",
  "earring",
  "ring",
  "bottom",
  "shoes",
  "glasses",
  "belt",
  "scarf",
] as const;
export type AccessorySlot = (typeof ACCESSORY_SLOTS)[number];

import { ACCESSORY_RARITIES, type AccessoryRarity } from "./accessory-rarity.js";

export {
  ACCESSORY_RARITIES,
  ACCESSORY_RARITY_ACCENT,
  ACCESSORY_RARITY_BG,
  ACCESSORY_RARITY_COLOR,
  type AccessoryRarity,
} from "./accessory-rarity.js";

/** Aksesuarın ilgili kategorideki task başarı oranına kattığı yüzde puanı (kolay oyun: cömert). */
export const ACCESSORY_SUCCESS_PCT: Record<AccessoryRarity, number> = {
  junk: 1,
  common: 1,
  uncommon: 2,
  rare: 2,
  epic: 4,
  legendary: 5,
  mythic: 6,
  exotic: 10,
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

/** Fiyatlar (coin): satış bedeli bununla aynıdır. Mağaza yalnız `SHOP_RARITIES` kademelerini satar. */
export const ACCESSORY_PRICE: Record<AccessoryRarity, number> = {
  junk: 4,
  common: 10,
  uncommon: 20,
  rare: 30,
  epic: 75,
  legendary: 100,
  mythic: 200,
  exotic: 500,
};

/** Günlük mağazada her gün bu kademelerden birer eşya çıkar (eskisi gibi üç ürün). */
export const SHOP_RARITIES = [
  "common",
  "rare",
  "legendary",
] as const satisfies readonly AccessoryRarity[];

/**
 * Satış fiyatı: önceki değerin iki katı (Doruk, 2026-12-07); bu da alış fiyatına eşittir: bere 10
 * coine alınır, 10 coine satılır.
 */
export function accessorySellPrice(rarity: AccessoryRarity): number {
  return ACCESSORY_PRICE[rarity];
}

/**
 * Aynı aksesuardan bu kadar tane birleştirilip bir üst kademede bir aksesuar elde edilir (T64'te 5;
 * 2026-11-30'da kolay oyun için 3). Kadim ve kozmik eşyaya asıl yol budur.
 */
export const ACCESSORY_MERGE_COUNT = 3;

/** Bir üst nadirlik; kozmik için yok. */
export function nextAccessoryRarity(rarity: AccessoryRarity): AccessoryRarity | null {
  const i = ACCESSORY_RARITIES.indexOf(rarity);
  return ACCESSORY_RARITIES[i + 1] ?? null;
}

/**
 * Başarıyla biten her task için aksesuar bulma şansı (on binde): %27 → %32 → %50 (Doruk, 2026-12-07; önceki artış +5 puan,
 * Doruk 2026-12-03). Hiçbir yetenek ya da bonus bunu değiştirmez.
 */
export const ACCESSORY_DROP_PER_10000 = 5000;

/**
 * Düşen aksesuarın kademesi: taskın nadirliğine ve zorluğuna göre ardışık beş (zor efsanevide üç)
 * kademeden zarla seçilir (Doruk, 2026-12-07). Oranlar yüzde 29-26-20-15-10; zor efsanevide
 * 50-30-20. Kademe numaraları: 1 çöp, 2 sıradan, 3 az bulunan, 4 nadir, 5 destansı, 6 efsanevi,
 * 7 mitik, 8 egzotik.
 */
const FIVE_TIER_SPLIT = [2900, 2600, 2000, 1500, 1000] as const;
const THREE_TIER_SPLIT = [5000, 3000, 2000] as const;

function tierRange(
  from: number,
  split: readonly number[],
): readonly { rarity: AccessoryRarity; per10000: number }[] {
  return split.map((per10000, i) => ({
    rarity: ACCESSORY_RARITIES[from - 1 + i] as AccessoryRarity,
    per10000,
  }));
}

export const ACCESSORY_DROP_TIERS: Record<
  TaskRarity,
  Record<Difficulty, readonly { rarity: AccessoryRarity; per10000: number }[]>
> = {
  common: {
    easy: tierRange(1, FIVE_TIER_SPLIT),
    medium: tierRange(2, FIVE_TIER_SPLIT),
    hard: tierRange(3, FIVE_TIER_SPLIT),
  },
  rare: {
    easy: tierRange(2, FIVE_TIER_SPLIT),
    medium: tierRange(3, FIVE_TIER_SPLIT),
    hard: tierRange(4, FIVE_TIER_SPLIT),
  },
  legendary: {
    easy: tierRange(3, FIVE_TIER_SPLIT),
    medium: tierRange(4, FIVE_TIER_SPLIT),
    hard: tierRange(6, THREE_TIER_SPLIT),
  },
};
