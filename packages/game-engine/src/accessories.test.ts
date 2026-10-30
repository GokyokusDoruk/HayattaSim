import { ACCESSORIES, type AccessoryDef } from "@hayattasim/shared";
import { describe, expect, it } from "vitest";

import { dailyShopOffer, pickMergeResult, rollAccessoryDrop } from "./accessories.js";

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
  { id: "c1", rarity: "common" as const },
  { id: "c2", rarity: "common" as const },
  { id: "r1", rarity: "rare" as const },
  { id: "l1", rarity: "legendary" as const },
];

describe("rollAccessoryDrop", () => {
  it("aday yoksa zar atılmaz ve bir şey düşmez", () => {
    expect(rollAccessoryDrop([], "common", dice())).toBeNull();
  });

  it("şans zarı %25: 2500 ve üstü düşürmez, altı düşürür", () => {
    expect(rollAccessoryDrop(pool, "common", dice(2500))).toBeNull();
    expect(rollAccessoryDrop(pool, "common", dice(2499, 0))).toBe("c1");
  });

  it("düşen aksesuarın nadirliği taskın nadirliğiyle aynıdır", () => {
    expect(rollAccessoryDrop(pool, "common", dice(0, 1))).toBe("c2");
    expect(rollAccessoryDrop(pool, "rare", dice(0, 0))).toBe("r1");
    expect(rollAccessoryDrop(pool, "legendary", dice(0, 0))).toBe("l1");
  });

  it("o nadirlikte aday yoksa hiçbir şey düşmez ve zar atılmaz", () => {
    const onlyCommon = [{ id: "c1", rarity: "common" as const }];
    expect(rollAccessoryDrop(onlyCommon, "legendary", dice())).toBeNull();
  });

  it("her nadirlikte uzun vadede yaklaşık %25 düşer", () => {
    for (const rarity of ["common", "rare", "legendary"] as const) {
      let seed = 12345;
      const random = (max: number) => {
        seed = (Math.imul(seed, 1103515245) + 12345) >>> 0;
        return Math.floor((seed / 2 ** 32) * max);
      };
      let drops = 0;
      for (let i = 0; i < 4000; i += 1) if (rollAccessoryDrop(pool, rarity, random)) drops += 1;
      expect(drops / 4000).toBeGreaterThan(0.22);
      expect(drops / 4000).toBeLessThan(0.28);
    }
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
    { id: "r-hat", slot: "hat", rarity: "rare" },
    { id: "r-top", slot: "top", rarity: "rare" },
    { id: "l-top", slot: "top", rarity: "legendary" },
  ] as unknown as AccessoryDef[];

  it("bir üst nadirlikten, aynı slot varsa yalnız ondan seçer", () => {
    expect(pickMergeResult({ rarity: "common", slot: "hat" }, wearable, () => 0)?.id).toBe("r-hat");
    expect(pickMergeResult({ rarity: "rare", slot: "top" }, wearable, () => 0)?.id).toBe("l-top");
  });

  it("aynı slotta yoksa başka slottan seçer", () => {
    expect(pickMergeResult({ rarity: "common", slot: "shoes" }, wearable, () => 1)?.id).toBe(
      "r-top",
    );
  });

  it("efsanevi birleştirilemez; aday yoksa null", () => {
    expect(pickMergeResult({ rarity: "legendary", slot: "top" }, wearable, () => 0)).toBeNull();
    expect(pickMergeResult({ rarity: "common", slot: "hat" }, [], () => 0)).toBeNull();
  });
});
