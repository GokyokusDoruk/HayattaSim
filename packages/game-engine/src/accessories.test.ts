import { ACCESSORIES, type AccessoryDef } from "@hayattasim/shared";
import { describe, expect, it } from "vitest";

import { dailyShopOffer, pickMergeResult, rollAccessoryDrop, rollDropTier } from "./accessories.js";

/** Sıralı değer döndüren sahte zar. */
function dice(...values: number[]) {
  const queue = [...values];
  return (max: number) => {
    const v = queue.shift();
    if (v === undefined) throw new Error("zar bitti");
    if (v >= max) throw new RangeError(`zar ${v} >= ${max}`);
    return v;
  };
}

const pool = [
  { id: "j1", rarity: "junk" as const },
  { id: "c1", rarity: "common" as const },
  { id: "c2", rarity: "common" as const },
  { id: "u1", rarity: "uncommon" as const },
  { id: "r1", rarity: "rare" as const },
  { id: "e1", rarity: "epic" as const },
  { id: "l1", rarity: "legendary" as const },
  { id: "m1", rarity: "mythic" as const },
  { id: "x1", rarity: "exotic" as const },
];

/** Uzun vadeli ölçüm için basit, deterministik zar. */
function lcg(seed = 12345) {
  return (max: number) => {
    seed = (Math.imul(seed, 1103515245) + 12345) >>> 0;
    return Math.floor((seed / 2 ** 32) * max);
  };
}

describe("rollAccessoryDrop", () => {
  it("şans zarı %50: 5000 ve üstü düşürmez (başka zar atılmaz), altı düşürür", () => {
    expect(rollAccessoryDrop(pool, "common", "easy", dice(5000))).toBeNull();
    // 2. zar kademe: sıradan kolay taskta 0–2899 çöp, 2900–5499 sıradan; 3. zar kademedeki eşya.
    expect(rollAccessoryDrop(pool, "common", "easy", dice(4999, 0, 0))).toBe("j1");
    expect(rollAccessoryDrop(pool, "common", "easy", dice(0, 2900, 1))).toBe("c2");
  });

  it("kademe taskın nadirliğine ve zorluğuna göre seçilir", () => {
    // Sıradan orta: 2-6. kademe (sıradan ... efsanevi); ilk dilim %29 sıradan.
    expect(rollAccessoryDrop(pool, "common", "medium", dice(0, 0, 0))).toBe("c1");
    expect(rollAccessoryDrop(pool, "common", "medium", dice(0, 9999, 0))).toBe("l1");
    // Nadir zor: 4-8. kademe; son dilim %10 egzotik.
    expect(rollAccessoryDrop(pool, "rare", "hard", dice(0, 0, 0))).toBe("r1");
    expect(rollAccessoryDrop(pool, "rare", "hard", dice(0, 9000, 0))).toBe("x1");
    // Efsanevi zor: yalnız 6-8. kademe, %50-30-20.
    expect(rollAccessoryDrop(pool, "legendary", "hard", dice(0, 0, 0))).toBe("l1");
    expect(rollAccessoryDrop(pool, "legendary", "hard", dice(0, 5000, 0))).toBe("m1");
    expect(rollAccessoryDrop(pool, "legendary", "hard", dice(0, 8000, 0))).toBe("x1");
    // Sıradan kolay taskta hiçbir zaman mitik ya da egzotik düşmez.
    for (let roll = 0; roll < 10_000; roll += 250) {
      expect(["m1", "x1"]).not.toContain(
        rollAccessoryDrop(pool, "common", "easy", dice(0, roll, 0)),
      );
    }
  });

  it("o kademede aday yoksa hiçbir şey düşmez", () => {
    const onlyCommon = [{ id: "c1", rarity: "common" as const }];
    expect(rollAccessoryDrop(onlyCommon, "legendary", "hard", dice(0, 0))).toBeNull();
    expect(rollAccessoryDrop([], "common", "easy", dice(0, 0))).toBeNull();
  });

  it("her task nadirliğinde ve zorluğunda uzun vadede yaklaşık %50 düşer (adaylar tam)", () => {
    for (const rarity of ["common", "rare", "legendary"] as const) {
      for (const difficulty of ["easy", "medium", "hard"] as const) {
        const random = lcg();
        let drops = 0;
        for (let i = 0; i < 4000; i += 1) {
          if (rollAccessoryDrop(pool, rarity, difficulty, random)) drops += 1;
        }
        expect(drops / 4000).toBeGreaterThan(0.46);
        expect(drops / 4000).toBeLessThan(0.54);
      }
    }
  });

  it("kademe oranları: sıradan kolay işte 29-26-20-15-10", () => {
    const random = lcg(7);
    const n = 100_000;
    const seen = new Map<string, number>();
    for (let i = 0; i < n; i += 1) {
      const t = rollDropTier("common", "easy", random);
      seen.set(t, (seen.get(t) ?? 0) + 1);
    }
    const share = (r: string) => (seen.get(r) ?? 0) / n;
    expect(share("junk")).toBeCloseTo(0.29, 1);
    expect(share("common")).toBeCloseTo(0.26, 1);
    expect(share("uncommon")).toBeCloseTo(0.2, 1);
    expect(share("rare")).toBeCloseTo(0.15, 1);
    expect(share("epic")).toBeCloseTo(0.1, 1);
    expect(share("legendary")).toBe(0);
  });
});

describe("dailyShopOffer", () => {
  const candidates: AccessoryDef[] = [
    ...ACCESSORIES,
    ...["a", "b", "c", "d"].map((x) => ({
      ...(ACCESSORIES.find((a) => a.id === "beanie") as AccessoryDef),
      id: `extra-${x}`,
    })),
  ];

  it("her nadirlikten en fazla bir ürün, sırayla sıradan-nadir-efsanevi", () => {
    const offer = dailyShopOffer("2026-10-29", "oyuncu-1", candidates);
    expect(offer.map((o) => o.rarity)).toEqual(["common", "rare", "legendary"]);
  });

  it("aynı gün ve oyuncuya hep aynı teklif; gün ya da oyuncu değişince değişebilir", () => {
    const a = dailyShopOffer("2026-10-29", "oyuncu-1", candidates).map((o) => o.id);
    expect(dailyShopOffer("2026-10-29", "oyuncu-1", candidates).map((o) => o.id)).toEqual(a);
    const commons = new Set<string>();
    for (let day = 1; day <= 30; day += 1) {
      commons.add(
        dailyShopOffer(`2026-11-${String(day).padStart(2, "0")}`, "x", candidates)[0]!.id,
      );
    }
    expect(commons.size).toBeGreaterThan(1);
  });

  it("bir nadirlikte aday yoksa o ürün çıkmaz", () => {
    const onlyCommon = ACCESSORIES.filter((a) => a.rarity === "common");
    expect(dailyShopOffer("2026-10-29", "x", onlyCommon).map((o) => o.rarity)).toEqual(["common"]);
    expect(dailyShopOffer("2026-10-29", "x", [])).toEqual([]);
  });
});

describe("pickMergeResult", () => {
  const wearable = [
    { id: "c-hat", slot: "hat", rarity: "common" },
    { id: "u-hat", slot: "hat", rarity: "uncommon" },
    { id: "u-top", slot: "top", rarity: "uncommon" },
    { id: "m-top", slot: "top", rarity: "mythic" },
    { id: "x-top", slot: "top", rarity: "exotic" },
  ] as unknown as AccessoryDef[];

  it("bir üst kademeden, aynı slot varsa yalnız ondan seçer (mitik → egzotik dahil)", () => {
    expect(pickMergeResult({ rarity: "common", slot: "hat" }, wearable, () => 0)?.id).toBe("u-hat");
    expect(pickMergeResult({ rarity: "mythic", slot: "top" }, wearable, () => 0)?.id).toBe("x-top");
  });

  it("aynı slotta yoksa başka slottan seçer", () => {
    expect(pickMergeResult({ rarity: "common", slot: "shoes" }, wearable, () => 1)?.id).toBe(
      "u-top",
    );
  });

  it("egzotik birleştirilemez; aday yoksa null", () => {
    expect(pickMergeResult({ rarity: "exotic", slot: "top" }, wearable, () => 0)).toBeNull();
    expect(pickMergeResult({ rarity: "common", slot: "hat" }, [], () => 0)).toBeNull();
  });
});
