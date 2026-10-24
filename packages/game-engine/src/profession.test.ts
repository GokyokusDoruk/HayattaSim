import { describe, expect, it } from "vitest";
import { professionChoiceBlocker, professionRequired, taskStartBlocker } from "./profession.js";

// Doğum 2026-10-01 → 12. gün (gençlik) 2026-10-12, 13. gün (yetişkinlik) 2026-10-13. Saatler İstanbul öğlesi.
const BIRTH = "2026-10-01";
const onDay = (day: number) => new Date(Date.UTC(2026, 9, day, 9));

describe("zorunlu meslek (game-rules §5)", () => {
  it("çocuklukta ve gençlikte meslek seçilemez ve istenmez", () => {
    for (const day of [6, 12]) {
      expect(professionChoiceBlocker(BIRTH, null, onDay(day))).toBe("PROFESSION_TOO_EARLY");
      expect(professionRequired(BIRTH, null, onDay(day))).toBe(false);
      expect(taskStartBlocker(BIRTH, null, onDay(day))).toBeNull();
    }
  });

  it("13. gün ve sonrasında meslek yoksa task başlatılamaz", () => {
    for (const day of [13, 15, 25]) {
      expect(professionRequired(BIRTH, null, onDay(day))).toBe(true);
      expect(taskStartBlocker(BIRTH, null, onDay(day))).toBe("PROFESSION_REQUIRED");
    }
  });

  it("meslek seçildiyse task başlar; meslek bir daha değişmez", () => {
    expect(taskStartBlocker(BIRTH, "ARTIST", onDay(14))).toBeNull();
    expect(professionChoiceBlocker(BIRTH, "ARTIST", onDay(14))).toBe("PROFESSION_ALREADY_CHOSEN");
  });
});
