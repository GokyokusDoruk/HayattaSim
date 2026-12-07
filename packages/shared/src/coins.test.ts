import { describe, expect, it } from "vitest";
import { GAME_SPEED } from "./game-config.js";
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

  it("hemen bitir: her zaman 5 coin; son 2 dakikada (ve daha azında) bitirilemez", () => {
    expect(speedUpCost(20 * 60_000)).toBe(5);
    expect(speedUpCost(3 * 60_000)).toBe(5);
    expect(speedUpCost(2 * 60_000 + 1)).toBe(5);
    expect(speedUpCost(2 * 60_000)).toBeNull();
    expect(speedUpCost(60_000)).toBeNull();
    expect(speedUpCost(0)).toBeNull();
  });
});
