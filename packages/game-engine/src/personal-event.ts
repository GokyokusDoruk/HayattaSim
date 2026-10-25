// Kişisel seçimli event (game-rules §9, personal-events-draft): günde bir kez, oyuncunun dönemine ve
// mesleğine uygun bir durum ve iki seçenek. Sonuç seçince hemen çıkar.
//
// - Riskli seçenek: temel şans %50; seçeneğin kategorilerindeki her beceri seviyesi tasklardaki gibi
//   şans ekler (+%5, geliştirilmişse +%10); en fazla %100.
// - Dönem ve meslek bonusları burada da geçerlidir: kazançlar dönem+meslek kazancıyla artar, kayıplar
//   dönem+meslek kayıp azaltmalarıyla azalır. Mutluluk bonuslardan etkilenmez.
// - Günün ortak eventi: güvenli seçeneklere mutluluk ya da riskli seçeneklere şans ekleyebilir.

import {
  type LifeStage,
  MAX_SUCCESS_CHANCE,
  type Profession,
  type TaskCategory,
} from "@hayattasim/shared";
import type { RandomInt } from "./candidates.js";
import { type OwnedSkill, skillBonuses } from "./skills.js";
import { ceilDiv, lifeBonuses, type PointAmounts, type RewardKey, roundHalfUp } from "./task.js";

export const RISKY_BASE_CHANCE_PCT = 50;

export interface EventPointChange {
  target: RewardKey;
  amount: number;
}

export interface EventOption {
  kind: "risky" | "safe";
  success?: readonly EventPointChange[];
  failure?: readonly EventPointChange[];
  always?: readonly EventPointChange[];
}

export interface PersonalEventCandidate {
  id: string;
  stages: readonly LifeStage[];
  /** Boşsa herkese açık. */
  professions: readonly Profession[];
}

/** Oyuncunun dönemine uyan; meslekli eventler yalnızca o mesleğe çıkar. */
export function eligiblePersonalEvents<T extends PersonalEventCandidate>(
  pool: readonly T[],
  stage: LifeStage,
  profession: Profession | null,
): T[] {
  return pool.filter(
    (e) =>
      e.stages.includes(stage) &&
      (e.professions.length === 0 || (profession !== null && e.professions.includes(profession))),
  );
}

/** Günün eventi: uygun eventlerden biri eşit şansla. Daha önce çıkmış event yine çıkabilir (Doruk). */
export function pickPersonalEvent<T extends PersonalEventCandidate>(
  pool: readonly T[],
  stage: LifeStage,
  profession: Profession | null,
  randomInt: RandomInt,
): T | null {
  const eligible = eligiblePersonalEvents(pool, stage, profession);
  return eligible.length > 0 ? (eligible[randomInt(eligible.length)] as T) : null;
}

/** Günün ortak eventinin seçimli eventlere özel kuralları. */
export interface PersonalEventModifiers {
  /** Güvenli seçeneklere eklenen mutluluk (ör. Sakin Gün +10). */
  safeOptionHappiness?: number;
  /** Riskli seçeneklerin şansına eklenen puan (ör. Festival Ayı Açılışı +25). */
  riskyOptionChancePct?: number;
}

export interface OptionInput {
  stage: LifeStage;
  profession: Profession | null;
  skills: readonly OwnedSkill[];
  modifiers?: PersonalEventModifiers;
}

export interface OptionPreview {
  kind: "risky" | "safe";
  /** Riskli seçeneğin başarı şansı (tam sayı yüzde); güvenli seçenekte null. */
  chancePct: number | null;
  /** Başarıda (riskli) gelenler; güvenli seçenekte boş. */
  success: PointAmounts;
  /** Başarısızlıkta (riskli) gidenler, eksi sayılar; güvenli seçenekte boş. */
  failure: PointAmounts;
  /** Sonuçtan bağımsız; güvenli seçeneğin kesin sonucu. */
  always: PointAmounts;
}

/** Seçeneğin kategorileri: başarıda puan verdiği alanlar (mutluluk hariç). */
function optionCategories(option: EventOption): TaskCategory[] {
  const targets = (option.success ?? []).map((c) => c.target);
  return [...new Set(targets.filter((t): t is TaskCategory => t !== "happiness"))];
}

/** Bonuslar uygulanmış seçenek: kartta gösterilen ve seçince uygulanan değerler. */
export function previewOption(option: EventOption, input: OptionInput): OptionPreview {
  const life = lifeBonuses(input.stage, input.profession);
  const kept = life.lossReductions.reduce((product, pct) => product * (100 - pct), 1);
  const scale = 100 ** life.lossReductions.length;
  // Dönemin kategoriye özel kazancı hedef kategoriye uygulanır (T58).
  const gainFor = (target: TaskCategory) =>
    lifeBonuses(input.stage, input.profession, {}, target).gainPct;
  const apply = (changes: readonly EventPointChange[] = []): PointAmounts => {
    const result: PointAmounts = {};
    for (const { target, amount } of changes) {
      let value = amount;
      if (target !== "happiness") {
        value =
          amount > 0
            ? roundHalfUp(amount * (100 + gainFor(target)), 100)
            : -Math.max(1, ceilDiv(-amount * kept, scale));
      }
      result[target] = (result[target] ?? 0) + value;
    }
    return result;
  };

  const always = apply(option.always);
  if (option.kind === "safe") {
    const extra = input.modifiers?.safeOptionHappiness ?? 0;
    if (extra > 0) always.happiness = (always.happiness ?? 0) + extra;
    return { kind: "safe", chancePct: null, success: {}, failure: {}, always };
  }

  const skills = skillBonuses(input.skills);
  const chancePct = Math.min(
    MAX_SUCCESS_CHANCE * 100,
    RISKY_BASE_CHANCE_PCT +
      optionCategories(option).reduce((sum, c) => sum + skills.success[c], 0) +
      (input.modifiers?.riskyOptionChancePct ?? 0),
  );
  return {
    kind: "risky",
    chancePct,
    success: apply(option.success),
    failure: apply(option.failure),
    always,
  };
}

/** Seçimin puan değişimi. Riskli seçenekte `succeeded` zarın sonucudur; güvenli seçenekte yok sayılır. */
export function optionOutcome(preview: OptionPreview, succeeded: boolean): PointAmounts {
  const result: PointAmounts = { ...preview.always };
  if (preview.kind === "risky") {
    for (const [key, amount] of Object.entries(succeeded ? preview.success : preview.failure) as [
      RewardKey,
      number,
    ][]) {
      result[key] = (result[key] ?? 0) + amount;
    }
  }
  return result;
}
