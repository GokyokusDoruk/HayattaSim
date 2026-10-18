import { describe, expect, it } from "vitest";
import {
  affiliation,
  nextSkillLevel,
  planStartingPoints,
  PointRuleViolation,
  skillUnlockCost,
  skillUpgradeCost,
  skillWallet,
  STARTING_SKILL_BRANCHES,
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
  it("S1 400, S2 4000, S3 8000, S4 10000; geliştirme 2000/6000/10000/12000", () => {
    expect([1, 2, 3, 4].map((l) => skillUnlockCost(l as 1))).toEqual([400, 4000, 8000, 10000]);
    const owned: OwnedSkill[] = [1, 2, 3, 4].map((level) => ({
      branch: "faith",
      level: level as 1,
      upgraded: false,
    }));
    expect([1, 2, 3, 4].map((l) => skillUpgradeCost(owned, "faith", l as 1))).toEqual([
      2000, 6000, 10000, 12000,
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

describe("başlangıç 2000 puanı (game-rules §3)", () => {
  it("Güç S1 + Sağlık S1 = 800, kalan 1200 seçilen özelliğe", () => {
    expect(planStartingPoints(["strength", "health"], "physical")).toEqual({
      skills: ["strength", "health"],
      leftover: { kind: "physical", amount: 1200 },
    });
  });

  it("hiç beceri açılmazsa 2000'in hepsi özellik puanı olur; en fazla 5 beceri açılır", () => {
    expect(planStartingPoints([], "mental").leftover).toEqual({ kind: "mental", amount: 2000 });
    const five = ["strength", "health", "charisma", "educator", "economy"] as const;
    expect(planStartingPoints(five, "financial").leftover.amount).toBe(0);
    expect(code(() => planStartingPoints([...five, "trade"], "financial"))).toBe(
      "START_OVER_BUDGET",
    );
  });

  it("yalnızca Fiziksel / Zihinsel / Finansal dalları, her biri bir kez", () => {
    expect(STARTING_SKILL_BRANCHES).toHaveLength(9);
    expect(code(() => planStartingPoints(["faith"], "physical"))).toBe("START_SKILL_NOT_ALLOWED");
    expect(code(() => planStartingPoints(["strength", "strength"], "physical"))).toBe(
      "START_DUPLICATE_SKILL",
    );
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
