// Yaş ve yaşam dönemi (game-rules §5): 1. kişisel gün oluşturma günüdür, her tam sunucu günü +3 yaş.

import {
  AGE_YEARS_PER_DAY,
  LIFE_STAGE_BONUS,
  LIFE_STAGE_DAYS,
  LIFE_STAGES,
  type LifeStage,
  type TaskBonus,
  toGameDate,
} from "@hayattasim/shared";

const DAY_MS = 24 * 60 * 60 * 1000;
const GAME_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

function gameDateToUtcMs(date: string): number {
  if (!GAME_DATE_PATTERN.test(date)) throw new RangeError(`Geçersiz gün: ${date}`);
  return Date.parse(`${date}T00:00:00Z`);
}

/** Kaçıncı kişisel gün: doğum günü 1'dir. Ör. doğum 2026-10-05, bugün 2026-10-07 → 3. */
export function personalDay(birthDate: string, today: string): number {
  const days = Math.round((gameDateToUtcMs(today) - gameDateToUtcMs(birthDate)) / DAY_MS);
  if (days < 0) throw new RangeError("Bugün doğum gününden önce olamaz");
  return days + 1;
}

/** Kişisel güne göre yaş: 1. gün 0, 13. gün 36, 25. gün 72. */
export function ageOnDay(day: number): number {
  return (day - 1) * AGE_YEARS_PER_DAY;
}

export function lifeStageOnDay(day: number): LifeStage {
  for (const stage of LIFE_STAGES) {
    const { lastDay } = LIFE_STAGE_DAYS[stage];
    if (lastDay === null || day <= lastDay) return stage;
  }
  throw new Error("Ulaşılamaz");
}

export interface LifeStatus {
  personalDay: number;
  age: number;
  stage: LifeStage;
  stageBonus: TaskBonus;
  /** Sonraki dönem ve ona kalan gün (ör. 4. günde gençliğe 3 gün); son dönemde null. */
  next: { stage: Exclude<LifeStage, "childhood">; inDays: number } | null;
}

/** Üst bilgi şeridinin gösterdiği yaş/dönem bilgisi; `now` İstanbul takvimine çevrilir. */
export function lifeStatus(birthDate: string, now: Date): LifeStatus {
  const day = personalDay(birthDate, toGameDate(now));
  const stage = lifeStageOnDay(day);
  const nextStage = LIFE_STAGES[LIFE_STAGES.indexOf(stage) + 1] as
    Exclude<LifeStage, "childhood"> | undefined;
  return {
    personalDay: day,
    age: ageOnDay(day),
    stage,
    stageBonus: LIFE_STAGE_BONUS[stage],
    next: nextStage
      ? { stage: nextStage, inDays: LIFE_STAGE_DAYS[nextStage].firstDay - day }
      : null,
  };
}
