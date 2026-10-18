import { type LifeStatus, lifeStatus } from "@hayattasim/game-engine";
import { msUntilSeasonEnd, seasonBounds } from "@hayattasim/shared";

import type { Character } from "./character-client";

export interface LifeStripModel extends LifeStatus {
  /** Dönem bonusunun yüzdesi (ör. çocuklukta 10 = tasklar %10 hızlı). */
  bonusPct: number;
  seasonLeft: { days: number; hours: number; minutes: number };
}

/** Üst bilgi şeridinin gösterdiği değerler; hesap game-engine'de, burada yalnızca biçimlenir. */
export function lifeStripModel(
  character: Pick<Character, "birthDate" | "seasonKey">,
  now: Date,
): LifeStripModel {
  const status = lifeStatus(character.birthDate, now);
  const { gainPct, speedPct, lossReductionPct } = status.stageBonus;
  const totalMinutes = Math.floor(
    msUntilSeasonEnd(seasonBounds(character.seasonKey), now) / 60_000,
  );
  return {
    ...status,
    bonusPct: gainPct ?? speedPct ?? lossReductionPct ?? 0,
    seasonLeft: {
      days: Math.floor(totalMinutes / 1440),
      hours: Math.floor((totalMinutes % 1440) / 60),
      minutes: totalMinutes % 60,
    },
  };
}
