import { describe, expect, it } from "vitest";
import { ageOnDay, lifeStageOnDay, lifeStatus, personalDay } from "./life.js";

describe("yaş ve dönem (game-rules §5)", () => {
  it("doğum günü 1. kişisel gündür, her gün +3 yaş", () => {
    expect(personalDay("2026-10-05", "2026-10-05")).toBe(1);
    expect(personalDay("2026-10-05", "2026-10-07")).toBe(3);
    expect(ageOnDay(1)).toBe(0);
    expect(ageOnDay(2)).toBe(3);
  });

  it("tablodaki sınırlar: 1–6 çocukluk, 7–12 gençlik, 13–18 yetişkinlik, 19–24 orta yaş, 25+ yaşlılık", () => {
    expect([lifeStageOnDay(6), ageOnDay(6)]).toEqual(["childhood", 15]);
    expect([lifeStageOnDay(7), ageOnDay(7)]).toEqual(["youth", 18]);
    expect([lifeStageOnDay(12), ageOnDay(12)]).toEqual(["youth", 33]);
    expect([lifeStageOnDay(13), ageOnDay(13)]).toEqual(["adulthood", 36]);
    expect([lifeStageOnDay(18), ageOnDay(18)]).toEqual(["adulthood", 51]);
    expect([lifeStageOnDay(19), ageOnDay(19)]).toEqual(["middleAge", 54]);
    expect([lifeStageOnDay(24), ageOnDay(24)]).toEqual(["middleAge", 69]);
    expect([lifeStageOnDay(25), ageOnDay(25)]).toEqual(["oldAge", 72]);
    expect([lifeStageOnDay(31), ageOnDay(31)]).toEqual(["oldAge", 90]);
  });

  it("gün İstanbul gece yarısında değişir", () => {
    // 2026-10-05 20:59Z = İstanbul 23:59 (hâlâ 1. gün); 21:00Z = İstanbul 6 Ekim 00:00.
    expect(lifeStatus("2026-10-05", new Date("2026-10-05T20:59:59Z")).personalDay).toBe(1);
    expect(lifeStatus("2026-10-05", new Date("2026-10-05T21:00:00Z")).personalDay).toBe(2);
  });

  it("şerit bilgisi: sonraki döneme kalan gün ve dönem bonusu", () => {
    const child = lifeStatus("2026-10-01", new Date("2026-10-04T09:00:00Z"));
    expect(child).toEqual({
      personalDay: 4,
      age: 9,
      stage: "childhood",
      stageBonus: { categoryGainPct: { mental: 10 }, categorySpeedPct: { mental: 10 } },
      next: { stage: "youth", inDays: 3 },
    });
    const middle = lifeStatus("2026-10-01", new Date("2026-10-20T09:00:00Z"));
    expect(middle).toMatchObject({
      stage: "middleAge",
      stageBonus: { lossReductionPct: 25, categoryGainPct: { team: 10 } },
      next: { stage: "oldAge", inDays: 5 },
    });
    const old = lifeStatus("2026-10-01", new Date("2026-10-25T09:00:00Z"));
    expect(old).toMatchObject({ stage: "oldAge", next: null });
  });

  it("geçersiz tarihler reddedilir", () => {
    expect(() => personalDay("2026-10-05", "2026-10-04")).toThrow(RangeError);
    expect(() => personalDay("5 Ekim", "2026-10-04")).toThrow(RangeError);
  });
});
