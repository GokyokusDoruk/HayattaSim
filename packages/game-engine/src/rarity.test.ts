import { describe, expect, it } from "vitest";
import { pickRareCandidate, type RareTemplate, rollRarity } from "./rarity.js";
import type { OwnedSkill } from "./skills.js";
import { previewTask } from "./task.js";

const fixed = (values: number[]) => {
  let i = 0;
  return (n: number) => Math.min(n - 1, values[i++] ?? 0);
};

describe("nadir ve efsanevi 4. aday (T45)", () => {
  it("gerçek oranlar: efsanevi %2, nadir %10, kalan %88 hiçbiri", () => {
    expect(rollRarity(() => 0, false)).toBe("legendary");
    expect(rollRarity(() => 199, false)).toBe("legendary");
    expect(rollRarity(() => 200, false)).toBe("rare");
    expect(rollRarity(() => 1199, false)).toBe("rare");
    expect(rollRarity(() => 1200, false)).toBeNull();
    expect(rollRarity(() => 9999, false)).toBeNull();
  });

  it("deneme ayarı: hep çıkar, %70 nadir %30 efsanevi", () => {
    expect(rollRarity(() => 0, true)).toBe("legendary");
    expect(rollRarity(() => 2999, true)).toBe("legendary");
    expect(rollRarity(() => 3000, true)).toBe("rare");
    expect(rollRarity(() => 9999, true)).toBe("rare");
  });

  const pool: RareTemplate[] = [
    { id: "r-easy", rarity: "rare", difficulty: "easy", stages: ["adulthood"] },
    { id: "r-easy-2", rarity: "rare", difficulty: "easy", stages: ["adulthood"] },
    { id: "r-hard", rarity: "rare", difficulty: "hard", stages: ["adulthood"] },
    { id: "r-kid", rarity: "rare", difficulty: "easy", stages: ["childhood"] },
    { id: "l-easy", rarity: "legendary", difficulty: "easy", stages: ["adulthood"] },
  ];

  it("türe, zorluğa ve döneme uyan şablondan seçer", () => {
    const request = { stage: "adulthood", difficulty: "easy" } as const;
    // Zar 5000 (demo: nadir), sonra havuzdan ikinci şablon.
    expect(pickRareCandidate(pool, request, fixed([5000, 1]), true)?.id).toBe("r-easy-2");
    expect(pickRareCandidate(pool, request, fixed([0, 0]), true)?.id).toBe("l-easy");
    expect(
      pickRareCandidate(pool, { ...request, difficulty: "hard" }, fixed([5000, 0]), true)?.id,
    ).toBe("r-hard");
  });

  it("zar tutmazsa ya da tür/zorluk/dönemde şablon yoksa null", () => {
    const request = { stage: "adulthood", difficulty: "easy" } as const;
    expect(pickRareCandidate(pool, request, fixed([5000]), false)).toBeNull();
    // Efsanevi zarı ama efsanevi şablon yalnız Kolay'da.
    expect(
      pickRareCandidate(pool, { stage: "adulthood", difficulty: "hard" }, fixed([0]), true),
    ).toBeNull();
    expect(
      pickRareCandidate(pool, { stage: "oldAge", difficulty: "easy" }, fixed([5000]), true),
    ).toBeNull();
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
  it("nadir +%50: nadir %10 → %15 (aralık 200–1700), efsanevi aynı", () => {
    expect(rollRarity(() => 1699, false, { rarePct: 50 })).toBe("rare");
    expect(rollRarity(() => 1700, false, { rarePct: 50 })).toBeNull();
    expect(rollRarity(() => 199, false, { rarePct: 50 })).toBe("legendary");
  });

  it("efsanevi +%50: efsanevi %2 → %3, nadir aralığı kayar ama aynı genişlikte kalır", () => {
    expect(rollRarity(() => 299, false, { legendaryPct: 50 })).toBe("legendary");
    expect(rollRarity(() => 300, false, { legendaryPct: 50 })).toBe("rare");
    expect(rollRarity(() => 1299, false, { legendaryPct: 50 })).toBe("rare");
    expect(rollRarity(() => 1300, false, { legendaryPct: 50 })).toBeNull();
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

  it("yetenekler nadir ve efsanevi taskın süresini, şansını, kazancını ve kaybını değiştirmez", () => {
    const plain = previewTask({ ...input, skills: [], rarity: "rare" });
    expect(previewTask({ ...input, skills: strong, rarity: "rare" })).toEqual(plain);
    expect(previewTask({ ...input, skills: strong, rarity: "legendary" })).toEqual(plain);
    // sıradan task aynı yeteneklerden etkilenir (kontrol)
    expect(previewTask({ ...input, skills: strong }).successPct).toBeGreaterThan(plain.successPct);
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
