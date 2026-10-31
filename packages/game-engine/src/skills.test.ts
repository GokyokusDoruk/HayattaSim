import { describe, expect, it } from "vitest";
import { skillBonuses, skillLevelEffects } from "./skills.js";

describe("beceri bonusları (game-rules §6)", () => {
  it("her seviye kendi kategorisinde +%6, geliştirilmiş +%13 (T68)", () => {
    const b = skillBonuses([
      { branch: "strength", level: 1, upgraded: false },
      { branch: "health", level: 1, upgraded: true },
    ]);
    expect(b.success.physical).toBe(19);
    expect(b.success.mental).toBe(0);
  });

  it("S2 ek etkisi: kategoriye özel %31 (geliştirilmiş %50), süre %13 (geliştirilmiş %19) (T68)", () => {
    const b = skillBonuses([
      { branch: "strength", level: 1, upgraded: false },
      { branch: "strength", level: 2, upgraded: true },
      { branch: "intelligence", level: 1, upgraded: false },
      { branch: "intelligence", level: 2, upgraded: false },
    ]);
    expect(b.gain.physical).toBe(50);
    expect(b.speed.mental).toBe(13);
    expect(b.success.physical).toBe(19);
  });

  it("'tüm tasklar' etkileri ayrı tutulur; kayıp azaltmaları tek tek listelenir", () => {
    const b = skillBonuses([
      { branch: "charisma", level: 1, upgraded: false },
      { branch: "charisma", level: 2, upgraded: false },
      { branch: "charisma", level: 3, upgraded: true },
    ]);
    expect(b.lossReductions.physical).toEqual([31]);
    expect(b.lossReductionsAll).toEqual([19]);
  });

  it("kimlik dallarında S4 var, diğerlerinde yok", () => {
    const four = [1, 2, 3, 4] as const;
    const b = skillBonuses(four.map((level) => ({ branch: "idea", level, upgraded: false })));
    expect(b.gain.ideology).toBe(31);
    expect(b.speed.ideology).toBe(13);
    expect(b.lossReductionsAll).toEqual([13]);
    expect(() =>
      skillBonuses(four.map((level) => ({ branch: "strength", level, upgraded: false }))),
    ).toThrow(RangeError);
  });

  it("dal sırayla açılır, aynı seviye iki kez açılamaz", () => {
    expect(() => skillBonuses([{ branch: "trade", level: 2, upgraded: false }])).toThrow(/önce S1/);
    expect(() =>
      skillBonuses([
        { branch: "trade", level: 1, upgraded: false },
        { branch: "trade", level: 1, upgraded: true },
      ]),
    ).toThrow(/iki kez/);
  });
});

describe("seviye etkileri", () => {
  it("S1 yalnızca başarı; S2 ek etki; geliştirme değerleri yükseltir", () => {
    expect(skillLevelEffects("strength", 1, false)).toEqual([
      { kind: "success", scope: "category", pct: 6 },
    ]);
    expect(skillLevelEffects("strength", 2, true)).toEqual([
      { kind: "success", scope: "category", pct: 13 },
      { kind: "gain", scope: "category", pct: 50 },
    ]);
    expect(skillLevelEffects("idea", 4, false)).toEqual([
      { kind: "success", scope: "category", pct: 6 },
      { kind: "lossReduction", scope: "all", pct: 13 },
    ]);
  });
});
