import { describe, expect, it } from "vitest";
import { pickRareCandidate, stableIndex, type RareTemplate, rollRarity } from "./rarity.js";
import type { OwnedSkill } from "./skills.js";
import { previewTask } from "./task.js";

const fixed = (values: number[]) => {
  let i = 0;
  return (n: number) => Math.min(n - 1, values[i++] ?? 0);
};

describe("nadir ve efsanevi 4. aday (T45, T69)", () => {
  it("Kolay: efsanevi %30 (1 saat), nadir %50 (1 saat), kalan %20 hiçbiri", () => {
    expect(rollRarity(() => 0, false, "easy")).toMatchObject({ rarity: "legendary", hours: 1 });
    expect(rollRarity(() => 2999, false, "easy")).toMatchObject({ rarity: "legendary" });
    expect(rollRarity(() => 3000, false, "easy")).toMatchObject({ rarity: "rare", hours: 1 });
    expect(rollRarity(() => 7999, false, "easy")).toMatchObject({ rarity: "rare" });
    expect(rollRarity(() => 8000, false, "easy")).toBeNull();
    expect(rollRarity(() => 9999, false, "easy")).toBeNull();
  });

  it("Orta: efsanevi %20 (2 saat), nadir %50 (2 saat)", () => {
    expect(rollRarity(() => 1999, false, "medium")).toMatchObject({
      rarity: "legendary",
      hours: 2,
    });
    expect(rollRarity(() => 2000, false, "medium")).toMatchObject({ rarity: "rare", hours: 2 });
    expect(rollRarity(() => 6999, false, "medium")).toMatchObject({ rarity: "rare" });
    expect(rollRarity(() => 7000, false, "medium")).toBeNull();
  });

  it("Zor: efsanevi %10 (4 saat) + %5 (8 saat) + %2 (12 saat); nadir %40 (4 saat) + %10 (8 saat)", () => {
    expect(rollRarity(() => 999, false, "hard")).toMatchObject({ rarity: "legendary", hours: 4 });
    expect(rollRarity(() => 1000, false, "hard")).toMatchObject({ rarity: "legendary", hours: 8 });
    expect(rollRarity(() => 1499, false, "hard")).toMatchObject({ rarity: "legendary", hours: 8 });
    expect(rollRarity(() => 1500, false, "hard")).toMatchObject({ rarity: "legendary", hours: 12 });
    expect(rollRarity(() => 1699, false, "hard")).toMatchObject({ rarity: "legendary", hours: 12 });
    expect(rollRarity(() => 1700, false, "hard")).toMatchObject({ rarity: "rare", hours: 4 });
    expect(rollRarity(() => 5699, false, "hard")).toMatchObject({ rarity: "rare", hours: 4 });
    expect(rollRarity(() => 5700, false, "hard")).toMatchObject({ rarity: "rare", hours: 8 });
    expect(rollRarity(() => 6699, false, "hard")).toMatchObject({ rarity: "rare", hours: 8 });
    expect(rollRarity(() => 6700, false, "hard")).toBeNull();
  });

  it("uzun vadede nadir %50, efsanevi kolayda %30", () => {
    let seed = 99;
    const random = (max: number) => {
      seed = (Math.imul(seed, 1103515245) + 12345) >>> 0;
      return Math.floor((seed / 2 ** 32) * max);
    };
    let rare = 0;
    let legendary = 0;
    for (let i = 0; i < 6000; i += 1) {
      const tier = rollRarity(random, false, "easy");
      if (tier?.rarity === "rare") rare += 1;
      if (tier?.rarity === "legendary") legendary += 1;
    }
    expect(rare / 6000).toBeGreaterThan(0.47);
    expect(rare / 6000).toBeLessThan(0.53);
    expect(legendary / 6000).toBeGreaterThan(0.27);
    expect(legendary / 6000).toBeLessThan(0.33);
  });

  it("deneme ayarı: 4. aday hep çıkar (dilimlerin toplamı içinde)", () => {
    // Gerçek zar `randomInt(toplam)` ile atılır: kolayda 8000, zorda 6700 değer.
    expect(rollRarity(fixed([0]), true, "easy")).toMatchObject({ rarity: "legendary" });
    expect(rollRarity(fixed([2999]), true, "easy")).toMatchObject({ rarity: "legendary" });
    expect(rollRarity(fixed([3000]), true, "easy")).toMatchObject({ rarity: "rare" });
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
    // Zar 5000 → nadir (1 saat), sonra havuzdan ikinci şablon.
    expect(pickRareCandidate(pool, request, fixed([5000, 1]), false)?.id).toBe("r-easy-2");
    expect(pickRareCandidate(pool, request, fixed([0, 0]), false)?.id).toBe("l-easy");
    expect(
      pickRareCandidate(pool, { ...request, difficulty: "medium" }, fixed([3000, 0]), false)?.id,
    ).toBe("r-medium");
  });

  it("4. aday seçilen kategorinin ana kategori olduğu şablondan çıkar", () => {
    const request = { stage: "adulthood", difficulty: "easy", category: "mental" } as const;
    expect(pickRareCandidate(pool, request, fixed([5000, 0]), false)?.id).toBe("r-mental");
    expect(
      pickRareCandidate(pool, { ...request, category: "financial" }, fixed([5000]), false),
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
      pickRareCandidate(pool, { ...request, stage: "oldAge" }, fixed([5000]), false),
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
  it("nadir +%50 (Kolay): nadir %50 → %75, efsanevi dilimi aynı", () => {
    expect(rollRarity(() => 2999, false, "easy", { rarePct: 50 })).toMatchObject({
      rarity: "legendary",
    });
    expect(rollRarity(() => 10_499, false, "easy", { rarePct: 50 })).toMatchObject({
      rarity: "rare",
    });
    expect(rollRarity(() => 10_500, false, "easy", { rarePct: 50 })).toBeNull();
  });

  it("efsanevi +%50 (Kolay): efsanevi %30 → %45, nadir dilimi kayar ama aynı genişlikte kalır", () => {
    expect(rollRarity(() => 4499, false, "easy", { legendaryPct: 50 })).toMatchObject({
      rarity: "legendary",
    });
    expect(rollRarity(() => 4500, false, "easy", { legendaryPct: 50 })).toMatchObject({
      rarity: "rare",
    });
    expect(rollRarity(() => 9499, false, "easy", { legendaryPct: 50 })).toMatchObject({
      rarity: "rare",
    });
    expect(rollRarity(() => 9500, false, "easy", { legendaryPct: 50 })).toBeNull();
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
