import { describe, expect, it, vi } from "vitest";

// Bu dosya kuralları (bonuslar, birleşim, yuvarlama) 1 kat hızda sınar; GAME_SPEED hızı game-speed.test.ts içindedir.
vi.mock("@hayattasim/shared", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@hayattasim/shared")>()),
  GAME_SPEED: 1,
}));
import { pickRareCandidate, stableIndex, type RareTemplate, rollRarity } from "./rarity.js";
import type { OwnedSkill } from "./skills.js";
import { previewTask } from "./task.js";

const fixed = (values: number[]) => {
  let i = 0;
  return (n: number) => Math.min(n - 1, values[i++] ?? 0);
};

describe("nadir ve efsanevi 4. aday (T45, T69)", () => {
  it("Kolay: efsanevi %5 (1 saat), nadir %20 (1 saat), kalan %75 hiçbiri", () => {
    expect(rollRarity(() => 0, false, "easy")).toMatchObject({ rarity: "legendary", hours: 1 });
    expect(rollRarity(() => 499, false, "easy")).toMatchObject({ rarity: "legendary" });
    expect(rollRarity(() => 500, false, "easy")).toMatchObject({ rarity: "rare", hours: 1 });
    expect(rollRarity(() => 2499, false, "easy")).toMatchObject({ rarity: "rare" });
    expect(rollRarity(() => 2500, false, "easy")).toBeNull();
    expect(rollRarity(() => 9999, false, "easy")).toBeNull();
  });

  it("Orta: efsanevi %5 (2 sa) + %4 (4 sa); nadir %15 (2 sa) + %10 (4 sa)", () => {
    expect(rollRarity(() => 0, false, "medium")).toMatchObject({ rarity: "legendary", hours: 2 });
    expect(rollRarity(() => 499, false, "medium")).toMatchObject({ rarity: "legendary", hours: 2 });
    expect(rollRarity(() => 500, false, "medium")).toMatchObject({ rarity: "legendary", hours: 4 });
    expect(rollRarity(() => 899, false, "medium")).toMatchObject({ rarity: "legendary", hours: 4 });
    expect(rollRarity(() => 900, false, "medium")).toMatchObject({ rarity: "rare", hours: 2 });
    expect(rollRarity(() => 2399, false, "medium")).toMatchObject({ rarity: "rare", hours: 2 });
    expect(rollRarity(() => 2400, false, "medium")).toMatchObject({ rarity: "rare", hours: 4 });
    expect(rollRarity(() => 3399, false, "medium")).toMatchObject({ rarity: "rare", hours: 4 });
    expect(rollRarity(() => 3400, false, "medium")).toBeNull();
  });

  it("Zor: efsanevi %3 (8 sa) + %2 (12 sa); nadir %3 (8 sa)", () => {
    expect(rollRarity(() => 0, false, "hard")).toMatchObject({ rarity: "legendary", hours: 8 });
    expect(rollRarity(() => 299, false, "hard")).toMatchObject({ rarity: "legendary", hours: 8 });
    expect(rollRarity(() => 300, false, "hard")).toMatchObject({ rarity: "legendary", hours: 12 });
    expect(rollRarity(() => 499, false, "hard")).toMatchObject({ rarity: "legendary", hours: 12 });
    expect(rollRarity(() => 500, false, "hard")).toMatchObject({ rarity: "rare", hours: 8 });
    expect(rollRarity(() => 799, false, "hard")).toMatchObject({ rarity: "rare", hours: 8 });
    expect(rollRarity(() => 800, false, "hard")).toBeNull();
  });

  it("aynı anda ya nadir ya da efsanevi çıkar: dilimler çakışmaz, toplamlar beklenen yüzde", () => {
    const count = (difficulty: "easy" | "medium" | "hard", rarity: string, hours: number) =>
      Array.from({ length: 10_000 }, (_, roll) => rollRarity(() => roll, false, difficulty)).filter(
        (t) => t?.rarity === rarity && t.hours === hours,
      ).length;
    expect(count("medium", "legendary", 2)).toBe(500);
    expect(count("medium", "legendary", 4)).toBe(400);
    expect(count("medium", "rare", 2)).toBe(1500);
    expect(count("medium", "rare", 4)).toBe(1000);
    expect(count("hard", "legendary", 8)).toBe(300);
    expect(count("hard", "legendary", 12)).toBe(200);
    expect(count("hard", "rare", 8)).toBe(300);
    expect(count("easy", "legendary", 1) + count("easy", "rare", 1)).toBe(2500);
  });

  it("uzun vadede Kolay'da nadir %20, efsanevi %5", () => {
    let seed = 99;
    const random = (max: number) => {
      seed = (Math.imul(seed, 1103515245) + 12345) >>> 0;
      return Math.floor((seed / 2 ** 32) * max);
    };
    let rare = 0;
    let legendary = 0;
    for (let i = 0; i < 10_000; i += 1) {
      const tier = rollRarity(random, false, "easy");
      if (tier?.rarity === "rare") rare += 1;
      if (tier?.rarity === "legendary") legendary += 1;
    }
    expect(rare / 10_000).toBeGreaterThan(0.18);
    expect(rare / 10_000).toBeLessThan(0.22);
    expect(legendary / 10_000).toBeGreaterThan(0.04);
    expect(legendary / 10_000).toBeLessThan(0.06);
  });

  it("deneme ayarı: 4. aday hep çıkar (dilimlerin toplamı içinde)", () => {
    // Gerçek zar `randomInt(toplam)` ile atılır: kolayda 2500, zorda 800 değer.
    expect(rollRarity(fixed([0]), true, "easy")).toMatchObject({ rarity: "legendary" });
    expect(rollRarity(fixed([499]), true, "easy")).toMatchObject({ rarity: "legendary" });
    expect(rollRarity(fixed([500]), true, "easy")).toMatchObject({ rarity: "rare" });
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
    difficulty: hours === 1 ? "easy" : hours <= 4 ? "medium" : "hard",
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
    t("r-fin-4", "rare", 4, "financial"),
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

  it("tam süre yoksa aynı türün ve zorluğun en yakın süresine düşer", () => {
    const request = { stage: "adulthood", difficulty: "medium", category: "financial" } as const;
    // Zar 900 → nadir 2 saat; finansalda Orta'da yalnız 4 saatlik var.
    expect(pickRareCandidate(pool, request, fixed([900, 0]), false)?.id).toBe("r-fin-4");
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
  it("nadir +%50 (Kolay): nadir %20 → %30, efsanevi dilimi aynı", () => {
    expect(rollRarity(() => 499, false, "easy", { rarePct: 50 })).toMatchObject({
      rarity: "legendary",
    });
    expect(rollRarity(() => 3499, false, "easy", { rarePct: 50 })).toMatchObject({
      rarity: "rare",
    });
    expect(rollRarity(() => 3500, false, "easy", { rarePct: 50 })).toBeNull();
  });

  it("efsanevi +%50 (Kolay): efsanevi %5 → %7,5, nadir dilimi kayar ama aynı genişlikte kalır", () => {
    expect(rollRarity(() => 749, false, "easy", { legendaryPct: 50 })).toMatchObject({
      rarity: "legendary",
    });
    expect(rollRarity(() => 750, false, "easy", { legendaryPct: 50 })).toMatchObject({
      rarity: "rare",
    });
    expect(rollRarity(() => 2749, false, "easy", { legendaryPct: 50 })).toMatchObject({
      rarity: "rare",
    });
    expect(rollRarity(() => 2750, false, "easy", { legendaryPct: 50 })).toBeNull();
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
