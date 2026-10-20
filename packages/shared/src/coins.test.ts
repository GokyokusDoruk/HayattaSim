import { describe, expect, it } from "vitest";
import { nextFriendSlotPrice, nextTaskSlotPrice, speedUpCost, tradeTaxFreePrice } from "./coins.js";

describe("coin fiyatları", () => {
  it("task slotu: 4. ve 5. slot 5000'er coin, sonra yok", () => {
    expect(nextTaskSlotPrice(3)).toBe(5000);
    expect(nextTaskSlotPrice(4)).toBe(5000);
    expect(nextTaskSlotPrice(5)).toBeNull();
  });

  it("arkadaş yeri: 5. ve 6. yer 1000'er coin, sonra yok", () => {
    expect(nextFriendSlotPrice(4)).toBe(1000);
    expect(nextFriendSlotPrice(5)).toBe(1000);
    expect(nextFriendSlotPrice(6)).toBeNull();
  });

  it("takas vergisini sıfırla: 5000 coin, bir kez", () => {
    expect(tradeTaxFreePrice(false)).toBe(5000);
    expect(tradeTaxFreePrice(true)).toBeNull();
  });

  it("süre kısaltma: kalan saat aşağı yuvarlanır, her saat 10 coin", () => {
    const minute = 60_000;
    expect(speedUpCost((3 * 60 + 15) * minute)).toBe(30);
    expect(speedUpCost((3 * 60 + 59) * minute)).toBe(30);
    expect(speedUpCost(4 * 60 * minute)).toBe(40);
    expect(speedUpCost(60 * minute)).toBe(10);
    expect(speedUpCost(59 * minute)).toBeNull();
    expect(speedUpCost(0)).toBeNull();
  });

  it("toplam süresi 1 saatten kısa task (hızlı mod): sabit 10 coin, bitince yok", () => {
    expect(speedUpCost(20_000, 30_000)).toBe(10);
    expect(speedUpCost(0, 30_000)).toBeNull();
    expect(speedUpCost(59 * 60_000, 4 * 60 * 60_000)).toBeNull();
  });
});
