import { describe, expect, it } from "vitest";
import { previewGroupTask } from "./group.js";

const s1 = { branch: "strength", level: 1, upgraded: false } as const;
const s2 = { branch: "strength", level: 2, upgraded: false } as const;

describe("previewGroupTask", () => {
  it("şans = temel + beceri bonuslarının ortalaması + uyum bonusu", () => {
    // Ada Güç S1 (+5), Can beceri yok: ortalama 2,5 → 3. Uyum %67 → +5. 75 + 3 + 5 = 83.
    const preview = previewGroupTask({
      difficulty: "easy",
      categories: ["physical"],
      memberSkills: [[s1], []],
      harmonyPct: 67,
    });
    expect(preview).toEqual({
      durationMs: 4 * 60 * 60_000,
      successPct: 83,
      skillBonusPct: 3,
      harmonyBonusPct: 5,
    });
  });

  it("süre zorluğa göre sabit, yalnızca günün eventi değiştirir; şans 0–100 arası", () => {
    const hard = previewGroupTask({
      difficulty: "hard",
      categories: ["physical"],
      memberSkills: [
        [s1, s2],
        [s1, s2],
        [s1, s2],
        [s1, s2],
      ],
      harmonyPct: 0,
      dailyEffects: [{ scope: "group", stat: "duration", pct: -25 }],
    });
    expect(hard.durationMs).toBe(9 * 60 * 60_000);
    expect(hard.successPct).toBe(25 + 10);

    const capped = previewGroupTask({
      difficulty: "easy",
      categories: ["physical"],
      memberSkills: [[s1, s2]],
      harmonyPct: 100,
      dailyEffects: [{ scope: "group", stat: "chance", pct: 20 }],
    });
    expect(capped.successPct).toBe(100);
  });

  it("karma taskta iki kategorinin beceri bonusları toplanır", () => {
    const mixed = previewGroupTask({
      difficulty: "medium",
      categories: ["physical", "team"],
      memberSkills: [[s1, { branch: "fanaticism", level: 1, upgraded: false }], [s1]],
      harmonyPct: 33,
    });
    // (10 + 5) / 2 = 7,5 → 8; uyum %33 → +3. 50 + 8 + 3 = 61.
    expect(mixed.successPct).toBe(61);
  });
});
