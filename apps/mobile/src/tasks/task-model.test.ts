import { describe, expect, it } from "vitest";

import { amountRows, duration, remaining, slotState } from "./task-model";

const now = new Date("2026-10-19T10:00:00Z");

describe("task ekranı modeli", () => {
  it("slot durumu: süren, sonuç bekleyen, başarılı, başarısız", () => {
    expect(slotState({ status: "RUNNING", endsAt: "2026-10-19T10:00:01Z" }, now)).toBe("running");
    expect(slotState({ status: "RUNNING", endsAt: "2026-10-19T10:00:00Z" }, now)).toBe("waiting");
    expect(slotState({ status: "SUCCEEDED", endsAt: "2026-10-19T09:00:00Z" }, now)).toBe(
      "succeeded",
    );
    expect(slotState({ status: "FAILED", endsAt: "2026-10-19T09:00:00Z" }, now)).toBe("failed");
  });

  it("kalan süre yukarı yuvarlanmış saniyeyle; geçmişte sıfır", () => {
    expect(remaining("2026-10-19T13:36:00.500Z", now)).toEqual({ h: 3, m: 36, s: 1 });
    expect(remaining("2026-10-19T09:00:00Z", now)).toEqual({ h: 0, m: 0, s: 0 });
  });

  it("kart süresi saat ve dakika", () => {
    expect(duration(216 * 60_000)).toEqual({ h: 3, m: 36 });
    expect(duration(45 * 60_000)).toEqual({ h: 0, m: 45 });
  });

  it("puan satırları sabit sırada, mutluluk en sonda, sıfırlar yok", () => {
    expect(amountRows({ happiness: 10, religion: 40, physical: 40, mental: 0 })).toEqual([
      ["physical", 40],
      ["religion", 40],
      ["happiness", 10],
    ]);
  });
});
