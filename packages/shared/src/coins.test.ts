import { describe, expect, it } from "vitest";
import { nextFriendSlotPrice, nextTaskSlotPrice, speedUpCost } from "./coins.js";

describe("coin fiyatları", () => {
  it("task slotu: 4. ve 5. slot 1000'er coin, sonra yok", () => {
    expect(nextTaskSlotPrice(3)).toBe(1000);
    expect(nextTaskSlotPrice(4)).toBe(1000);
    expect(nextTaskSlotPrice(5)).toBeNull();
  });

  it("arkadaş yeri: 5. yer 500, 6. yer 1000, sonra yok", () => {
    expect(nextFriendSlotPrice(4)).toBe(500);
    expect(nextFriendSlotPrice(5)).toBe(1000);
    expect(nextFriendSlotPrice(6)).toBeNull();
  });

  it("süre kısaltma: kalan her başlamış saat 20 coin", () => {
    const minute = 60_000;
    expect(speedUpCost((3 * 60 + 10) * minute)).toBe(80);
    expect(speedUpCost(59 * minute)).toBe(20);
    expect(speedUpCost(4 * 60 * minute)).toBe(80);
    expect(speedUpCost(0)).toBe(0);
  });
});
