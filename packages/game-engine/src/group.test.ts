import { describe, expect, it, vi } from "vitest";

// Bu dosya kuralları (bonuslar, birleşim, yuvarlama) 1 kat hızda sınar; GAME_SPEED hızı game-speed.test.ts içindedir.
vi.mock("@hayattasim/shared", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@hayattasim/shared")>()),
  GAME_SPEED: 1,
}));
import { averageSkills, groupSkillBonuses, previewGroupTask } from "./group.js";
import { previewTask } from "./task.js";

const s1 = { branch: "strength", level: 1, upgraded: false } as const;
const s2 = { branch: "strength", level: 2, upgraded: false } as const;

describe("previewGroupTask", () => {
  it("şans = temel + üyelerin ortalama şans bonusu (uyum bonusu yok)", () => {
    // Ada Güç S1 (+5), Can beceri yok: ortalama 2,5 → 3. 65 + 3 = 68.
    const preview = previewGroupTask({
      difficulty: "easy",
      categories: ["physical"],
      memberSkills: [[s1], []],
    });
    expect(preview.durationMs).toBe(2 * 60 * 60_000);
    expect(preview.successPct).toBe(68);
    expect(preview.skills.successPct).toBe(3);
  });

  it("ortalama tam sayıya yuvarlanır (Doruk örneği: +15 ve +35 → +25)", () => {
    const avg = averageSkills([[s1, s2], [s1]], "physical");
    expect(avg.successPct).toBe(Math.round((10 + 5) / 2));
  });

  it("şans 0–100 arası, süreyi günün eventi değiştirir", () => {
    const hard = previewGroupTask({
      difficulty: "hard",
      categories: ["physical"],
      memberSkills: [
        [s1, s2],
        [s1, s2],
      ],
      dailyEffects: [{ scope: "group", stat: "duration", pct: -25 }],
    });
    expect(hard.durationMs).toBe(6 * 60 * 60_000);
    expect(hard.successPct).toBe(15 + 10);

    const capped = previewGroupTask({
      difficulty: "easy",
      categories: ["physical"],
      memberSkills: [[s1, s2]],
      dailyEffects: [{ scope: "group", stat: "chance", pct: 40 }],
    });
    expect(capped.successPct).toBe(100);
  });

  it("karma taskta yalnızca ana kategorinin yetenekleri sayılır", () => {
    const mixed = previewGroupTask({
      difficulty: "medium",
      categories: ["physical", "team"],
      memberSkills: [[s1, { branch: "fanaticism", level: 1, upgraded: false }], [s1]],
    });
    expect(mixed.successPct).toBe(40 + 5);
  });

  it("previewTask(kind: group, skillsOverride) ile aynı şansı verir", () => {
    const memberSkills = [[s1, s2], [s1]];
    const group = previewGroupTask({
      difficulty: "medium",
      categories: ["physical"],
      memberSkills,
    });
    const avg = averageSkills(memberSkills, "physical");
    const solo = previewTask({
      kind: "group",
      difficulty: "medium",
      categories: ["physical"],
      rewards: { physical: 80 },
      stage: "adulthood",
      profession: null,
      skills: [],
      skillsOverride: groupSkillBonuses("physical", avg),
    });
    expect(solo.successPct).toBe(group.successPct);
    expect(solo.durationMs).toBe(group.durationMs);
  });
});
