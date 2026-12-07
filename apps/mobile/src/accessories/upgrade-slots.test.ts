import { describe, expect, it } from "vitest";

import { upgradeSlots } from "./upgrade-slots";

describe("upgradeSlots", () => {
  it("kuşanılandan daha nadir giyilebilen eşya varsa slot işaretlenir", () => {
    const owned = [
      { id: "copper-ring", canWear: true },
      { id: "worker-ring-legendary~exotic", canWear: true },
    ];
    expect(upgradeSlots(owned, { ring: "copper-ring" }).has("ring")).toBe(true);
    expect(upgradeSlots(owned, { ring: "worker-ring-legendary~exotic" }).has("ring")).toBe(false);
  });

  it("aynı nadirlik, giyilemeyen eşya ve bilinmeyen kimlik slotu işaretlemez", () => {
    expect(upgradeSlots([{ id: "copper-ring", canWear: true }], { ring: "copper-ring" }).size).toBe(
      0,
    );
    expect(
      upgradeSlots([{ id: "worker-ring-legendary~exotic", canWear: false }], {
        ring: "copper-ring",
      }).size,
    ).toBe(0);
    expect(upgradeSlots([{ id: "yok-boyle-bir-esya", canWear: true }], {}).size).toBe(0);
  });

  it("boş slotta giyilebilen her eşya daha iyidir", () => {
    expect([...upgradeSlots([{ id: "beanie", canWear: true }], {})]).toEqual(["hat"]);
  });
});
