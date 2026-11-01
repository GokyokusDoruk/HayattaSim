import { describe, expect, it } from "vitest";
import { SKILL_LEVEL_COST, TASK_DIFFICULTY } from "./game-config.js";

describe("game-config", () => {
  it("kayıp her zorlukta ödülün yarısıdır", () => {
    for (const d of Object.values(TASK_DIFFICULTY)) {
      expect(d.loss * 2).toBe(d.reward);
    }
  });

  it("ödül altı eşit birime bölünür (task payları 50+10, 40+10+10 gibi; Doruk, T37)", () => {
    for (const d of Object.values(TASK_DIFFICULTY)) {
      expect(d.reward % 6).toBe(0);
      expect((d.reward / 6) % 10).toBe(0);
    }
  });

  it("ilk üç beceri maliyeti artan sırada (S4 yalnız kimlik dallarında; T69'da S4'e dokunulmadı)", () => {
    const firstThree = SKILL_LEVEL_COST.slice(0, 3);
    expect([...firstThree]).toEqual([...firstThree].sort((a, b) => a - b));
  });
});
