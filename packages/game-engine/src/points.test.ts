import { describe, expect, it } from "vitest";
import {
  affiliation,
  nextSkillLevel,
  planStartingPoints,
  PointRuleViolation,
  skillUnlockCost,
  skillUpgradeCost,
  skillWallet,
} from "./points.js";
import type { OwnedSkill } from "./skills.js";

const code = (fn: () => unknown) => {
  try {
    fn();
  } catch (err) {
    if (err instanceof PointRuleViolation) return err.code;
    throw err;
  }
  return null;
};

describe("beceri maliyeti ve sırası (game-rules §6)", () => {
  it("S1 1000, S2 4000, S3 8000, S4 14000; geliştirme 1600/5000/12000/18000 (T80)", () => {
    expect([1, 2, 3, 4].map((l) => skillUnlockCost(l as 1))).toEqual([1000, 4000, 8000, 14000]);
    const owned: OwnedSkill[] = [1, 2, 3, 4].map((level) => ({
      branch: "faith",
      level: level as 1,
      upgraded: false,
    }));
    expect([1, 2, 3, 4].map((l) => skillUpgradeCost(owned, "faith", l as 1))).toEqual([
      1600, 5000, 12000, 18000,
    ]);
  });

  it("dalın kendi kategorisinin puanıyla ödenir", () => {
    expect(skillWallet("strength")).toBe("physical");
    expect(skillWallet("trade")).toBe("financial");
    expect(skillWallet("fanaticism")).toBe("team");
  });

  it("dallar sırayla ve birbirinden bağımsız açılır", () => {
    const owned: OwnedSkill[] = [{ branch: "strength", level: 1, upgraded: false }];
    expect(nextSkillLevel(owned, "strength")).toBe(2);
    expect(nextSkillLevel(owned, "health")).toBe(1);
  });

  it("özellik dalları S3'te, kimlik dalları S4'te biter", () => {
    const three: OwnedSkill[] = [1, 2, 3].map((level) => ({
      branch: "strength",
      level: level as 1,
      upgraded: false,
    }));
    expect(code(() => nextSkillLevel(three, "strength"))).toBe("SKILL_MAX_LEVEL");
    const faith = three.map((s) => ({ ...s, branch: "faith" as const }));
    expect(nextSkillLevel(faith, "faith")).toBe(4);
  });

  it("açılmamış beceri geliştirilemez; geliştirme bir kez yapılır", () => {
    const owned: OwnedSkill[] = [{ branch: "strength", level: 1, upgraded: true }];
    expect(code(() => skillUpgradeCost(owned, "strength", 2))).toBe("SKILL_NOT_OWNED");
    expect(code(() => skillUpgradeCost(owned, "strength", 1))).toBe("SKILL_ALREADY_UPGRADED");
  });
});

describe("başlangıç 1500 puanı (Doruk)", () => {
  it("üç özellik puanına dilediği gibi bölünür", () => {
    expect(planStartingPoints({ physical: 900, mental: 600, financial: 0 })).toEqual({
      physical: 900,
      mental: 600,
      financial: 0,
    });
    expect(planStartingPoints({ physical: 0, mental: 0, financial: 1500 }).financial).toBe(1500);
  });

  it("toplam tam 1500 olmalı; eksi ya da küsuratlı miktar olmaz", () => {
    for (const split of [
      { physical: 1000, mental: 400, financial: 0 },
      { physical: 1500, mental: 600, financial: 0 },
      { physical: 1600, mental: -100, financial: 0 },
      { physical: 1000.5, mental: 999.5, financial: 0 },
    ]) {
      expect(code(() => planStartingPoints(split))).toBe("START_INVALID_SPLIT");
    }
  });
});

describe("mensubiyet (game-rules §4)", () => {
  const at = (minute: number) => new Date(Date.UTC(2026, 9, 18, 10, minute));

  it("en çok puan yatırılan grup", () => {
    expect(
      affiliation([
        { groupId: "a", amount: 750, reachedAt: at(5) },
        { groupId: "b", amount: 250, reachedAt: at(1) },
      ]),
    ).toBe("a");
  });

  it("eşitlikte o puana ilk ulaşılan grup", () => {
    expect(
      affiliation([
        { groupId: "a", amount: 500, reachedAt: at(9) },
        { groupId: "b", amount: 500, reachedAt: at(3) },
        { groupId: "c", amount: 100, reachedAt: at(1) },
      ]),
    ).toBe("b");
  });

  it("yatırım yoksa mensubiyet yok", () => {
    expect(affiliation([])).toBeNull();
  });
});
