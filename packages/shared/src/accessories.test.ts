import { describe, expect, it } from "vitest";

import {
  ACCESSORIES,
  ACCESSORY_RARITIES,
  ACCESSORY_SLOTS,
  accessoryById,
  accessorySuccessBonus,
  accessorySuccessPct,
  ACCESSORY_DROP_PER_10000,
  ACCESSORY_DROP_TIERS,
  ACCESSORY_MERGE_COUNT,
  ACCESSORY_RARITY_COLOR,
  canWear,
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

  it("Doruk'un örneği: Baret +%1, Kaynakçı Maskesi +%2, Demir Adam Maskesi +%5 (İşçi, fiziksel)", () => {
    const trio = ["worker-hardhat", "worker-welder-mask", "worker-iron-man-mask"].map((id) =>
      accessoryById(id)!,
    );
    expect(trio.map((a) => a.name.tr)).toEqual(["Baret", "Kaynakçı Maskesi", "Demir Adam Maskesi"]);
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

describe("fiyatlar ve birleştirme (T64)", () => {
  it("bere 10'a alınır, 5'e satılır; satış alışın yarısıdır", async () => {
    const { ACCESSORY_PRICE, accessorySellPrice, nextAccessoryRarity } =
      await import("./accessories.js");
    expect(ACCESSORY_PRICE.common).toBe(10);
    expect(accessorySellPrice("common")).toBe(5);
    for (const r of ["common", "rare", "legendary"] as const) {
      expect(accessorySellPrice(r)).toBe(Math.floor(ACCESSORY_PRICE[r] / 2));
    }
    expect(nextAccessoryRarity("junk")).toBe("common");
    expect(nextAccessoryRarity("common")).toBe("uncommon");
    expect(nextAccessoryRarity("legendary")).toBe("mythic");
    expect(nextAccessoryRarity("ancient")).toBe("cosmic");
    expect(nextAccessoryRarity("cosmic")).toBeNull();
    expect(ACCESSORY_MERGE_COUNT).toBe(3);
  });
});

describe("10 kademe (2026-11-30)", () => {
  it("kademeler sırayla ve istenen renklerde", () => {
    expect([...ACCESSORY_RARITIES]).toEqual([
      "junk",
      "common",
      "uncommon",
      "rare",
      "superior",
      "epic",
      "legendary",
      "mythic",
      "ancient",
      "cosmic",
    ]);
    expect(Object.values(ACCESSORY_RARITY_COLOR)).toEqual([
      "#6E6E6E",
      "#D8D8D8",
      "#4CAF50",
      "#2196F3",
      "#00BCD4",
      "#9C27B0",
      "#FF9800",
      "#D32F2F",
      "#FFD700",
      "#E040FB",
    ]);
  });

  it("her kademede eşya var; boyanmış eşya asıl eşyanın slot, kategori ve şartını korur", () => {
    for (const r of ACCESSORY_RARITIES) {
      expect(ACCESSORIES.some((a) => a.rarity === r)).toBe(true);
    }
    const cosmic = accessoryById("worker-iron-man-mask~cosmic")!;
    const base = accessoryById("worker-iron-man-mask")!;
    expect(cosmic.rarity).toBe("cosmic");
    expect(cosmic.look.color).toBe("#E040FB");
    expect(cosmic.name.tr).toBe("Kozmik Demir Adam Maskesi");
    expect([cosmic.slot, cosmic.category, cosmic.requires]).toEqual([
      base.slot,
      base.category,
      base.requires,
    ]);
  });

  it("eşya çıkma şansı %32; kademe tabloları 10000'e tamamlanır, kadim+kozmik binde 1", () => {
    expect(ACCESSORY_DROP_PER_10000).toBe(3200);
    for (const tiers of Object.values(ACCESSORY_DROP_TIERS)) {
      expect(tiers.reduce((n, t) => n + t.per10000, 0)).toBe(10_000);
    }
    const top = ACCESSORY_DROP_TIERS.legendary.filter(
      (t) => t.rarity === "ancient" || t.rarity === "cosmic",
    );
    expect(top.reduce((n, t) => n + t.per10000, 0)).toBe(10);
    expect(ACCESSORY_DROP_TIERS.common.some((t) => t.rarity === "ancient")).toBe(false);
  });
});
