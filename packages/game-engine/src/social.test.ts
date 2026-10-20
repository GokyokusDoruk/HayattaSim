import { describe, expect, it } from "vitest";
import { groupHarmonyPct, harmonyPct } from "./social.js";

const ada = { religion: "r1", team: "t1", ideology: "i1" };

describe("uyum yüzdesi (game-rules §10)", () => {
  it("ortak mensubiyet sayısı: 0 → %0, 1 → %33, 2 → %67, 3 → %100", () => {
    expect(harmonyPct(ada, { religion: "r2", team: "t2", ideology: "i2" })).toBe(0);
    expect(harmonyPct(ada, { religion: "r1", team: "t2" })).toBe(33);
    expect(harmonyPct(ada, { religion: "r1", team: "t1", ideology: "i3" })).toBe(67);
    expect(harmonyPct(ada, { ...ada })).toBe(100);
  });

  it("mensubiyeti olmayan alan ortak sayılmaz", () => {
    expect(harmonyPct({}, {})).toBe(0);
    expect(harmonyPct({ religion: null }, { religion: null, team: "t1" })).toBe(0);
  });

  it("grupta tüm ikililerin ortalaması", () => {
    // Ada–Can %100, Ada–Ece %33, Can–Ece %33 → (100 + 33 + 33) / 3 = 55,3 → %55
    const can = { ...ada };
    const ece = { religion: "r1" };
    expect(groupHarmonyPct([ada, can, ece])).toBe(55);
    expect(groupHarmonyPct([ada, can])).toBe(100);
    expect(groupHarmonyPct([ada])).toBe(0);
  });
});
