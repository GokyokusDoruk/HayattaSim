import { describe, expect, it } from "vitest";
import { toGameDate } from "./time.js";

describe("toGameDate", () => {
  it("İstanbul gece yarısında gün değişir (UTC 21:00)", () => {
    expect(toGameDate(new Date("2026-10-18T20:59:59Z"))).toBe("2026-10-18");
    expect(toGameDate(new Date("2026-10-18T21:00:00Z"))).toBe("2026-10-19");
  });

  it("ay ve yıl sınırını İstanbul'a göre geçer", () => {
    expect(toGameDate(new Date("2026-12-31T21:30:00Z"))).toBe("2027-01-01");
  });
});
