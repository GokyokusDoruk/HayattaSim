// Nadir ve efsanevi 4. aday (Doruk, T45; T69): sıradan 3 adayın yanına, seçilen zorluğa göre bir nadir
// ya da efsanevi task eklenir. İkisi aynı anda çıkmaz; hangisinin ve hangi sürenin çıkacağı tek zarla belirlenir.

import {
  type Difficulty,
  type LifeStage,
  RARITY_TIERS,
  type RarityTier,
  type RareTaskHours,
  type TaskCategory,
  type TaskRarity,
} from "@hayattasim/shared";
import type { RandomInt } from "./candidates.js";

export interface RareTemplate {
  id: string;
  difficulty: Difficulty;
  /** 1/2/4/8/12 saat; hangi diliminin (sürenin) çıkacağını belirler. */
  hours: RareTaskHours;
  stages: readonly LifeStage[];
  /** İlk kategori ana kategoridir; 4. aday seçilen kategoriden çıkar (T51). */
  categories: readonly TaskCategory[];
  /** "rare" ya da "legendary". */
  rarity: Exclude<TaskRarity, "common">;
}

/**
 * Günün özel eventleri (T46) çıkma olasılığını göreli artırır: `rarePct` 50 ise nadir %50 → %75,
 * `legendaryPct` 50 ise efsanevi dilimleri yarım kat artar.
 */
export interface AppearBoost {
  rarePct?: number;
  legendaryPct?: number;
}

function scaled(perTenThousand: number, pct = 0): number {
  return Math.round((perTenThousand * (100 + pct)) / 100);
}

/**
 * Bu seçimde 4. aday çıkacak mı, çıkacaksa hangi tür ve süre. Seçilen zorluğun dilimleri sırayla
 * (efsanevi önce) tek on binlik zarla taranır; hiçbirine düşmezse null. `demo` açıksa 4. aday hep
 * çıkar: zar dilimlerin toplamı içinde atılır.
 */
export function rollRarity(
  randomInt: RandomInt,
  demo: boolean,
  difficulty: Difficulty,
  boost: AppearBoost = {},
): RarityTier | null {
  const tiers = RARITY_TIERS[difficulty].map((t) => ({
    ...t,
    per10000: scaled(t.per10000, t.rarity === "legendary" ? boost.legendaryPct : boost.rarePct),
  }));
  const total = tiers.reduce((sum, t) => sum + t.per10000, 0);
  let roll = randomInt(demo ? Math.max(1, total) : 10_000);
  for (const tier of tiers) {
    if (roll < tier.per10000) return tier;
    roll -= tier.per10000;
  }
  return null;
}

/** Aynı tohumdan hep aynı sıra çıkar (zar atmadan kararlı seçim için). */
export function stableIndex(seed: string, count: number): number {
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  return hash % count;
}

/**
 * Seçilen kategori, zorluk ve oyuncunun dönemi için 4. aday: zarın türünden ve süresinden havuzdan
 * rastgele biri. O süre, dönem ve kategoride şablon yoksa aynı türün ve zorluğun en yakın süresine
 * düşülür; hiç yoksa null.
 */
export function pickRareCandidate<T extends RareTemplate>(
  pool: readonly T[],
  request: { stage: LifeStage; difficulty: Difficulty; category: TaskCategory },
  randomInt: RandomInt,
  demo: boolean,
  boost: AppearBoost = {},
): T | null {
  const tier = rollRarity(randomInt, demo, request.difficulty, boost);
  if (!tier) return null;
  const sameKind = pool.filter(
    (t) =>
      t.rarity === tier.rarity &&
      t.difficulty === request.difficulty &&
      t.stages.includes(request.stage) &&
      t.categories[0] === request.category,
  );
  if (sameKind.length === 0) return null;
  const nearest = Math.min(...sameKind.map((t) => Math.abs(t.hours - tier.hours)));
  const eligible = sameKind.filter((t) => Math.abs(t.hours - tier.hours) === nearest);
  return eligible[randomInt(eligible.length)] as T;
}
