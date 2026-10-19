// Grup taskı (game-rules §10, OD-20): tek zar, ortak şans ve süre; ödülü herkes kendi bonuslarıyla alır.
//
// - Şans = temel şans + üyelerin beceri şans bonuslarının ortalaması + uyum bonusu + günün eventi,
//   %0–100 arası. Ortalama yuvarlanır (tam yarı yukarı).
// - Süre zorluğa göre sabittir (4/8/12 saat); üyelerin hız bonusları uygulanmaz, yalnızca günün
//   eventindeki süre etkisi uygulanır (T25).
// - Günün eventinden yalnızca "tüm tasklar" ve "grup taskları" etkileri uygulanır; kategoriye özel
//   eventler (ör. "Takım tasklarında kazanç +%50") grup taskını etkilemez (Doruk, T25).
// - Kazanç ve kayıp her üye için `previewTask(kind: "group")` ile: kendi becerileri ve dönemi, meslek
//   yok, kazanç ayrıca %50 fazla (GROUP_TASK_GAIN_PCT).

import {
  type Difficulty,
  MAX_SUCCESS_CHANCE,
  TASK_DIFFICULTY,
  type TaskCategory,
} from "@hayattasim/shared";
import { type DailyEffect, dailyEffectTotals } from "./daily-event.js";
import { type OwnedSkill, skillBonuses } from "./skills.js";
import { harmonySuccessBonusPct } from "./social.js";
import { ceilDiv, roundHalfUp } from "./task.js";

export interface GroupTaskInput {
  difficulty: Difficulty;
  categories: readonly [TaskCategory] | readonly [TaskCategory, TaskCategory];
  /** Katılan her üyenin becerileri (kuran dahil). */
  memberSkills: readonly (readonly OwnedSkill[])[];
  /** Grubun uyum yüzdesi (tüm ikililerin ortalaması). */
  harmonyPct: number;
  dailyEffects?: readonly DailyEffect[];
}

export interface GroupTaskPreview {
  durationMs: number;
  successPct: number;
  /** Üyelerin beceri şans bonuslarının ortalaması (yuvarlanmış). */
  skillBonusPct: number;
  harmonyBonusPct: number;
}

const MINUTE_MS = 60_000;

export function previewGroupTask(input: GroupTaskInput): GroupTaskPreview {
  if (input.memberSkills.length === 0) throw new RangeError("Grup taskında en az bir üye olmalı");
  const difficulty = TASK_DIFFICULTY[input.difficulty];
  const event = dailyEffectTotals(input.dailyEffects ?? [], {
    categories: input.categories,
    kind: "group",
  });
  const skillTotals = input.memberSkills.map((skills) => {
    const success = skillBonuses(skills).success;
    return input.categories.reduce((sum, c) => sum + success[c], 0);
  });
  const skillBonusPct = roundHalfUp(
    skillTotals.reduce((sum, s) => sum + s, 0),
    skillTotals.length,
  );
  const harmonyBonusPct = harmonySuccessBonusPct(input.harmonyPct);
  const successPct = Math.max(
    0,
    Math.min(
      MAX_SUCCESS_CHANCE * 100,
      Math.round(difficulty.baseSuccess * 100) + skillBonusPct + harmonyBonusPct + event.chancePct,
    ),
  );
  const n = input.categories.length;
  const minutes = ceilDiv(difficulty.hours * 60 * (100 * n + event.durationPctTimesN), 100 * n);
  return { durationMs: minutes * MINUTE_MS, successPct, skillBonusPct, harmonyBonusPct };
}
