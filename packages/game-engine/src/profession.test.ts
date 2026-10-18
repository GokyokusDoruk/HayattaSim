import { describe, expect, it } from "vitest";
import { professionChoiceBlocker, professionRequired, taskStartBlocker } from "./profession.js";

// Doğum 2026-10-01 → 10. gün 2026-10-10, 11. gün (yetişkinlik) 2026-10-11. Saatler İstanbul öğlesi.
const BIRTH = "2026-10-01";
const onDay = (day: number) => new Date(Date.UTC(2026, 9, day, 9));

describe("zorunlu meslek (game-rules §5)", () => {
  it("çocuklukta meslek seçilemez ve istenmez", () => {
    expect(professionChoiceBlocker(BIRTH, null, onDay(10))).toBe("PROFESSION_TOO_EARLY");
    expect(professionRequired(BIRTH, null, onDay(10))).toBe(false);
    expect(taskStartBlocker(BIRTH, null, onDay(10))).toBeNull();
  });

  it("11. gün ve sonrasında meslek yoksa task başlatılamaz", () => {
    for (const day of [11, 15, 25]) {
      expect(professionRequired(BIRTH, null, onDay(day))).toBe(true);
      expect(taskStartBlocker(BIRTH, null, onDay(day))).toBe("PROFESSION_REQUIRED");
    }
  });

  it("meslek seçildiyse task başlar; meslek bir daha değişmez", () => {
    expect(taskStartBlocker(BIRTH, "ARTIST", onDay(12))).toBeNull();
    expect(professionChoiceBlocker(BIRTH, "ARTIST", onDay(12))).toBe("PROFESSION_ALREADY_CHOSEN");
  });
});
