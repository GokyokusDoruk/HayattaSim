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
  { id: "s1", rarity: "superior" as const },
  { id: "e1", rarity: "epic" as const },
  { id: "l1", rarity: "legendary" as const },
  { id: "m1", rarity: "mythic" as const },
  { id: "a1", rarity: "ancient" as const },
  { id: "k1", rarity: "cosmic" as const },
];

/** Uzun vadeli ölçüm için basit, deterministik zar. */
function lcg(seed = 12345) {
  return (max: number) => {
    seed = (Math.imul(seed, 1103515245) + 12345) >>> 0;
    return Math.floor((seed / 2 ** 32) * max);
  };
}

describe("rollAccessoryDrop", () => {
  it("şans zarı %32: 3200 ve üstü düşürmez (başka zar atılmaz), altı düşürür", () => {
    expect(rollAccessoryDrop(pool, "common", dice(3200))).toBeNull();
    // 2. zar kademe: sıradan taskta 0–2499 hurda, 2500–6999 sıradan; 3. zar kademedeki eşya.
    expect(rollAccessoryDrop(pool, "common", dice(3199, 0, 0))).toBe("j1");
    expect(rollAccessoryDrop(pool, "common", dice(0, 2500, 1))).toBe("c2");
  });

  it("kademe taskın nadirliğine göre seçilir: kadim ve kozmik yalnız efsanevi taskın en ucunda", () => {
    expect(rollAccessoryDrop(pool, "rare", dice(0, 0, 0))).toBe("u1");
    expect(rollAccessoryDrop(pool, "legendary", dice(0, 9989, 0))).toBe("m1");
    expect(rollAccessoryDrop(pool, "legendary", dice(0, 9990, 0))).toBe("a1");
    expect(rollAccessoryDrop(pool, "legendary", dice(0, 9999, 0))).toBe("k1");
  });

  it("o kademede aday yoksa hiçbir şey düşmez", () => {
    const onlyCommon = [{ id: "c1", rarity: "common" as const }];
    expect(rollAccessoryDrop(onlyCommon, "legendary", dice(0, 0))).toBeNull();
    expect(rollAccessoryDrop([], "common", dice(0, 0))).toBeNull();
  });

  it("her task nadirliğinde uzun vadede yaklaşık %32 düşer (adaylar tam)", () => {
    for (const rarity of ["common", "rare", "legendary"] as const) {
      const random = lcg();
      let drops = 0;
      for (let i = 0; i < 4000; i += 1) if (rollAccessoryDrop(pool, rarity, random)) drops += 1;
      expect(drops / 4000).toBeGreaterThan(0.29);
      expect(drops / 4000).toBeLessThan(0.35);
    }
  });

  it("son iki kademe çok zor: 200 bin efsanevi zarda kadim+kozmik binde 1 civarı", () => {
    const random = lcg(7);
    let top = 0;
    const n = 200_000;
    for (let i = 0; i < n; i += 1) {
      const t = rollDropTier("legendary", random);
      if (t === "ancient" || t === "cosmic") top += 1;
    }
    expect(top / n).toBeLessThan(0.002);
    expect(top).toBeGreaterThan(0);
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

describe("pickMergeResult (T64)", () => {
  const wearable = [
    { id: "c-hat", slot: "hat", rarity: "common" },
    { id: "u-hat", slot: "hat", rarity: "uncommon" },
    { id: "u-top", slot: "top", rarity: "uncommon" },
    { id: "a-top", slot: "top", rarity: "ancient" },
    { id: "k-top", slot: "top", rarity: "cosmic" },
  ] as unknown as AccessoryDef[];

  it("bir üst kademeden, aynı slot varsa yalnız ondan seçer (kadim → kozmik dahil)", () => {
    expect(pickMergeResult({ rarity: "common", slot: "hat" }, wearable, () => 0)?.id).toBe("u-hat");
    expect(pickMergeResult({ rarity: "ancient", slot: "top" }, wearable, () => 0)?.id).toBe(
      "k-top",
    );
  });

  it("aynı slotta yoksa başka slottan seçer", () => {
    expect(pickMergeResult({ rarity: "common", slot: "shoes" }, wearable, () => 1)?.id).toBe(
      "u-top",
    );
  });

  it("kozmik birleştirilemez; aday yoksa null", () => {
    expect(pickMergeResult({ rarity: "cosmic", slot: "top" }, wearable, () => 0)).toBeNull();
    expect(pickMergeResult({ rarity: "common", slot: "hat" }, [], () => 0)).toBeNull();
  });
});
