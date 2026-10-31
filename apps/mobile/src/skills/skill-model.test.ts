import { describe, expect, it } from "vitest";

import { skillRows } from "./skill-model";

const wallets = { physical: 0, mental: 0, financial: 0, religion: 0, team: 0, ideology: 0 };

describe("beceri ekranı modeli", () => {
  it("12 dal; özellik dalları 3, kimlik dalları 4 seviye", () => {
    const rows = skillRows({ skills: [], wallets });
    expect(rows).toHaveLength(12);
    expect(rows.find((r) => r.branch === "strength")?.levels).toHaveLength(3);
    expect(rows.find((r) => r.branch === "faith")?.levels).toHaveLength(4);
  });

  it("sıradaki seviye, maliyeti ve puanın yetip yetmediği", () => {
    const rows = skillRows({
      skills: [{ branch: "strength", level: 1, upgraded: false }],
      wallets: { ...wallets, physical: 300 },
    });
    const strength = rows.find((r) => r.branch === "strength");
    expect(strength?.next).toEqual({ level: 2, cost: 500, affordable: false });
    expect(rows.find((r) => r.branch === "health")?.next).toEqual({
      level: 1,
      cost: 150,
      affordable: true,
    });
    expect(strength?.levels[0]).toMatchObject({ owned: true, upgradeCost: 300, canUpgrade: true });
    expect(strength?.levels[1]).toMatchObject({ owned: false, canUpgrade: false });
  });

  it("geliştirme düğümü yalnızca farkı gösterir: S1 başarı +%7, S2 başarı +%7 ve kazanç +%19 (T68)", () => {
    const strength = skillRows({ skills: [], wallets }).find((r) => r.branch === "strength");
    expect(strength?.levels[0]?.upgradeExtras).toEqual([
      { kind: "success", scope: "category", pct: 7 },
    ]);
    expect(strength?.levels[1]?.upgradeExtras).toEqual([
      { kind: "success", scope: "category", pct: 7 },
      { kind: "gain", scope: "category", pct: 19 },
    ]);
    expect(strength?.levels[2]?.upgradeExtras).toEqual([
      { kind: "success", scope: "category", pct: 7 },
      { kind: "gain", scope: "all", pct: 6 },
    ]);
  });

  it("dal tamamsa sıradaki seviye yok; geliştirilmiş beceri yükseltilmiş etkiyi gösterir", () => {
    const skills = [1, 2, 3].map((level) => ({
      branch: "strength" as const,
      level: level as 1,
      upgraded: level === 2,
    }));
    const strength = skillRows({ skills, wallets }).find((r) => r.branch === "strength");
    expect(strength?.next).toBeNull();
    expect(strength?.levels[1]?.effects).toEqual([
      { kind: "success", scope: "category", pct: 13 },
      { kind: "gain", scope: "category", pct: 50 },
    ]);
  });
});
