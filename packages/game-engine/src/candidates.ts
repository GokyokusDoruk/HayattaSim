// Task adayları (game-rules §8): oyuncu kategori + zorluk seçer, sunucu 3 aday sunar:
// 1 saf + 2 karma; çocuklukta 3'ü de saf. Biten task havuzdan silinmez, yine aday çıkabilir.

import type { Difficulty, LifeStage, TaskCategory } from "@hayattasim/shared";
import { isTaskCategoryOpen } from "./task.js";

export const CANDIDATE_COUNT = 3;

export interface CandidateTemplate {
  id: string;
  /** Saf taskta tek, karma taskta iki kategori. */
  categories: readonly TaskCategory[];
  difficulty: Difficulty;
  stages: readonly LifeStage[];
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
 * Seçilen kategori ve zorluk için adaylar: önce saf task, sonra karma tasklar.
 * Ör. yetişkin + Fiziksel + Kolay → 1 saf Fiziksel kolay + 2 karma (Fiziksel + bir kimlik) kolay.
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
      t.categories.includes(request.category),
  );
  const pure = eligible.filter((t) => t.categories.length === 1);
  const mixed = eligible.filter((t) => t.categories.length === 2);
  if (request.stage === "childhood") return sample(pure, CANDIDATE_COUNT, randomInt);
  return [...sample(pure, 1, randomInt), ...sample(mixed, CANDIDATE_COUNT - 1, randomInt)];
}
