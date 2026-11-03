import { describe, expect, it } from "vitest";

import { lifeStripModel } from "./life-strip-model";

describe("lifeStripModel", () => {
  const character = { birthDate: "2026-10-26", seasonKey: "2026-10-26" };

  it("çocuk: yaş, bonus ve gençliğe kalan gün", () => {
    // 26 Ekim 12:00 İstanbul → 1. gün, 0 yaş; sezon 2 Kasım 00:00 İstanbul'da biter.
    const model = lifeStripModel(character, new Date("2026-10-26T09:00:00Z"));
    expect(model).toMatchObject({
      personalDay: 1,
      age: 0,
      stage: "childhood",
      next: { stage: "youth", inDays: 1 },
      seasonLeft: { days: 6, hours: 12, minutes: 0 },
    });
  });

  it("yaşlı, sonraki dönem yok, son saatlerde dakika", () => {
    const model = lifeStripModel(character, new Date("2026-11-01T19:15:00Z"));
    expect(model).toMatchObject({ stage: "oldAge", age: 72, next: null });
    expect(model.seasonLeft).toEqual({ days: 0, hours: 1, minutes: 45 });
  });
});
