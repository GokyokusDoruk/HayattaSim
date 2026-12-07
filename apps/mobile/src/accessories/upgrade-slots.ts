import {
  ACCESSORY_RARITIES,
  type AccessoryRarity,
  type AccessorySlot,
  accessoryById,
} from "@hayattasim/shared";

const rank = (r: AccessoryRarity) => ACCESSORY_RARITIES.indexOf(r);

/**
 * Daha nadir eşyası olan slotlar (Doruk, 2026-12-07): envanterde, kuşanılandan daha nadir ve
 * giyilebilen bir eşya varsa o slot yanıp söner. Boş slotta giyilebilen her eşya daha iyidir.
 */
export function upgradeSlots(
  owned: readonly { id: string; canWear: boolean }[],
  equipped: Partial<Record<AccessorySlot, string>>,
): Set<AccessorySlot> {
  const out = new Set<AccessorySlot>();
  for (const item of owned) {
    if (!item.canWear) continue;
    const def = accessoryById(item.id);
    if (!def) continue;
    const wornId = equipped[def.slot];
    const worn = wornId ? accessoryById(wornId) : undefined;
    if (!worn || rank(def.rarity) > rank(worn.rarity)) out.add(def.slot);
  }
  return out;
}
