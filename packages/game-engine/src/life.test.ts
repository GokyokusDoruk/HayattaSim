import { describe, expect, it } from "vitest";
import { ageOnDay, lifeStageOnDay, lifeStatus, personalDay } from "./life.js";

describe("yaş ve dönem (game-rules §5)", () => {
  it("doğum günü 1. kişisel gündür, her gün +12 yaş", () => {
    expect(personalDay("2026-10-05", "2026-10-05")).toBe(1);
    expect(personalDay("2026-10-05", "2026-10-07")).toBe(3);
    expect(ageOnDay(1)).toBe(0);
    expect(ageOnDay(2)).toBe(12);
  });

  it("tablodaki sınırlar: 1 çocukluk, 2 gençlik, 3–4 yetişkinlik, 5–6 orta yaş, 7+ yaşlılık", () => {
    expect([lifeStageOnDay(1), ageOnDay(1)]).toEqual(["childhood", 0]);
    expect([lifeStageOnDay(2), ageOnDay(2)]).toEqual(["youth", 12]);
    expect([lifeStageOnDay(3), ageOnDay(3)]).toEqual(["adulthood", 24]);
    expect([lifeStageOnDay(4), ageOnDay(4)]).toEqual(["adulthood", 36]);
    expect([lifeStageOnDay(5), ageOnDay(5)]).toEqual(["middleAge", 48]);
    expect([lifeStageOnDay(6), ageOnDay(6)]).toEqual(["middleAge", 60]);
    expect([lifeStageOnDay(7), ageOnDay(7)]).toEqual(["oldAge", 72]);
  });

  it("gün İstanbul gece yarısında değişir", () => {
    // 2026-10-05 20:59Z = İstanbul 23:59 (hâlâ 1. gün); 21:00Z = İstanbul 6 Ekim 00:00.
    expect(lifeStatus("2026-10-05", new Date("2026-10-05T20:59:59Z")).personalDay).toBe(1);
    expect(lifeStatus("2026-10-05", new Date("2026-10-05T21:00:00Z")).personalDay).toBe(2);
  });

  it("şerit bilgisi: sonraki döneme kalan gün ve dönem bonusu", () => {
    const child = lifeStatus("2026-10-26", new Date("2026-10-26T09:00:00Z"));
    expect(child).toEqual({
      personalDay: 1,
      age: 0,
      stage: "childhood",
      stageBonus: { categoryGainPct: { mental: 10 }, categorySpeedPct: { mental: 10 } },
      next: { stage: "youth", inDays: 1 },
    });
    const middle = lifeStatus("2026-10-26", new Date("2026-10-30T09:00:00Z"));
    expect(middle).toMatchObject({
      personalDay: 5,
      stage: "middleAge",
      stageBonus: { lossReductionPct: 25, categoryGainPct: { team: 10 } },
      next: { stage: "oldAge", inDays: 2 },
    });
    const old = lifeStatus("2026-10-26", new Date("2026-11-01T09:00:00Z"));
    expect(old).toMatchObject({ stage: "oldAge", next: null });
  });

  it("geçersiz tarihler reddedilir", () => {
    expect(() => personalDay("2026-10-05", "2026-10-04")).toThrow(RangeError);
    expect(() => personalDay("5 Ekim", "2026-10-04")).toThrow(RangeError);
  });
});
