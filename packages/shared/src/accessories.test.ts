import { describe, expect, it } from "vitest";

import {
  ACCESSORIES,
  ACCESSORY_RARITIES,
  ACCESSORY_SLOTS,
  accessoryById,
  accessorySuccessBonus,
  accessorySuccessPct,
  canWear,
} from "./accessories.js";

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

  it("Doruk'un örneği: Baret +%1, Kaynakçı Maskesi +%2, Demir Adam Maskesi +%3 (İşçi, fiziksel)", () => {
    const trio = ["worker-hardhat", "worker-welder-mask", "worker-iron-man-mask"].map((id) =>
      accessoryById(id)!,
    );
    expect(trio.map((a) => a.name.tr)).toEqual(["Baret", "Kaynakçı Maskesi", "Demir Adam Maskesi"]);
    expect(trio.map(accessorySuccessPct)).toEqual([1, 2, 3]);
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
    ).toEqual({ physical: 4, financial: 1 });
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
    ACCESSORY_RARITIES.map((rarity) => `${slot}:${rarity}`),
  );

  it("her meslekte her slot × nadirlik için tam bir aksesuar vardır (27) ve kategorisi mesleğin alanıdır", () => {
    const field = { WORKER: "physical", WHITE_COLLAR: "financial", ARTIST: "mental" } as const;
    for (const profession of ["WORKER", "WHITE_COLLAR", "ARTIST"] as const) {
      const own = ACCESSORIES.filter((a) => a.requires?.profession === profession);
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
      const own = ACCESSORIES.filter((a) => a.requires?.identityGroupId === id);
      expect(own.map((a) => a.slot).sort()).toEqual([...ACCESSORY_SLOTS].sort());
      const count = (r: string) => own.filter((a) => a.rarity === r).length;
      expect([count("common"), count("rare"), count("legendary")]).toEqual([4, 4, 1]);
      expect(new Set(own.map((a) => a.category)).size).toBe(1);
    }
  });

  it("adlar iki dilde ve katalogda tekrarsız; herkese açık aksesuarlar korunur", () => {
    const names = ACCESSORIES.map((a) => a.name.tr);
    expect(new Set(names).size).toBe(names.length);
    const open = ACCESSORIES.filter((a) => !a.requires);
    expect(open).toHaveLength(6);
    expect(ACCESSORIES.length).toBe(6 + 81 + 81);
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
    expect(nextAccessoryRarity("common")).toBe("rare");
    expect(nextAccessoryRarity("rare")).toBe("legendary");
    expect(nextAccessoryRarity("legendary")).toBeNull();
  });
});
