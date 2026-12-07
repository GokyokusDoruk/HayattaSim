// Aksesuar kuralları: task bitince bulma şansı ve günlük mağaza teklifi (Doruk, 2026-10-29).
// Zar ve karma dışarıdan verilir; bu dosya saf ve deterministiktir.

import {
  ACCESSORY_DROP_PER_10000,
  ACCESSORY_DROP_TIERS,
  type AccessoryDef,
  type AccessoryRarity,
  type Difficulty,
  nextAccessoryRarity,
  SHOP_RARITIES,
  type TaskRarity,
} from "@hayattasim/shared";
import type { RandomInt } from "./candidates.js";

/**
 * Başarıyla biten taskın aksesuar düşmesi: şans zarı her zaman %50'dir (yetenek ya da bonus şansı
 * değiştirmez). Düşerse kademe taskın nadirliğine ve zorluğuna göre `ACCESSORY_DROP_TIERS`
 * tablosundan ikinci bir zarla seçilir (ör. sıradan kolay task 1-5. kademe, efsanevi zor task 6-8.
 * kademe) ve o kademeden eşit olasılıkla bir eşya seçilir. O kademede aday yoksa
 * hiçbir şey düşmez. Adaylar önceden süzülmüş olmalı: giyebileceği aksesuarlar.
 * Task başarısızsa çağıran bu fonksiyonu hiç çağırmaz.
 */
export function rollAccessoryDrop(
  candidates: readonly Pick<AccessoryDef, "id" | "rarity">[],
  taskRarity: TaskRarity,
  difficulty: Difficulty,
  random: RandomInt,
): string | null {
  if (random(10_000) >= ACCESSORY_DROP_PER_10000) return null;
  const rarity = rollDropTier(taskRarity, difficulty, random);
  const pool = candidates.filter((c) => c.rarity === rarity);
  if (pool.length === 0) return null;
  return (pool[random(pool.length)] as (typeof pool)[number]).id;
}

/** Düşen eşyanın kademesi: tablodaki dilimlere göre tek zar. */
export function rollDropTier(
  taskRarity: TaskRarity,
  difficulty: Difficulty,
  random: RandomInt,
): AccessoryRarity {
  const tiers = ACCESSORY_DROP_TIERS[taskRarity][difficulty];
  let roll = random(10_000);
  for (const tier of tiers) {
    if (roll < tier.per10000) return tier.rarity;
    roll -= tier.per10000;
  }
  return (tiers[tiers.length - 1] as (typeof tiers)[number]).rarity;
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
 * Günlük mağaza: `SHOP_RARITIES` kademelerinden (sıradan, nadir, efsanevi) birer ürün. Seçim gün ve oyuncuya göre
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
  for (const rarity of SHOP_RARITIES) {
    const pool = candidates
      .filter((c) => c.rarity === rarity)
      .sort((a, b) => a.id.localeCompare(b.id));
    if (pool.length === 0) continue;
    offer.push(pool[hash(`${gameDate}:${seed}:${rarity}`) % pool.length] as AccessoryDef);
  }
  return offer;
}

/**
 * Birleştirme sonucu: 3 aynı aksesuar bir üst nadirlikte bir aksesuara dönüşür. Sonuç, oyuncunun
 * giyebileceği bir üst nadirlik aksesuarlarından rastgele seçilir; aynı slottan olan varsa yalnız
 * onlar aday olur. Egzotik birleştirilemez; aday yoksa null.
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
