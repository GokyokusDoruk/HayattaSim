import { describe, expect, it } from "vitest";
import { professionChoiceBlocker, professionRequired, taskStartBlocker } from "./profession.js";

// Doğum 2026-10-01 → 2. gün (gençlik) 2026-10-02, 3. gün (yetişkinlik) 2026-10-03. Saatler İstanbul öğlesi.
const BIRTH = "2026-10-01";
const onDay = (day: number) => new Date(Date.UTC(2026, 9, day, 9));

describe("zorunlu meslek (game-rules §5)", () => {
  it("çocuklukta ve gençlikte meslek seçilemez ve istenmez", () => {
    for (const day of [1, 2]) {
      expect(professionChoiceBlocker(BIRTH, null, onDay(day))).toBe("PROFESSION_TOO_EARLY");
      expect(professionRequired(BIRTH, null, onDay(day))).toBe(false);
      expect(taskStartBlocker(BIRTH, null, onDay(day))).toBeNull();
    }
  });

  it("3. gün ve sonrasında meslek yoksa task başlatılamaz", () => {
    for (const day of [3, 5, 7]) {
      expect(professionRequired(BIRTH, null, onDay(day))).toBe(true);
      expect(taskStartBlocker(BIRTH, null, onDay(day))).toBe("PROFESSION_REQUIRED");
    }
  });

  it("meslek seçildiyse task başlar; meslek bir daha değişmez", () => {
    expect(taskStartBlocker(BIRTH, "ARTIST", onDay(4))).toBeNull();
    expect(professionChoiceBlocker(BIRTH, "ARTIST", onDay(4))).toBe("PROFESSION_ALREADY_CHOSEN");
  });
});
