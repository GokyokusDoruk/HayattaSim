import { describe, expect, it } from "vitest";

import { effectParts, untilChange } from "./daily-event-model";

describe("effectParts", () => {
  it("artı ve eksi etkiler", () => {
    expect(effectParts({ scope: "physical", stat: "chance", pct: 5 })).toEqual({
      scope: "physical",
      stat: "chance",
      sign: "+",
      pct: 5,
    });
    expect(effectParts({ scope: "all", stat: "duration", pct: -20 })).toMatchObject({
      sign: "−",
      pct: 20,
    });
  });
});

describe("untilChange", () => {
  const endsAt = "2026-10-19T21:00:00.000Z";

  it("İstanbul 22:30'da 1 sa 30 dk kalır", () => {
    expect(untilChange(endsAt, new Date("2026-10-19T19:30:00Z"), 0)).toMatchObject({ h: 1, m: 30 });
  });

  it("kalan dakika yukarı yuvarlanır; süre geçince 0", () => {
    expect(untilChange(endsAt, new Date("2026-10-19T20:59:01Z"), 0)).toMatchObject({ h: 0, m: 1 });
    expect(untilChange(endsAt, new Date("2026-10-19T21:00:05Z"), 0)).toEqual({ h: 0, m: 0, ms: 0 });
  });

  it("istemci saati 10 dk gerideyse sunucu saatine göre hesaplanır", () => {
    const client = new Date("2026-10-19T20:40:00Z"); // sunucuda 20:50
    expect(untilChange(endsAt, client, 10 * 60_000)).toMatchObject({ h: 0, m: 10 });
  });
});
