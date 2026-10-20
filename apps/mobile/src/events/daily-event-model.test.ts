import { describe, expect, it } from "vitest";

import { effectParts, eventTone, untilChange } from "./daily-event-model";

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

describe("eventTone", () => {
  it("kazanç ve şans artışı avantajlı, kayıp artışı dezavantajlı", () => {
    expect(eventTone({ effects: [{ scope: "all", stat: "chance", pct: 5 }], specials: [] })).toBe(
      "good",
    );
    expect(eventTone({ effects: [{ scope: "all", stat: "loss", pct: 10 }], specials: [] })).toBe(
      "bad",
    );
  });

  it("süre uzaması dezavantajlı, kısalması avantajlı", () => {
    expect(
      eventTone({ effects: [{ scope: "all", stat: "duration", pct: 20 }], specials: [] }),
    ).toBe("bad");
    expect(
      eventTone({ effects: [{ scope: "all", stat: "duration", pct: -20 }], specials: [] }),
    ).toBe("good");
  });

  it("karışık eventte net etki belirler; özel etki lehinedir", () => {
    const mixed = [
      { scope: "physical", stat: "gain", pct: 5 },
      { scope: "mental", stat: "loss", pct: 10 },
    ] as const;
    expect(eventTone({ effects: mixed, specials: [] })).toBe("bad");
    expect(eventTone({ effects: [], specials: [{ type: "successCoins" }] })).toBe("good");
  });
});
