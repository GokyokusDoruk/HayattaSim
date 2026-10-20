// Nadir ve efsanevi 4. aday (Doruk, T45): sıradan 3 adayın yanına nadiren bir nadir ya da efsanevi
// task eklenir. İkisi aynı anda çıkmaz; hangisi çıkacağı tek zarla belirlenir.

import {
  RARITY_APPEAR_PER_10000,
  RARITY_DEMO_LEGENDARY_PER_10000,
  type Difficulty,
  type LifeStage,
  type TaskCategory,
  type TaskRarity,
} from "@hayattasim/shared";
import type { RandomInt } from "./candidates.js";

export interface RareTemplate {
  id: string;
  difficulty: Difficulty;
  stages: readonly LifeStage[];
  /** İlk kategori ana kategoridir; 4. aday seçilen kategoriden çıkar (T51). */
  categories: readonly TaskCategory[];
  /** "rare" ya da "legendary". */
  rarity: Exclude<TaskRarity, "common">;
}

/**
 * Bu seçimde 4. aday çıkacak mı, çıkacaksa hangi türden. `demo` açıksa hep çıkar (%70 nadir,
 * %30 efsanevi); değilse efsanevi %2, nadir %10 (on binde zar), hiçbiri %88.
 */
export function rollRarity(
  randomInt: RandomInt,
  demo: boolean,
  boost: AppearBoost = {},
): Exclude<TaskRarity, "common"> | null {
  const roll = randomInt(10_000);
  if (demo) return roll < RARITY_DEMO_LEGENDARY_PER_10000 ? "legendary" : "rare";
  const legendary = scaled(RARITY_APPEAR_PER_10000.legendary, boost.legendaryPct);
  const rare = scaled(RARITY_APPEAR_PER_10000.rare, boost.rarePct);
  if (roll < legendary) return "legendary";
  if (roll < legendary + rare) return "rare";
  return null;
}

/**
 * Günün özel eventleri (T46) çıkma olasılığını göreli artırır: `rarePct` 50 ise nadir %10 → %15,
 * `legendaryPct` 50 ise efsanevi %2 → %3.
 */
export interface AppearBoost {
  rarePct?: number;
  legendaryPct?: number;
}

function scaled(perTenThousand: number, pct = 0): number {
  return Math.round((perTenThousand * (100 + pct)) / 100);
}

/**
 * Seçilen zorluk ve oyuncunun dönemi için 4. aday: zarın türünden havuzdan rastgele biri. Nadir
 * task seçilen kategoriden bağımsızdır (tema ve puan çeşitliliği şablonda yazılıdır). Türde o dönem
 * ve zorlukta şablon yoksa null.
 */
export function pickRareCandidate<T extends RareTemplate>(
  pool: readonly T[],
  request: { stage: LifeStage; difficulty: Difficulty; category: TaskCategory },
  randomInt: RandomInt,
  demo: boolean,
  boost: AppearBoost = {},
): T | null {
  const rarity = rollRarity(randomInt, demo, boost);
  if (!rarity) return null;
  const eligible = pool.filter(
    (t) =>
      t.rarity === rarity &&
      t.difficulty === request.difficulty &&
      t.categories[0] === request.category &&
      t.stages.includes(request.stage),
  );
  if (eligible.length === 0) return null;
  return eligible[randomInt(eligible.length)] as T;
}
