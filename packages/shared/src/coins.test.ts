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

  it("süre kısaltma: kalan oyun saati aşağı yuvarlanır, her saat 10 coin", () => {
    // Süreler gerçek zamandır; oyun ölçeğine çevrilerek hesaplanır (GAME_SPEED kat).
    const game = (minutes: number) => (minutes * 60_000) / GAME_SPEED;
    expect(speedUpCost(game(3 * 60 + 15))).toBe(30);
    expect(speedUpCost(game(3 * 60 + 59))).toBe(30);
    expect(speedUpCost(game(4 * 60))).toBe(40);
    expect(speedUpCost(game(60))).toBe(10);
    expect(speedUpCost(game(59))).toBeNull();
    expect(speedUpCost(0)).toBeNull();
  });

  it("24 kat hızda gerçek 3 dakika kalan task 1 oyun saatidir (10 coin), 2 dakika hızlandırılamaz", () => {
    expect(GAME_SPEED).toBe(24);
    expect(speedUpCost(3 * 60_000)).toBe(10);
    expect(speedUpCost(2 * 60_000)).toBeNull();
    // Zor task başında (gerçek 20 dk = 8 oyun saati) 80 coin: süre kısalmadan öncekiyle aynı fiyat
    expect(speedUpCost(20 * 60_000)).toBe(80);
  });
});
