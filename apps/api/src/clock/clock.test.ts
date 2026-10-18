import { describe, expect, it } from "vitest";
import { FakeClock } from "./clock.js";

describe("FakeClock", () => {
  it("ileri sarılınca İstanbul günü değişir", () => {
    const clock = new FakeClock("2026-10-18T20:00:00Z"); // İstanbul 23:00
    expect(clock.today()).toBe("2026-10-18");
    clock.advance(60 * 60 * 1000); // İstanbul 00:00
    expect(clock.today()).toBe("2026-10-19");
  });

  it("dışarıya verilen tarih değiştirilse de saat etkilenmez", () => {
    const clock = new FakeClock("2026-10-18T00:00:00Z");
    clock.now().setUTCFullYear(2000);
    expect(clock.now().toISOString()).toBe("2026-10-18T00:00:00.000Z");
  });
});
