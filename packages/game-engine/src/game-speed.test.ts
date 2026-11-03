// Oyun 8 kat hızlı (GAME_SPEED = 8; Doruk 2026-11-02 4 kat, 2026-11-03 8 kat) ama yalnız task SÜRELERİ: ödül, kayıp ve yetenek
// maliyetleri eski değerlerinde (VALUE_DIVISOR = 1, Doruk 2026-11-03). Diğer test dosyaları kuralları
// 1 kat hızda sınar; burada gerçek ölçekler var.
import {
  GAME_SPEED,
  SKILL_LEVEL_COST,
  SKILL_UPGRADE_COST,
  VALUE_DIVISOR,
} from "@hayattasim/shared";
import { describe, expect, it } from "vitest";
import { previewGroupTask } from "./group.js";
import { previewTask } from "./task.js";

const base = { stage: "adulthood", profession: null, skills: [] } as const;

describe("GAME_SPEED = 8, yalnız süre", () => {
  it("ölçekler", () => {
    expect(GAME_SPEED).toBe(8);
    expect(VALUE_DIVISOR).toBe(1);
  });

  it("süreler 8'e bölünür: kolay 2 sa → 15 dk, orta 4 sa → 30 dk, zor 8 sa → 1 sa", () => {
    const dk = (difficulty: "easy" | "medium" | "hard") =>
      previewTask({ ...base, difficulty, categories: ["mental"], rewards: { mental: 60 } })
        .durationMs / 60_000;
    expect([dk("easy"), dk("medium"), dk("hard")]).toEqual([15, 30, 60]);
  });

  it("nadir/efsanevi saatler de bölünür: 1 sa → 8 dk (yukarı yuvarlanır), 12 sa → 1,5 sa", () => {
    const dk = (hours: number) =>
      previewTask({
        ...base,
        difficulty: "hard",
        categories: ["mental"],
        rewards: { mental: 60 },
        hours,
      }).durationMs / 60_000;
    expect([dk(1), dk(12)]).toEqual([8, 90]);
  });

  it("ödül ve kayıp bölünmez: kolay saf task 60 kazandırır, başarısızlıkta 30 kaybettirir", () => {
    const p = previewTask({
      ...base,
      difficulty: "easy",
      categories: ["mental"],
      rewards: { mental: 60 },
    });
    expect(p.rewards.mental).toBe(60);
    expect(p.losses.mental).toBe(30);
  });

  it("grup taskı süresi de bölünür", () => {
    const g = previewGroupTask({ difficulty: "hard", categories: ["mental"], memberSkills: [[]] });
    expect(g.durationMs / 60_000).toBe(60);
  });

  it("yetenek maliyetleri eski değerlerinde", () => {
    expect([...SKILL_LEVEL_COST]).toEqual([250, 1000, 2000, 3500]);
    expect([...SKILL_UPGRADE_COST]).toEqual([400, 1250, 3000, 4500]);
  });
});
