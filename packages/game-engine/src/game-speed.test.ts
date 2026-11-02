// 4 kat hız (GAME_SPEED = 4, Doruk 2026-11-02): süreler, task ödülleri/kayıpları ve yetenek maliyetleri
// tek ölçekten bölünür. Diğer test dosyaları kuralları 1 kat hızda sınar; burada gerçek ölçek var.
import { GAME_SPEED, SKILL_LEVEL_COST, SKILL_UPGRADE_COST, scaleCost } from "@hayattasim/shared";
import { describe, expect, it } from "vitest";
import { previewGroupTask } from "./group.js";
import { previewTask } from "./task.js";

const base = { stage: "adulthood", profession: null, skills: [] } as const;

describe("GAME_SPEED = 4", () => {
  it("ölçek 4", () => expect(GAME_SPEED).toBe(4));

  it("süreler 4'e bölünür: kolay 2 sa → 30 dk, orta 4 sa → 1 sa, zor 8 sa → 2 sa", () => {
    const dk = (difficulty: "easy" | "medium" | "hard") =>
      previewTask({ ...base, difficulty, categories: ["mental"], rewards: { mental: 60 } })
        .durationMs / 60_000;
    expect([dk("easy"), dk("medium"), dk("hard")]).toEqual([30, 60, 120]);
  });

  it("nadir/efsanevi saatler de bölünür: 1 sa → 15 dk, 12 sa → 3 sa", () => {
    const dk = (hours: number) =>
      previewTask({
        ...base,
        difficulty: "hard",
        categories: ["mental"],
        rewards: { mental: 60 },
        hours,
      }).durationMs / 60_000;
    expect([dk(1), dk(12)]).toEqual([15, 180]);
  });

  it("ödül ve kayıp 4'e bölünür; kayıp yukarı yuvarlanır, asla 0 olmaz", () => {
    const p = previewTask({
      ...base,
      difficulty: "easy",
      categories: ["mental"],
      rewards: { mental: 60 },
    });
    expect(p.rewards.mental).toBe(15);
    expect(p.losses.mental).toBe(8); // 30 / 4 = 7,5 → 8
    const tiny = previewTask({
      ...base,
      difficulty: "easy",
      categories: ["mental", "physical"],
      rewards: { mental: 50, physical: 10 },
    });
    expect(tiny.rewards.physical).toBe(3); // 2,5 → 3 (tam yarı yukarı)
    expect(tiny.losses.physical).toBe(2); // 5 / 4 = 1,25 → 2
  });

  it("bonuslar bölmeden önce uygulanır: +%50 kazanç 60 → 90 / 4 = 22,5 → 23", () => {
    const p = previewTask({
      ...base,
      profession: "WHITE_COLLAR",
      stage: "youth",
      difficulty: "easy",
      categories: ["mental"],
      rewards: { mental: 60 },
    });
    expect(p.rewards.mental).toBe(23);
  });

  it("mutluluk kazancı en az 1", () => {
    const p = previewTask({
      ...base,
      difficulty: "easy",
      categories: ["mental"],
      rewards: { mental: 50, happiness: 1 },
    });
    expect(p.rewards.happiness).toBe(1);
  });

  it("grup taskı süresi de bölünür", () => {
    const g = previewGroupTask({ difficulty: "hard", categories: ["mental"], memberSkills: [[]] });
    expect(g.durationMs / 60_000).toBe(120);
  });

  it("yetenek maliyetleri 4'e bölünür, yukarı yuvarlanır", () => {
    expect([...SKILL_LEVEL_COST]).toEqual([63, 250, 500, 875]);
    expect([...SKILL_UPGRADE_COST]).toEqual([100, 313, 750, 1125]);
    expect(scaleCost(250)).toBe(63);
  });
});
