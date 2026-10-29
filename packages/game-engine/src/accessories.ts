// Aksesuar kuralları: task bitince bulma şansı ve günlük mağaza teklifi (Doruk, 2026-10-29).
// Zar ve karma dışarıdan verilir; bu dosya saf ve deterministiktir.

import {
  ACCESSORY_DROP_PER_10000,
  ACCESSORY_DROP_WEIGHTS,
  ACCESSORY_RARITIES,
  type AccessoryDef,
  type AccessoryRarity,
  nextAccessoryRarity,
} from "@hayattasim/shared";
import type { RandomInt } from "./candidates.js";

/**
 * Biten taskın aksesuar düşmesi: önce şans zarı (%50), sonra aday nadirlikler arasında ağırlıklı
 * nadirlik seçimi, sonra o nadirlikten eşit olasılıkla bir aksesuar. Aday yoksa (hepsine sahip ya da
 * giyemez) hiçbir şey düşmez. Adaylar önceden süzülmüş olmalı: giyebileceği ve sahip olmadığı.
 */
export function rollAccessoryDrop(
  candidates: readonly Pick<AccessoryDef, "id" | "rarity">[],
  random: RandomInt,
): string | null {
  if (candidates.length === 0) return null;
  if (random(10_000) >= ACCESSORY_DROP_PER_10000) return null;
  const rarities = ACCESSORY_RARITIES.filter((r) => candidates.some((c) => c.rarity === r));
  const total = rarities.reduce((sum, r) => sum + ACCESSORY_DROP_WEIGHTS[r], 0);
  let pick = random(total);
  let rarity: AccessoryRarity = rarities[0] as AccessoryRarity;
  for (const r of rarities) {
    if (pick < ACCESSORY_DROP_WEIGHTS[r]) {
      rarity = r;
      break;
    }
    pick -= ACCESSORY_DROP_WEIGHTS[r];
  }
  const pool = candidates.filter((c) => c.rarity === rarity);
  return (pool[random(pool.length)] as (typeof pool)[number]).id;
}

/** FNV-1a: küçük, hızlı, deterministik özet (güvenlik amacı yok). */
function hash(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i += 1) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h;
}

/**
 * Günlük mağaza: her nadirlikten (sıradan, nadir, efsanevi) bir ürün. Seçim gün ve oyuncuya göre
 * deterministiktir: aynı gün aynı oyuncu hep aynı teklifi görür, ertesi gün değişir. Adaylar oyuncunun
 * giyebileceği aksesuarlardır (sahip olduğu da dahil, böylece satın alınca teklif gün içinde kaymaz);
 * bir nadirlikte aday yoksa o ürün çıkmaz.
 */
export function dailyShopOffer(
  gameDate: string,
  seed: string,
  candidates: readonly AccessoryDef[],
): AccessoryDef[] {
  const offer: AccessoryDef[] = [];
  for (const rarity of ACCESSORY_RARITIES) {
    const pool = candidates
      .filter((c) => c.rarity === rarity)
      .sort((a, b) => a.id.localeCompare(b.id));
    if (pool.length === 0) continue;
    offer.push(pool[hash(`${gameDate}:${seed}:${rarity}`) % pool.length] as AccessoryDef);
  }
  return offer;
}

/**
 * Birleştirme sonucu (T64): 5 aksesuar bir üst nadirlikte bir aksesuara dönüşür. Sonuç, oyuncunun
 * giyebileceği bir üst nadirlik aksesuarlarından rastgele seçilir; aynı slottan olan varsa yalnız
 * onlar aday olur. Efsanevi birleştirilemez; aday yoksa null.
 */
export function pickMergeResult(
  source: Pick<AccessoryDef, "rarity" | "slot">,
  wearable: readonly AccessoryDef[],
  random: RandomInt,
): AccessoryDef | null {
  const next = nextAccessoryRarity(source.rarity);
  if (!next) return null;
  const higher = wearable.filter((a) => a.rarity === next);
  const sameSlot = higher.filter((a) => a.slot === source.slot);
  const pool = sameSlot.length > 0 ? sameSlot : higher;
  if (pool.length === 0) return null;
  return pool[random(pool.length)] as AccessoryDef;
}
