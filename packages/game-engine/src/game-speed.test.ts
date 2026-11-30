// Oyun 24 kat hızlı (GAME_SPEED = 24; 2026-11-30 küçük görev 5 dk; Doruk 2026-11-02 4 kat, 2026-11-03 8, yine 4, sonra 16 kat) ama yalnız task SÜRELERİ: ödül, kayıp ve yetenek
// ödül/kayıp eski değerlerinde (VALUE_DIVISOR = 1), yetenek maliyetleri de T70 değerlerinde (T80'in 4 katı T83'te geri alındı). Diğer test dosyaları kuralları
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

describe("GAME_SPEED = 24, yalnız süre", () => {
  it("ölçekler", () => {
    expect(GAME_SPEED).toBe(24);
    expect(VALUE_DIVISOR).toBe(1);
  });

  it("süreler 24'e bölünür: kolay 2 sa → 5 dk, orta 4 sa → 10 dk, zor 8 sa → 20 dk", () => {
    const dk = (difficulty: "easy" | "medium" | "hard") =>
      previewTask({ ...base, difficulty, categories: ["mental"], rewards: { mental: 60 } })
        .durationMs / 60_000;
    expect([dk("easy"), dk("medium"), dk("hard")]).toEqual([5, 10, 20]);
  });

  it("nadir/efsanevi saatler de bölünür: 1 sa → 3 dk (2,5 yukarı yuvarlanır), 12 sa → 30 dk", () => {
    const dk = (hours: number) =>
      previewTask({
        ...base,
        difficulty: "hard",
        categories: ["mental"],
        rewards: { mental: 60 },
        hours,
      }).durationMs / 60_000;
    expect([dk(1), dk(12)]).toEqual([3, 30]);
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
    expect(g.durationMs / 60_000).toBe(20);
  });

  it("yetenek maliyetleri T70 değerlerinde (T83)", () => {
    expect([...SKILL_LEVEL_COST]).toEqual([250, 1000, 2000, 3500]);
    expect([...SKILL_UPGRADE_COST]).toEqual([400, 1250, 3000, 4500]);
  });
});
