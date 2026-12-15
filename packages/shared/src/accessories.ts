// Aksesuarlar (Doruk, 2026-10-29): karakterin giydiği şeyler; her biri bir kategoride task başarı
// oranını artırır. Slot, nadirlik, ad ve görünüm burada; bonus yüzdesi nadirliğe bağlıdır.
// Meslek ya da kimlik grubuna özel aksesuarı yalnızca o meslek / o gruba mensup oyuncu giyebilir.

import { ACCESSORY_CATALOG } from "./accessory-catalog.js";
import { IDENTITY_SET_NAMES, PROFESSION_SET_NAMES } from "./accessory-set-names.js";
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

/** Giyilmiş aksesuarların kategori başına başarı oranı artışı (yüzde puanı), set bonusları dahil. */
export function accessorySuccessBonus(equipped: Equipped): Partial<Record<TaskCategory, number>> {
  const total: Partial<Record<TaskCategory, number>> = {};
  for (const id of Object.values(equipped)) {
    const def = id ? accessoryById(id) : undefined;
    if (!def) continue;
    total[def.category] = (total[def.category] ?? 0) + accessorySuccessPct(def);
  }
  for (const set of accessorySetBonuses(equipped)) {
    if (set.pct > 0) total[set.category] = (total[set.category] ?? 0) + set.pct;
  }
  return total;
}

/**
 * Set bonusu (Doruk, 2026-12-15: "eşya yapısı hoşuma gitti"): aynı meslekten ya da aynı kimlik
 * grubundan parçalar birlikte giyilince o setin alanına ek başarı gelir. Basamaklar birikmez; ulaşılan
 * en yüksek basamak geçer. 9 slotun hepsi tam settir.
 */
export const ACCESSORY_SET_STEPS: readonly { pieces: number; pct: number }[] = [
  { pieces: 3, pct: 2 },
  { pieces: 5, pct: 4 },
  { pieces: 9, pct: 8 },
];

/** Eşyanın ait olduğu set: meslek ya da kimlik grubu; herkese açık eşyanın seti yoktur. */
export function accessorySetOf(def: Pick<AccessoryDef, "requires">): string | null {
  if (def.requires?.profession) return `profession:${def.requires.profession}`;
  if (def.requires?.identityGroupId) return `group:${def.requires.identityGroupId}`;
  return null;
}

export interface AccessorySetBonus {
  setId: string;
  name: { tr: string; en: string };
  category: TaskCategory;
  /** Giyilen parça sayısı. */
  pieces: number;
  /** Şu an verdiği bonus (yüzde puanı; basamağa ulaşılmadıysa 0). */
  pct: number;
  /** Sıradaki basamak (tam sette yok). */
  next: { pieces: number; pct: number } | null;
}

function setName(setId: string): { tr: string; en: string } {
  const [kind, key = ""] = setId.split(":");
  if (kind === "profession") return PROFESSION_SET_NAMES[key as Profession] ?? { tr: key, en: key };
  return IDENTITY_SET_NAMES[key] ?? { tr: key, en: key };
}

/** Giyilenlerden en az 2 parçası olan setler, parça sayısına göre çoktan aza. */
export function accessorySetBonuses(equipped: Equipped): AccessorySetBonus[] {
  const sets = new Map<string, { category: TaskCategory; pieces: number }>();
  for (const id of Object.values(equipped)) {
    const def = id ? accessoryById(id) : undefined;
    const setId = def ? accessorySetOf(def) : null;
    if (!def || !setId) continue;
    const entry = sets.get(setId) ?? { category: def.category, pieces: 0 };
    entry.pieces += 1;
    sets.set(setId, entry);
  }
  const out: AccessorySetBonus[] = [];
  for (const [setId, { category, pieces }] of sets) {
    if (pieces < 2) continue;
    let pct = 0;
    let next: AccessorySetBonus["next"] = null;
    for (const step of ACCESSORY_SET_STEPS) {
      if (pieces >= step.pieces) pct = step.pct;
      else {
        next = step;
        break;
      }
    }
    out.push({ setId, name: setName(setId), category, pieces, pct, next });
  }
  return out.sort((a, b) => b.pieces - a.pieces || a.setId.localeCompare(b.setId));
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

/**
 * Kayıtlı kombinler (Doruk, 2026-12-15): oyuncu giydiklerini 3 kombine kaydeder, işe başlamadan uygun
 * kombini tek dokunuşla giyer. Kombin bir `Equipped` haritasıdır; boş kombin `{}`.
 */
export const ACCESSORY_OUTFIT_COUNT = 3;

/**
 * Kombini giyilecek hâle getirir: artık elde olmayan ya da giyilemeyen eşyalar atlanır, slotu boş kalır.
 * `skipped` kaç parçanın atlandığını söyler.
 */
export function resolveOutfit(
  outfit: Equipped,
  available: (def: AccessoryDef) => boolean,
): { equipped: Equipped; skipped: number } {
  const equipped: Equipped = {};
  let skipped = 0;
  for (const slot of ACCESSORY_SLOTS) {
    const id = outfit[slot];
    if (!id) continue;
    const def = accessoryById(id);
    if (def && def.slot === slot && available(def)) equipped[slot] = id;
    else skipped += 1;
  }
  return { equipped, skipped };
}
