import { describe, expect, it } from "vitest";

import {
  amountRows,
  duration,
  durationKey,
  KIND_BACKGROUNDS,
  progressPercent,
  rarityGlow,
  remaining,
  slotState,
  taskColors,
  bonusSummary,
  formatEquation,
  progressFraction,
} from "./task-model";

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
    expect(duration(216 * 60_000)).toEqual({ h: 3, m: 36, s: 0 });
    expect(duration(45 * 60_000)).toEqual({ h: 0, m: 45, s: 0 });
    expect(duration(10_000)).toEqual({ h: 0, m: 0, s: 10 });
    expect(durationKey({ h: 0, m: 0 })).toBe("tasks.durationSec");
    expect(durationKey({ h: 0, m: 2 })).toBe("tasks.durationMin");
    expect(durationKey({ h: 1, m: 0 })).toBe("tasks.duration");
  });

  it("puan satırları sabit sırada, mutluluk en sonda, sıfırlar yok", () => {
    expect(amountRows({ happiness: 10, religion: 40, physical: 40, mental: 0 })).toEqual([
      ["physical", 40],
      ["religion", 40],
      ["happiness", 10],
    ]);
  });

  it("arka plan türe göre (saf gri, karma yeşil, grup kahverengi, nadir mavi), çerçeve zorluğa göre", () => {
    const pure = taskColors({ categories: ["physical"], difficulty: "easy", group: false });
    const mixed = taskColors({
      categories: ["physical", "team"],
      difficulty: "hard",
      group: false,
    });
    const group = taskColors({ categories: ["physical", "team"], difficulty: "hard", group: true });
    const rare = taskColors({
      categories: ["physical"],
      difficulty: "easy",
      group: false,
      rarity: "rare",
    });
    expect(rare.background).toBe(KIND_BACKGROUNDS.rare);
    expect(pure.background).toBe(KIND_BACKGROUNDS.pure);
    expect(mixed.background).toBe(KIND_BACKGROUNDS.mixed);
    expect(group.background).toBe(KIND_BACKGROUNDS.group);
    expect(mixed.border).toBe(group.border);
    expect(pure.border).not.toBe(mixed.border);
  });
});

describe("task ilerleme çubuğu", () => {
  const run = { startedAt: "2026-10-19T08:00:00Z", endsAt: "2026-10-19T12:00:00Z" };
  it("geçen sürenin toplama oranı", () => {
    expect(progressPercent(run, new Date("2026-10-19T08:00:00Z"))).toBe(0);
    expect(progressPercent(run, new Date("2026-10-19T09:00:00Z"))).toBe(25);
    expect(progressPercent(run, new Date("2026-10-19T10:00:00Z"))).toBe(50);
    expect(progressPercent(run, new Date("2026-10-19T11:59:59Z"))).toBe(99);
  });
  it("bitince ve bozuk sürede %100, başlamadan önce %0", () => {
    expect(progressPercent(run, new Date("2026-10-19T12:00:00Z"))).toBe(100);
    expect(progressPercent(run, new Date("2026-10-19T13:00:00Z"))).toBe(100);
    expect(progressPercent(run, new Date("2026-10-19T07:00:00Z"))).toBe(0);
    expect(progressPercent({ startedAt: run.endsAt, endsAt: run.endsAt }, now)).toBe(100);
  });
});

describe("nadir ve efsanevi kart parıltısı (T45)", () => {
  it("sıradan taskta parıltı yok; nadir mavi, efsanevi altın ve daha güçlü", () => {
    expect(rarityGlow("common")).toBeNull();
    const rare = rarityGlow("rare");
    const legendary = rarityGlow("legendary");
    expect(rare?.shadowColor).toBe("#3b82f6");
    expect(legendary?.shadowColor).toBe("#f5b301");
    expect(legendary!.shadowRadius).toBeGreaterThan(rare!.shadowRadius);
  });
});

describe("bonus dökümü (T47, T48)", () => {
  const part = (source: "skills" | "event" | "stage", successPct: number, physical = 0) =>
    ({
      source,
      successPct,
      durationMs: 0,
      rewards: physical ? { physical } : {},
      losses: {},
    }) as const;

  it("özet: toplam katkı ve katkısı olan kaynaklar", () => {
    const parts = [part("skills", 15), part("stage", 0), part("event", 5)];
    expect(bonusSummary(parts, (p) => p.successPct)).toEqual({
      delta: 20,
      sources: ["skills", "event"],
    });
  });

  it("kazanç: +50+10=60 (Yetenek ağacı)", () => {
    expect(
      formatEquation({
        base: 50,
        delta: 10,
        final: 60,
        labels: ["Yetenek ağacı"],
        prefix: "+",
        finalPrefix: "",
      }),
    ).toBe("+50+10=60 (Yetenek ağacı)");
  });

  it("şans: %65+15=%80 ve kaynaklar artıyla birleşir", () => {
    expect(
      formatEquation({
        base: 65,
        delta: 15,
        final: 80,
        labels: ["Yetenek ağacı", "Günlük event"],
        prefix: "%",
      }),
    ).toBe("%65+15=%80 (Yetenek ağacı + Günlük event)");
  });

  it("kayıp azaltma artı, kaybı artıran bonus eksi; bonus yoksa boş", () => {
    expect(formatEquation({ base: 30, delta: 15, final: 15, labels: ["Dönem"], prefix: "−" })).toBe(
      "−30+15=−15 (Dönem)",
    );
    expect(formatEquation({ base: 30, delta: -5, final: 35, labels: ["Event"], prefix: "−" })).toBe(
      "−30−5=−35 (Event)",
    );
    expect(formatEquation({ base: 30, delta: 0, final: 30, labels: [] })).toBe("");
  });

  it("süre biçimlendirici ve boşluklu yazım", () => {
    expect(
      formatEquation({
        base: 4,
        delta: -1,
        final: 3,
        labels: ["Çocukluk dönemi"],
        spaced: true,
        format: (n) => `${n} sa`,
      }),
    ).toBe("4 sa − 1 sa = 3 sa (Çocukluk dönemi)");
  });
});

describe("progressFraction", () => {
  const run = { startedAt: "2026-10-20T10:00:00.000Z", endsAt: "2026-10-20T14:00:00.000Z" };
  it("kesirli oran verir, 0–1 arasında kalır", () => {
    expect(progressFraction(run, Date.parse("2026-10-20T11:00:00.000Z"))).toBe(0.25);
    expect(progressFraction(run, Date.parse("2026-10-20T09:00:00.000Z"))).toBe(0);
    expect(progressFraction(run, Date.parse("2026-10-20T15:00:00.000Z"))).toBe(1);
  });
});
