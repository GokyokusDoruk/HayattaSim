import { describe, expect, it } from "vitest";

import { timeUntil } from "./shop-client";

describe("timeUntil", () => {
  it("saat ve dakikaya böler", () => {
    expect(timeUntil("2026-10-18T21:00:00Z", new Date("2026-10-18T18:30:00Z"))).toEqual({
      hours: 2,
      minutes: 30,
    });
  });

  it("geçmişse sıfır", () => {
    expect(timeUntil("2026-10-18T21:00:00Z", new Date("2026-10-19T00:00:00Z"))).toEqual({
      hours: 0,
      minutes: 0,
    });
  });
});
