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
      wallets: { ...wallets, physical: 1700 },
    });
    const strength = rows.find((r) => r.branch === "strength");
    expect(strength?.next).toEqual({ level: 2, cost: 4000, affordable: false });
    expect(rows.find((r) => r.branch === "health")?.next).toEqual({
      level: 1,
      cost: 1000,
      affordable: true,
    });
    expect(strength?.levels[0]).toMatchObject({ owned: true, upgradeCost: 1600, canUpgrade: true });
    expect(strength?.levels[1]).toMatchObject({ owned: false, canUpgrade: false });
  });

  it("geliştirme düğümü yalnızca farkı gösterir: S1 başarı +%5, S2 başarı +%5 ve kazanç +%15", () => {
    const strength = skillRows({ skills: [], wallets }).find((r) => r.branch === "strength");
    expect(strength?.levels[0]?.upgradeExtras).toEqual([
      { kind: "success", scope: "category", pct: 5 },
    ]);
    expect(strength?.levels[1]?.upgradeExtras).toEqual([
      { kind: "success", scope: "category", pct: 5 },
      { kind: "gain", scope: "category", pct: 15 },
    ]);
    expect(strength?.levels[2]?.upgradeExtras).toEqual([
      { kind: "success", scope: "category", pct: 5 },
      { kind: "gain", scope: "all", pct: 5 },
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
      { kind: "success", scope: "category", pct: 10 },
      { kind: "gain", scope: "category", pct: 40 },
    ]);
  });
});
