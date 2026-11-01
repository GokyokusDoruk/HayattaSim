import { describe, expect, it } from "vitest";
import { pickRareCandidate, stableIndex, type RareTemplate, rollRarity } from "./rarity.js";
import type { OwnedSkill } from "./skills.js";
import { previewTask } from "./task.js";

const fixed = (values: number[]) => {
  let i = 0;
  return (n: number) => Math.min(n - 1, values[i++] ?? 0);
};

describe("nadir ve efsanevi 4. aday (T45, T69)", () => {
  it("Kolay: efsanevi %10 (1 saat), nadir %30 (1 saat), kalan %60 hiçbiri", () => {
    expect(rollRarity(() => 0, false, "easy")).toMatchObject({ rarity: "legendary", hours: 1 });
    expect(rollRarity(() => 999, false, "easy")).toMatchObject({ rarity: "legendary" });
    expect(rollRarity(() => 1000, false, "easy")).toMatchObject({ rarity: "rare", hours: 1 });
    expect(rollRarity(() => 3999, false, "easy")).toMatchObject({ rarity: "rare" });
    expect(rollRarity(() => 4000, false, "easy")).toBeNull();
    expect(rollRarity(() => 9999, false, "easy")).toBeNull();
  });

  it("Orta: efsanevi %10 (2 saat), nadir %20 (2 saat)", () => {
    expect(rollRarity(() => 999, false, "medium")).toMatchObject({ rarity: "legendary", hours: 2 });
    expect(rollRarity(() => 1000, false, "medium")).toMatchObject({ rarity: "rare", hours: 2 });
    expect(rollRarity(() => 2999, false, "medium")).toMatchObject({ rarity: "rare" });
    expect(rollRarity(() => 3000, false, "medium")).toBeNull();
  });

  it("Zor: efsanevi %10 (4 saat) + %5 (8 saat) + %5 (12 saat); nadir %10 (4 saat) + %5 (8 saat)", () => {
    expect(rollRarity(() => 999, false, "hard")).toMatchObject({ rarity: "legendary", hours: 4 });
    expect(rollRarity(() => 1000, false, "hard")).toMatchObject({ rarity: "legendary", hours: 8 });
    expect(rollRarity(() => 1499, false, "hard")).toMatchObject({ rarity: "legendary", hours: 8 });
    expect(rollRarity(() => 1500, false, "hard")).toMatchObject({ rarity: "legendary", hours: 12 });
    expect(rollRarity(() => 1999, false, "hard")).toMatchObject({ rarity: "legendary", hours: 12 });
    expect(rollRarity(() => 2000, false, "hard")).toMatchObject({ rarity: "rare", hours: 4 });
    expect(rollRarity(() => 2999, false, "hard")).toMatchObject({ rarity: "rare", hours: 4 });
    expect(rollRarity(() => 3000, false, "hard")).toMatchObject({ rarity: "rare", hours: 8 });
    expect(rollRarity(() => 3499, false, "hard")).toMatchObject({ rarity: "rare", hours: 8 });
    expect(rollRarity(() => 3500, false, "hard")).toBeNull();
  });

  it("aynı anda ya nadir ya da efsanevi çıkar: dilimler çakışmaz, toplam %100'ü geçmez", () => {
    for (const difficulty of ["easy", "medium", "hard"] as const) {
      const seen = new Set<string>();
      let total = 0;
      for (let roll = 0; roll < 10_000; roll += 1) {
        const tier = rollRarity(() => roll, false, difficulty);
        if (tier) {
          total += 1;
          seen.add(`${tier.rarity}-${tier.hours}`);
        }
      }
      expect(total).toBeLessThanOrEqual(10_000);
      expect(seen.size).toBeGreaterThan(0);
    }
    // Zor: en zor nadir (8 saat) %5 ve en zor efsanevi (12 saat) %5.
    const count = (rarity: string, hours: number) =>
      Array.from({ length: 10_000 }, (_, roll) => rollRarity(() => roll, false, "hard")).filter(
        (t) => t?.rarity === rarity && t.hours === hours,
      ).length;
    expect(count("rare", 8)).toBe(500);
    expect(count("legendary", 12)).toBe(500);
    expect(count("legendary", 8)).toBe(500);
    expect(count("rare", 4)).toBe(1000);
    expect(count("legendary", 4)).toBe(1000);
  });

  it("uzun vadede Kolay'da nadir %30, efsanevi %10", () => {
    let seed = 99;
    const random = (max: number) => {
      seed = (Math.imul(seed, 1103515245) + 12345) >>> 0;
      return Math.floor((seed / 2 ** 32) * max);
    };
    let rare = 0;
    let legendary = 0;
    for (let i = 0; i < 8000; i += 1) {
      const tier = rollRarity(random, false, "easy");
      if (tier?.rarity === "rare") rare += 1;
      if (tier?.rarity === "legendary") legendary += 1;
    }
    expect(rare / 8000).toBeGreaterThan(0.27);
    expect(rare / 8000).toBeLessThan(0.33);
    expect(legendary / 8000).toBeGreaterThan(0.08);
    expect(legendary / 8000).toBeLessThan(0.12);
  });

  it("deneme ayarı: 4. aday hep çıkar (dilimlerin toplamı içinde)", () => {
    // Gerçek zar `randomInt(toplam)` ile atılır: kolayda 4000, zorda 3500 değer.
    expect(rollRarity(fixed([0]), true, "easy")).toMatchObject({ rarity: "legendary" });
    expect(rollRarity(fixed([999]), true, "easy")).toMatchObject({ rarity: "legendary" });
    expect(rollRarity(fixed([1000]), true, "easy")).toMatchObject({ rarity: "rare" });
    expect(rollRarity(fixed([9999]), true, "easy")).toMatchObject({ rarity: "rare" });
    expect(rollRarity(fixed([9999]), true, "hard")).toMatchObject({ rarity: "rare", hours: 8 });
  });

  const t = (
    id: string,
    rarity: "rare" | "legendary",
    hours: 1 | 2 | 4 | 8 | 12,
    category: "physical" | "mental" | "financial",
    stage: "adulthood" | "childhood" = "adulthood",
  ): RareTemplate => ({
    id,
    rarity,
    hours,
    difficulty: hours === 1 ? "easy" : hours === 2 ? "medium" : "hard",
    stages: [stage],
    categories: [category],
  });
  const pool: RareTemplate[] = [
    t("r-easy", "rare", 1, "physical"),
    t("r-easy-2", "rare", 1, "physical"),
    t("r-medium", "rare", 2, "physical"),
    t("r-hard", "rare", 4, "physical"),
    t("r-mental", "rare", 1, "mental"),
    t("r-kid", "rare", 1, "physical", "childhood"),
    t("l-easy", "legendary", 1, "physical"),
    t("r-fin-8", "rare", 8, "financial"),
  ];

  it("türe, süreye ve döneme uyan şablondan seçer", () => {
    const request = { stage: "adulthood", difficulty: "easy", category: "physical" } as const;
    // Zar 2000 → nadir (1 saat), sonra havuzdan ikinci şablon.
    expect(pickRareCandidate(pool, request, fixed([2000, 1]), false)?.id).toBe("r-easy-2");
    expect(pickRareCandidate(pool, request, fixed([0, 0]), false)?.id).toBe("l-easy");
    expect(
      pickRareCandidate(pool, { ...request, difficulty: "medium" }, fixed([1500, 0]), false)?.id,
    ).toBe("r-medium");
  });

  it("4. aday seçilen kategorinin ana kategori olduğu şablondan çıkar", () => {
    const request = { stage: "adulthood", difficulty: "easy", category: "mental" } as const;
    expect(pickRareCandidate(pool, request, fixed([2000, 0]), false)?.id).toBe("r-mental");
    expect(
      pickRareCandidate(pool, { ...request, category: "financial" }, fixed([2000]), false),
    ).toBeNull();
  });

  it("tam süre yoksa aynı türün en yakın süresine düşer", () => {
    const request = { stage: "adulthood", difficulty: "hard", category: "financial" } as const;
    // Zar 2000 → nadir 4 saat; finansalda yalnız 8 saatlik var.
    expect(pickRareCandidate(pool, request, fixed([2000, 0]), false)?.id).toBe("r-fin-8");
  });

  it("zar tutmazsa ya da tür/dönemde şablon yoksa null", () => {
    const request = { stage: "adulthood", difficulty: "easy", category: "physical" } as const;
    expect(pickRareCandidate(pool, request, fixed([9000]), false)).toBeNull();
    expect(
      pickRareCandidate(pool, { ...request, category: "financial" }, fixed([0]), false),
    ).toBeNull(); // finansalda efsanevi şablon yok
    expect(
      pickRareCandidate(pool, { ...request, stage: "oldAge" }, fixed([2000]), false),
    ).toBeNull();
    expect(stableIndex("a", 7)).toBe(stableIndex("a", 7));
    expect(stableIndex("a", 1)).toBe(0);
  });
});

describe("nadir task kartı (previewTask geçersiz kılmaları)", () => {
  const base = { stage: "adulthood", profession: null, skills: [] } as const;

  it("4 saatlik nadir: süre 4 sa, şans verilen, kayıp açık değerden", () => {
    const card = previewTask({
      ...base,
      difficulty: "easy",
      categories: ["physical", "mental"],
      rewards: { physical: 100, mental: 20, happiness: 10 },
      hours: 4,
      baseSuccessPct: 45,
      baseLosses: { physical: 25, mental: 5, happiness: 2 },
    });
    expect(card.durationMs).toBe(4 * 3_600_000);
    expect(card.successPct).toBe(45);
    expect(card.rewards.happiness).toBeGreaterThanOrEqual(10);
    expect(card.losses).toMatchObject({ happiness: 2 });
  });

  it("2 saatlik ve dört kategorili nadir task hesaplanır", () => {
    const card = previewTask({
      ...base,
      difficulty: "easy",
      categories: ["physical", "mental", "financial", "religion"],
      rewards: { physical: 75, mental: 15, financial: 15, religion: 15, happiness: 8 },
      hours: 2,
      baseSuccessPct: 60,
      baseLosses: { physical: 13, mental: 3, financial: 3, religion: 3, happiness: 1 },
    });
    expect(card.successPct).toBe(60);
    expect(Object.keys(card.rewards)).toHaveLength(5);
    expect(card.durationMs).toBe(2 * 3_600_000);
  });
});

describe("günün özel eventleri ve yetenekler (T46)", () => {
  it("nadir +%50 (Kolay): nadir %30 → %45, efsanevi dilimi aynı", () => {
    expect(rollRarity(() => 999, false, "easy", { rarePct: 50 })).toMatchObject({
      rarity: "legendary",
    });
    expect(rollRarity(() => 5499, false, "easy", { rarePct: 50 })).toMatchObject({
      rarity: "rare",
    });
    expect(rollRarity(() => 5500, false, "easy", { rarePct: 50 })).toBeNull();
  });

  it("efsanevi +%50 (Kolay): efsanevi %10 → %15, nadir dilimi kayar ama aynı genişlikte kalır", () => {
    expect(rollRarity(() => 1499, false, "easy", { legendaryPct: 50 })).toMatchObject({
      rarity: "legendary",
    });
    expect(rollRarity(() => 1500, false, "easy", { legendaryPct: 50 })).toMatchObject({
      rarity: "rare",
    });
    expect(rollRarity(() => 4499, false, "easy", { legendaryPct: 50 })).toMatchObject({
      rarity: "rare",
    });
    expect(rollRarity(() => 4500, false, "easy", { legendaryPct: 50 })).toBeNull();
  });

  const strong: OwnedSkill[] = [
    { branch: "strength", level: 1, upgraded: true },
    { branch: "strength", level: 2, upgraded: true },
    { branch: "strength", level: 3, upgraded: true },
  ] as OwnedSkill[];
  const input = {
    stage: "adulthood",
    profession: null,
    difficulty: "easy",
    categories: ["physical"],
    rewards: { physical: 100 },
    hours: 4,
    baseSuccessPct: 60,
    baseLosses: { physical: 25 },
  } as const;

  it("yetenekler nadir ve efsanevi taskı da sıradan task gibi etkiler (T51)", () => {
    const plain = previewTask({ ...input, skills: [], rarity: "rare" });
    const rare = previewTask({ ...input, skills: strong, rarity: "rare" });
    expect(rare.successPct).toBeGreaterThan(plain.successPct);
    expect(rare.rewards.physical).toBeGreaterThan(plain.rewards.physical ?? 0);
    expect(previewTask({ ...input, skills: strong, rarity: "legendary" })).toEqual(rare);
    expect(rare.successPct).toBe(previewTask({ ...input, skills: strong }).successPct);
  });

  it("nadir/efsanevi event şansı yalnız o türe uygulanır", () => {
    const effects = [{ scope: "rare", stat: "chance", pct: 10 }] as const;
    expect(
      previewTask({ ...input, skills: [], rarity: "rare", dailyEffects: effects }).successPct,
    ).toBe(70);
    expect(
      previewTask({ ...input, skills: [], rarity: "legendary", dailyEffects: effects }).successPct,
    ).toBe(60);
    expect(previewTask({ ...input, skills: [], dailyEffects: effects }).successPct).toBe(60);
  });
});
