import { describe, expect, it } from "vitest";
import { SKILL_LEVEL_COST, TASK_DIFFICULTY } from "./game-config.js";

describe("game-config", () => {
  it("kayıp her zorlukta ödülün yarısıdır", () => {
    for (const d of Object.values(TASK_DIFFICULTY)) {
      expect(d.loss * 2).toBe(d.reward);
    }
  });

  it("puanlar %5 bonuslarla küsüratsız kalır (×10 ölçek)", () => {
    for (const d of Object.values(TASK_DIFFICULTY)) {
      expect((d.reward * 5) % 100).toBe(0);
      expect((d.loss * 5) % 100).toBe(0);
    }
  });

  it("beceri maliyetleri artan sırada", () => {
    expect([...SKILL_LEVEL_COST]).toEqual([...SKILL_LEVEL_COST].sort((a, b) => a - b));
  });
});
