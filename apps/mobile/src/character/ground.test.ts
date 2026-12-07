import type { AccessoryDef } from "@hayattasim/shared";
import { describe, expect, it } from "vitest";

import { hasAura, topRarity } from "./ground";
import { SPARKLE_COUNT } from "./sparkles";

const item = (rarity: AccessoryDef["rarity"]) => ({ rarity }) as AccessoryDef;

describe("nadirlik efektleri", () => {
  it("en nadir eşya bulunur", () => {
    expect(topRarity([])).toBeNull();
    expect(topRarity([undefined, item("rare"), item("mythic"), item("common")])).toBe("mythic");
  });

  it("zemin halesi efsanevi ve üstünde", () => {
    expect(hasAura(null)).toBe(false);
    expect(hasAura("epic")).toBe(false);
    expect(hasAura("legendary")).toBe(true);
    expect(hasAura("exotic")).toBe(true);
  });

  it("daha nadir eşyada daha çok parıltı", () => {
    expect(SPARKLE_COUNT.common).toBe(0);
    const order = ["rare", "epic", "legendary", "mythic", "exotic"] as const;
    for (let i = 1; i < order.length; i++) {
      expect(SPARKLE_COUNT[order[i]!]).toBeGreaterThan(SPARKLE_COUNT[order[i - 1]!]);
    }
  });
});
