import { describe, expect, it } from "vitest";

import {
  ACCESSORIES,
  ACCESSORY_RARITIES,
  ACCESSORY_SLOTS,
  type AccessoryDef,
  accessoryById,
  accessorySetBonuses,
  accessorySuccessBonus,
  accessorySuccessPct,
  ACCESSORY_DROP_PER_10000,
  ACCESSORY_DROP_TIERS,
  ACCESSORY_MERGE_COUNT,
  ACCESSORY_RARITY_ACCENT,
  ACCESSORY_RARITY_BG,
  ACCESSORY_RARITY_COLOR,
  canWear,
  type Equipped,
  resolveOutfit,
} from "./accessories.js";

/** Asıl eşyalar (boyanmış kademe varyantları hariç). */
const BASE = ACCESSORIES.filter((a) => !a.id.includes("~"));

describe("aksesuar kataloğu", () => {
  it("kimlikler benzersiz, ad iki dilde, slot ve nadirlik geçerli", () => {
    expect(new Set(ACCESSORIES.map((a) => a.id)).size).toBe(ACCESSORIES.length);
    for (const a of ACCESSORIES) {
      expect(a.name.tr.length).toBeGreaterThan(0);
      expect(a.name.en.length).toBeGreaterThan(0);
      expect(ACCESSORY_SLOTS).toContain(a.slot);
      expect(ACCESSORY_RARITIES).toContain(a.rarity);
    }
  });

  it("Doruk'un örneği: Baret +%1, Kaynakçı Maskesi +%2, Çelik Yüz Maskesi +%5 (İşçi, fiziksel)", () => {
    const trio = ["worker-hardhat", "worker-welder-mask", "worker-iron-man-mask"].map((id) =>
      accessoryById(id)!,
    );
    expect(trio.map((a) => a.name.tr)).toEqual(["Baret", "Kaynakçı Maskesi", "Çelik Yüz Maskesi"]);
    expect(trio.map(accessorySuccessPct)).toEqual([1, 2, 5]);
    for (const a of trio) {
      expect(a.category).toBe("physical");
      expect(a.slot).toBe("hat");
      expect(a.requires).toEqual({ profession: "WORKER" });
    }
  });
});

describe("başarı bonusu ve giyme", () => {
  it("giyilenlerin bonusları kategoriye göre toplanır", () => {
    expect(
      accessorySuccessBonus({
        hat: "worker-iron-man-mask",
        shoes: "sneakers",
        ring: "copper-ring",
      }),
    ).toEqual({ physical: 6, financial: 1 });
    expect(accessorySuccessBonus({})).toEqual({});
    expect(accessorySuccessBonus({ hat: "yok-boyle-bir-sey" })).toEqual({});
  });

  it("mesleğe özel aksesuarı yalnız o meslek giyer; herkese açık olanı herkes", () => {
    const hardhat = accessoryById("worker-hardhat")!;
    expect(canWear(hardhat, { profession: "WORKER", identityGroupIds: [] })).toBe(true);
    expect(canWear(hardhat, { profession: "ARTIST", identityGroupIds: [] })).toBe(false);
    expect(canWear(hardhat, { profession: null, identityGroupIds: [] })).toBe(false);
    expect(canWear(accessoryById("beanie")!, { profession: null, identityGroupIds: [] })).toBe(
      true,
    );
  });

  it("gruba özel aksesuar yalnız o gruba mensup olana açıktır", () => {
    const def = {
      ...accessoryById("beanie")!,
      requires: { identityGroupId: "team-a" },
    };
    expect(canWear(def, { profession: null, identityGroupIds: ["team-a"] })).toBe(true);
    expect(canWear(def, { profession: null, identityGroupIds: ["team-b"] })).toBe(false);
  });
});

describe("içerik: meslek ve kimlik grubu aksesuarları", () => {
  const SLOTS_BY_RARITY = ACCESSORY_SLOTS.flatMap((slot) =>
    (["common", "rare", "legendary"] as const).map((rarity) => `${slot}:${rarity}`),
  );

  it("her meslekte her slot × nadirlik için tam bir aksesuar vardır (27) ve kategorisi mesleğin alanıdır", () => {
    const field = { WORKER: "physical", WHITE_COLLAR: "financial", ARTIST: "mental" } as const;
    for (const profession of ["WORKER", "WHITE_COLLAR", "ARTIST"] as const) {
      const own = BASE.filter((a) => a.requires?.profession === profession);
      expect(own.map((a) => `${a.slot}:${a.rarity}`).sort()).toEqual([...SLOTS_BY_RARITY].sort());
      for (const a of own) expect(a.category).toBe(field[profession]);
    }
  });

  it("dokuz kimlik grubunun her birinde 9 aksesuar (her slottan bir; 4 sıradan, 4 nadir, 1 efsanevi)", () => {
    const groups = new Set(
      ACCESSORIES.flatMap((a) => (a.requires?.identityGroupId ? [a.requires.identityGroupId] : [])),
    );
    expect(groups.size).toBe(9);
    for (const id of groups) {
      const own = BASE.filter((a) => a.requires?.identityGroupId === id);
      expect(own.map((a) => a.slot).sort()).toEqual([...ACCESSORY_SLOTS].sort());
      const count = (r: string) => own.filter((a) => a.rarity === r).length;
      expect([count("common"), count("rare"), count("legendary")]).toEqual([4, 4, 1]);
      expect(new Set(own.map((a) => a.category)).size).toBe(1);
    }
  });

  it("adlar iki dilde ve katalogda tekrarsız; herkese açık aksesuarlar korunur", () => {
    const names = ACCESSORIES.map((a) => a.name.tr);
    expect(new Set(names).size).toBe(names.length);
    const open = BASE.filter((a) => !a.requires);
    expect(open).toHaveLength(6);
    expect(BASE.length).toBe(6 + 81 + 81);
  });
});

describe("fiyatlar ve birleştirme", () => {
  it("bere 10'a alınır, 10'a satılır; satış eski değerin iki katıdır", async () => {
    const { ACCESSORY_PRICE, accessorySellPrice, nextAccessoryRarity } =
      await import("./accessories.js");
    expect(ACCESSORY_PRICE.common).toBe(10);
    expect(accessorySellPrice("common")).toBe(10);
    for (const r of ["common", "rare", "legendary"] as const) {
      expect(accessorySellPrice(r)).toBe(2 * Math.floor(ACCESSORY_PRICE[r] / 2));
    }
    expect(nextAccessoryRarity("junk")).toBe("common");
    expect(nextAccessoryRarity("common")).toBe("uncommon");
    expect(nextAccessoryRarity("legendary")).toBe("mythic");
    expect(nextAccessoryRarity("mythic")).toBe("exotic");
    expect(nextAccessoryRarity("exotic")).toBeNull();
    expect(ACCESSORY_MERGE_COUNT).toBe(3);
  });
});

describe("8 kademe (2026-12-07)", () => {
  it("kademeler sırayla ve istenen renklerde", () => {
    expect([...ACCESSORY_RARITIES]).toEqual([
      "junk",
      "common",
      "uncommon",
      "rare",
      "epic",
      "legendary",
      "mythic",
      "exotic",
    ]);
    expect(Object.values(ACCESSORY_RARITY_COLOR)).toEqual([
      "#9D9D9D",
      "#F8FAFC",
      "#22C55E",
      "#3B82F6",
      "#A855F7",
      "#F97316",
      "#EF4444",
      "#E6CC80",
    ]);
    expect(Object.values(ACCESSORY_RARITY_ACCENT)).toEqual([
      "#C4C4C4",
      "#E2E8F0",
      "#86EFAC",
      "#93C5FD",
      "#D8B4FE",
      "#FDBA74",
      "#FCA5A5",
      "#67E8F9",
    ]);
    expect(Object.values(ACCESSORY_RARITY_BG)).toEqual([
      "#2E2E2E",
      "#475569",
      "#14532D",
      "#1E3A8A",
      "#581C87",
      "#7C2D12",
      "#7F1D1D",
      "#713F12",
    ]);
  });

  it("her kademede eşya var; boyanmış eşya asıl eşyanın slot, kategori ve şartını korur", () => {
    for (const r of ACCESSORY_RARITIES) {
      expect(ACCESSORIES.some((a) => a.rarity === r)).toBe(true);
    }
    const exotic = accessoryById("worker-iron-man-mask~exotic")!;
    const base = accessoryById("worker-iron-man-mask")!;
    expect(exotic.rarity).toBe("exotic");
    expect(exotic.look.color).toBe("#E6CC80");
    expect(exotic.look.accent).toBe("#67E8F9");
    expect([exotic.slot, exotic.category, exotic.requires]).toEqual([
      base.slot,
      base.category,
      base.requires,
    ]);
  });

  it("eşya çıkma şansı %50; her tablo 10000'e tamamlanır", () => {
    expect(ACCESSORY_DROP_PER_10000).toBe(5000);
    for (const byDifficulty of Object.values(ACCESSORY_DROP_TIERS)) {
      for (const tiers of Object.values(byDifficulty)) {
        expect(tiers.reduce((n, t) => n + t.per10000, 0)).toBe(10_000);
      }
    }
  });

  it("işin türüne ve zorluğuna göre kademe aralığı ve oranlar", () => {
    const range = (task: "common" | "rare" | "legendary", d: "easy" | "medium" | "hard") =>
      ACCESSORY_DROP_TIERS[task][d].map((t) => ACCESSORY_RARITIES.indexOf(t.rarity) + 1);
    expect(range("common", "easy")).toEqual([1, 2, 3, 4, 5]);
    expect(range("common", "medium")).toEqual([2, 3, 4, 5, 6]);
    expect(range("common", "hard")).toEqual([3, 4, 5, 6, 7]);
    expect(range("rare", "easy")).toEqual([2, 3, 4, 5, 6]);
    expect(range("rare", "medium")).toEqual([3, 4, 5, 6, 7]);
    expect(range("rare", "hard")).toEqual([4, 5, 6, 7, 8]);
    expect(range("legendary", "easy")).toEqual([3, 4, 5, 6, 7]);
    expect(range("legendary", "medium")).toEqual([4, 5, 6, 7, 8]);
    expect(range("legendary", "hard")).toEqual([6, 7, 8]);
    expect(ACCESSORY_DROP_TIERS.common.easy.map((t) => t.per10000)).toEqual([
      2900, 2600, 2000, 1500, 1000,
    ]);
    expect(ACCESSORY_DROP_TIERS.legendary.hard.map((t) => t.per10000)).toEqual([5000, 3000, 2000]);
  });
});

describe("set bonusu", () => {
  const setOf = (pred: (a: AccessoryDef) => boolean, count: number): Equipped => {
    const out: Equipped = {};
    for (const a of ACCESSORIES) {
      if (Object.keys(out).length >= count) break;
      if (pred(a) && !out[a.slot]) out[a.slot] = a.id;
    }
    return out;
  };
  const worker = (a: AccessoryDef) => a.requires?.profession === "WORKER";
  const orsspor = (a: AccessoryDef) =>
    a.requires?.identityGroupId === "identity-anatolia-demirspor";

  it("2 parça set gösterilir ama bonus vermez; 3 parçada +2", () => {
    expect(accessorySetBonuses(setOf(worker, 2))).toEqual([
      expect.objectContaining({
        setId: "profession:WORKER",
        pieces: 2,
        pct: 0,
        next: { pieces: 3, pct: 2 },
      }),
    ]);
    const three = setOf(worker, 3);
    expect(accessorySetBonuses(three)[0]).toMatchObject({
      pieces: 3,
      pct: 2,
      category: "physical",
    });
    const base = Object.values(three).reduce(
      (sum, id) => sum + accessorySuccessPct(accessoryById(id as string)!),
      0,
    );
    expect(accessorySuccessBonus(three).physical).toBe(base + 2);
  });

  it("tam set (9 parça) +8 verir ve sıradaki basamak yoktur", () => {
    const full = setOf(orsspor, 9);
    expect(Object.keys(full)).toHaveLength(9);
    expect(accessorySetBonuses(full)[0]).toMatchObject({
      name: { tr: "Anadolu Örsspor", en: "Anadolu Örsspor" },
      category: "team",
      pieces: 9,
      pct: 8,
      next: null,
    });
  });

  it("herkese açık eşyanın seti yoktur", () => {
    const free = setOf((a) => !a.requires, 9);
    expect(accessorySetBonuses(free)).toEqual([]);
  });
});

describe("kombinler", () => {
  it("elde olmayan ya da yanlış slottaki parça atlanır", () => {
    const hat = ACCESSORIES.find((a) => a.slot === "hat" && !a.requires)!;
    const top = ACCESSORIES.find((a) => a.slot === "top" && !a.requires)!;
    const shoes = ACCESSORIES.find((a) => a.slot === "shoes" && !a.requires)!;
    const outfit: Equipped = { hat: hat.id, top: top.id, belt: shoes.id, ring: "yok" };
    expect(resolveOutfit(outfit, (d) => d.id !== top.id)).toEqual({
      equipped: { hat: hat.id },
      skipped: 3,
    });
  });
});
