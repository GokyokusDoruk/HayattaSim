import { LIFE_STAGE_BONUS, PROFESSION_BONUS } from "@hayattasim/shared";
import { describe, expect, it } from "vitest";

import { bonusEffects } from "./bonus-effects";

describe("bonusEffects", () => {
  it("yetişkinlik: iki kategori kazancı ve bir hız etkisi", () => {
    expect(bonusEffects(LIFE_STAGE_BONUS.adulthood)).toEqual([
      { kind: "categoryGain", pct: 10, category: "financial" },
      { kind: "categoryGain", pct: 10, category: "ideology" },
      { kind: "categorySpeed", pct: 10, category: "financial" },
    ]);
  });

  it("orta yaş: önce takım kazancı, sonra kayıp azalması", () => {
    expect(bonusEffects(LIFE_STAGE_BONUS.middleAge)).toEqual([
      { kind: "categoryGain", pct: 10, category: "team" },
      { kind: "loss", pct: 25 },
    ]);
  });

  it("her meslek tek etki verir", () => {
    expect(bonusEffects(PROFESSION_BONUS.WHITE_COLLAR)).toEqual([{ kind: "gain", pct: 50 }]);
    expect(bonusEffects(PROFESSION_BONUS.ARTIST)).toEqual([{ kind: "speed", pct: 10 }]);
    expect(bonusEffects(PROFESSION_BONUS.WORKER)).toEqual([{ kind: "loss", pct: 50 }]);
  });
});
