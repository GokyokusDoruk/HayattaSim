// Nadir ve efsanevi 4. aday (Doruk, T45): sıradan 3 adayın yanına nadiren bir nadir ya da efsanevi
// task eklenir. İkisi aynı anda çıkmaz; hangisi çıkacağı tek zarla belirlenir.

import {
  RARITY_APPEAR_PER_10000,
  RARITY_DEMO_LEGENDARY_PER_10000,
  type Difficulty,
  type LifeStage,
  type TaskRarity,
} from "@hayattasim/shared";
import type { RandomInt } from "./candidates.js";

export interface RareTemplate {
  id: string;
  difficulty: Difficulty;
  stages: readonly LifeStage[];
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
): Exclude<TaskRarity, "common"> | null {
  const roll = randomInt(10_000);
  if (demo) return roll < RARITY_DEMO_LEGENDARY_PER_10000 ? "legendary" : "rare";
  if (roll < RARITY_APPEAR_PER_10000.legendary) return "legendary";
  if (roll < RARITY_APPEAR_PER_10000.legendary + RARITY_APPEAR_PER_10000.rare) return "rare";
  return null;
}

/**
 * Seçilen zorluk ve oyuncunun dönemi için 4. aday: zarın türünden havuzdan rastgele biri. Nadir
 * task seçilen kategoriden bağımsızdır (tema ve puan çeşitliliği şablonda yazılıdır). Türde o dönem
 * ve zorlukta şablon yoksa null.
 */
export function pickRareCandidate<T extends RareTemplate>(
  pool: readonly T[],
  request: { stage: LifeStage; difficulty: Difficulty },
  randomInt: RandomInt,
  demo: boolean,
): T | null {
  const rarity = rollRarity(randomInt, demo);
  if (!rarity) return null;
  const eligible = pool.filter(
    (t) =>
      t.rarity === rarity &&
      t.difficulty === request.difficulty &&
      t.stages.includes(request.stage),
  );
  if (eligible.length === 0) return null;
  return eligible[randomInt(eligible.length)] as T;
}
