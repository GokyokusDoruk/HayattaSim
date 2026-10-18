import { describe, expect, it } from "vitest";
import { ageOnDay, lifeStageOnDay, lifeStatus, personalDay } from "./life.js";

describe("yaş ve dönem (game-rules §5)", () => {
  it("doğum günü 1. kişisel gündür, her gün +3 yaş", () => {
    expect(personalDay("2026-10-05", "2026-10-05")).toBe(1);
    expect(personalDay("2026-10-05", "2026-10-07")).toBe(3);
    expect(ageOnDay(1)).toBe(0);
    expect(ageOnDay(2)).toBe(3);
  });

  it("tablodaki sınırlar: 1–10 çocukluk, 11–20 yetişkinlik, 21+ yaşlılık", () => {
    expect([lifeStageOnDay(10), ageOnDay(10)]).toEqual(["childhood", 27]);
    expect([lifeStageOnDay(11), ageOnDay(11)]).toEqual(["adulthood", 30]);
    expect([lifeStageOnDay(20), ageOnDay(20)]).toEqual(["adulthood", 57]);
    expect([lifeStageOnDay(21), ageOnDay(21)]).toEqual(["oldAge", 60]);
    expect([lifeStageOnDay(31), ageOnDay(31)]).toEqual(["oldAge", 90]);
  });

  it("gün İstanbul gece yarısında değişir", () => {
    // 2026-10-05 20:59Z = İstanbul 23:59 (hâlâ 1. gün); 21:00Z = İstanbul 6 Ekim 00:00.
    expect(lifeStatus("2026-10-05", new Date("2026-10-05T20:59:59Z")).personalDay).toBe(1);
    expect(lifeStatus("2026-10-05", new Date("2026-10-05T21:00:00Z")).personalDay).toBe(2);
  });

  it("şerit bilgisi: sonraki döneme kalan gün ve dönem bonusu", () => {
    const child = lifeStatus("2026-10-01", new Date("2026-10-08T09:00:00Z"));
    expect(child).toEqual({
      personalDay: 8,
      age: 21,
      stage: "childhood",
      stageBonus: { speedPct: 10 },
      next: { stage: "adulthood", inDays: 3 },
    });
    const old = lifeStatus("2026-10-01", new Date("2026-10-25T09:00:00Z"));
    expect(old).toMatchObject({ stage: "oldAge", next: null });
  });

  it("geçersiz tarihler reddedilir", () => {
    expect(() => personalDay("2026-10-05", "2026-10-04")).toThrow(RangeError);
    expect(() => personalDay("5 Ekim", "2026-10-04")).toThrow(RangeError);
  });
});
