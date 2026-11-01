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

  it("beceri maliyetleri artan sırada", () => {
    expect([...SKILL_LEVEL_COST]).toEqual([...SKILL_LEVEL_COST].sort((a, b) => a - b));
  });
});
