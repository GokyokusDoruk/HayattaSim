// Task adayları (game-rules §8): oyuncu kategori + zorluk seçer, sunucu 3 aday sunar:
// 1 saf (yalnız o kategorinin puanı), 1 karma (iki özellik, ör. Fiziksel + Zihinsel) ve 1 karma ★
// (iki özellik + Mutluluk); hepsinin ana kategorisi seçilen kategoridir (Doruk, T44). Biten task
// havuzdan silinmez, yine aday çıkabilir.

import type { Difficulty, LifeStage, TaskCategory } from "@hayattasim/shared";
import { isTaskCategoryOpen } from "./task.js";

export const CANDIDATE_COUNT = 3;

export interface CandidateTemplate {
  id: string;
  /** Saf taskta tek, karma taskta iki kategori; ilki ana kategoridir (oyuncunun seçtiği). */
  categories: readonly TaskCategory[];
  difficulty: Difficulty;
  stages: readonly LifeStage[];
  /** ★ Mutluluk eki. */
  happiness: boolean;
}

export interface CandidateRequest {
  stage: LifeStage;
  category: TaskCategory;
  difficulty: Difficulty;
}

export class TaskRuleViolation extends Error {
  constructor(readonly code: "CATEGORY_LOCKED") {
    super(code);
  }
}

/** `randomInt(n)` 0 ile n−1 arasında bir tam sayı döner (sunucuda `crypto.randomInt`). */
export type RandomInt = (n: number) => number;

/** Diziden `count` farklı öğeyi rastgele seçer (sıra da rastgele). */
function sample<T>(items: readonly T[], count: number, randomInt: RandomInt): T[] {
  const pool = [...items];
  const picked: T[] = [];
  while (picked.length < count && pool.length > 0) {
    picked.push(pool.splice(randomInt(pool.length), 1)[0] as T);
  }
  return picked;
}

/**
 * Seçilen kategori ve zorluk için adaylar: önce saf task, sonra karma, sonra karma ★.
 * Ör. Fiziksel + Kolay → 1 saf Fiziksel + 1 karma (Fiziksel + Zihinsel) + 1 karma ★ (Fiziksel +
 * Finansal + Mutluluk); Din + Kolay → 1 saf Din + 1 Din + özellik + 1 Din + özellik + Mutluluk.
 * Saf adayda ★ olmayan tercih edilir. Bir tür havuzda yoksa eksik yer öbür türlerden doldurulur.
 * Karma task yalnız ana kategorisinin altında çıkar.
 */
export function pickCandidates<T extends CandidateTemplate>(
  pool: readonly T[],
  request: CandidateRequest,
  randomInt: RandomInt,
): T[] {
  if (!isTaskCategoryOpen(request.stage, request.category)) {
    throw new TaskRuleViolation("CATEGORY_LOCKED");
  }
  const eligible = pool.filter(
    (t) =>
      t.difficulty === request.difficulty &&
      t.stages.includes(request.stage) &&
      t.categories[0] === request.category,
  );
  const pure = eligible.filter((t) => t.categories.length === 1);
  const purePlain = pure.filter((t) => !t.happiness);
  const mixedPlain = eligible.filter((t) => t.categories.length === 2 && !t.happiness);
  const mixedHappy = eligible.filter((t) => t.categories.length === 2 && t.happiness);
  const picked = [
    ...sample(purePlain.length > 0 ? purePlain : pure, 1, randomInt),
    ...sample(mixedPlain, 1, randomInt),
    ...sample(mixedHappy, 1, randomInt),
  ];
  // Bir tür eksikse kalan adaylardan tamamlanır (havuz yetersizse daha az aday çıkar).
  if (picked.length < CANDIDATE_COUNT) {
    const rest = eligible.filter((t) => !picked.includes(t));
    picked.push(...sample(rest, CANDIDATE_COUNT - picked.length, randomInt));
  }
  return picked;
}
