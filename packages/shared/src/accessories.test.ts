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
