// Grup taskı (game-rules §10, OD-20, T48): tek zar, ortak şans ve süre; ödülü herkes kendi payına alır.
//
// Becerilerin ortalaması (Doruk, T48): taskın ana kategorisine göre her üyenin yetenek ağacından gelen
// şans, kazanç (kategori ve "tüm tasklar"), kayıp azaltma ve hız bonusları katılan üye sayısına
// bölünür (en yakın tam sayıya, tam yarı yukarı). Kazançta kategori ve "tüm tasklar" ortalamaları
// çarpılır (%115 × %105). Arkadaşlık uyumu ve grup kazancı +%50 kaldırıldı.
// - Şans = temel şans + ortalama şans bonusu + günün eventi, %0–100 arası.
// - Süre = zorluğun süresi × ortalama hız × günün eventi. Üyelerin kendi dönem hızı uygulanmaz.
// - Günün eventinden yalnızca "tüm tasklar" ve "grup taskları" etkileri uygulanır; kategoriye özel
//   eventler grup taskını etkilemez (Doruk, T25).
// - Kazanç ve kayıp her üye için `previewTask(kind: "group", skillsOverride)` ile: ortalama beceriler,
//   kendi dönemi, meslek yok.

import {
  type Difficulty,
  MAX_SUCCESS_CHANCE,
  TASK_CATEGORIES,
  GAME_SPEED,
  GROUP_BASE_SUCCESS,
  TASK_DIFFICULTY,
  type TaskCategory,
} from "@hayattasim/shared";
import { type DailyEffect, dailyEffectTotals } from "./daily-event.js";
import { type OwnedSkill, type SkillBonuses, skillBonuses } from "./skills.js";
import { ceilDiv, roundHalfUp } from "./task.js";

export interface GroupTaskInput {
  difficulty: Difficulty;
  categories: readonly [TaskCategory] | readonly [TaskCategory, TaskCategory];
  /** Katılan her üyenin becerileri (kuran dahil). */
  memberSkills: readonly (readonly OwnedSkill[])[];
  dailyEffects?: readonly DailyEffect[];
}

export interface GroupTaskPreview {
  durationMs: number;
  successPct: number;
  /** Üyelerin ortalama beceri bonusları (ana kategori + "tüm tasklar"). */
  skills: GroupSkillAverages;
}

/** Ortalamalar tam yüzde puanıdır. Kayıp azaltmaları üyede çarpılır, sonra ortalanır. */
export interface GroupSkillAverages {
  successPct: number;
  gainPct: number;
  gainAllPct: number;
  speedPct: number;
  speedAllPct: number;
  lossReductionPct: number;
  lossReductionAllPct: number;
}

const MINUTE_MS = 60_000;

/** Üyelerin yetenek bonuslarının ana kategoriye göre ortalaması. */
export function averageSkills(
  memberSkills: readonly (readonly OwnedSkill[])[],
  main: TaskCategory,
): GroupSkillAverages {
  if (memberSkills.length === 0) throw new RangeError("Grup taskında en az bir üye olmalı");
  const bonuses = memberSkills.map((skills) => skillBonuses(skills));
  const mean = (pick: (b: SkillBonuses) => number) =>
    roundHalfUp(
      bonuses.reduce((sum, b) => sum + pick(b), 0),
      bonuses.length,
    );
  return {
    successPct: mean((b) => b.success[main]),
    gainPct: mean((b) => b.gain[main]),
    gainAllPct: mean((b) => b.gainAll),
    speedPct: mean((b) => b.speed[main]),
    speedAllPct: mean((b) => b.speedAll),
    lossReductionPct: mean((b) => reduction(b.lossReductions[main])),
    lossReductionAllPct: mean((b) => reduction(b.lossReductionsAll)),
  };
}

function reduction(percentages: readonly number[]): number {
  return Math.round(100 - percentages.reduce((kept, pct) => (kept * (100 - pct)) / 100, 100));
}

/** `previewTask`'a `skillsOverride` olarak verilen, ortalamalardan kurulmuş beceri bonusları. */
export function groupSkillBonuses(main: TaskCategory, avg: GroupSkillAverages): SkillBonuses {
  const zero = () =>
    Object.fromEntries(TASK_CATEGORIES.map((c) => [c, 0])) as Record<TaskCategory, number>;
  const empty = () =>
    Object.fromEntries(TASK_CATEGORIES.map((c) => [c, [] as number[]])) as Record<
      TaskCategory,
      number[]
    >;
  const bonuses: SkillBonuses = {
    success: zero(),
    gain: zero(),
    gainAll: avg.gainAllPct,
    speed: zero(),
    speedAll: avg.speedAllPct,
    lossReductions: empty(),
    lossReductionsAll: avg.lossReductionAllPct > 0 ? [avg.lossReductionAllPct] : [],
  };
  bonuses.success[main] = avg.successPct;
  bonuses.gain[main] = avg.gainPct;
  bonuses.speed[main] = avg.speedPct;
  if (avg.lossReductionPct > 0) bonuses.lossReductions[main] = [avg.lossReductionPct];
  return bonuses;
}

export function previewGroupTask(input: GroupTaskInput): GroupTaskPreview {
  if (input.memberSkills.length === 0) throw new RangeError("Grup taskında en az bir üye olmalı");
  const difficulty = TASK_DIFFICULTY[input.difficulty];
  const main = input.categories[0];
  const event = dailyEffectTotals(input.dailyEffects ?? [], {
    categories: input.categories,
    kind: "group",
  });
  const skills = averageSkills(input.memberSkills, main);
  const successPct = Math.max(
    0,
    Math.min(
      MAX_SUCCESS_CHANCE * 100,
      Math.round(GROUP_BASE_SUCCESS[input.difficulty] * 100) + skills.successPct + event.chancePct,
    ),
  );
  const minutes = ceilDiv(
    difficulty.hours *
      60 *
      (100 - skills.speedPct - skills.speedAllPct) *
      (100 + event.durationPct),
    100 * 100 * GAME_SPEED,
  );
  return { durationMs: minutes * MINUTE_MS, successPct, skills };
}
