import { describe, expect, it } from "vitest";

import { lifeStripModel } from "./life-strip-model";

describe("lifeStripModel", () => {
  const character = { birthDate: "2026-10-01", seasonKey: "2026-10" };

  it("çocuk: yaş, bonus ve gençliğe kalan gün", () => {
    // 4 Ekim 12:00 İstanbul → 4. gün, 9 yaş; sezon 1 Kasım 00:00 İstanbul'da biter.
    const model = lifeStripModel(character, new Date("2026-10-04T09:00:00Z"));
    expect(model).toMatchObject({
      personalDay: 4,
      age: 9,
      stage: "childhood",
      bonusPct: 10,
      next: { stage: "youth", inDays: 3 },
      seasonLeft: { days: 27, hours: 12, minutes: 0 },
    });
  });

  it("yaşlı: kayıp bonusu, sonraki dönem yok, son saatlerde dakika", () => {
    const model = lifeStripModel(character, new Date("2026-10-31T19:15:00Z"));
    expect(model).toMatchObject({ stage: "oldAge", age: 90, bonusPct: 50, next: null });
    expect(model.seasonLeft).toEqual({ days: 0, hours: 1, minutes: 45 });
  });
});
