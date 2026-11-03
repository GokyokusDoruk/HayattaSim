import { describe, expect, it, vi } from "vitest";

// Bu dosya kuralları (bonuslar, birleşim, yuvarlama) 1 kat hızda sınar; GAME_SPEED hızı game-speed.test.ts içindedir.
vi.mock("@hayattasim/shared", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@hayattasim/shared")>()),
  GAME_SPEED: 1,
}));
import { DAILY_EVENT_WEIGHTS, pickDailyEvent } from "./daily-event.js";
import { previewTask, type TaskInput } from "./task.js";

const MINUTE_MS = 60_000;

const pool = [
  { id: "s1", size: "small" },
  { id: "s2", size: "small" },
  { id: "m1", size: "medium" },
  { id: "l1", size: "large" },
] as const;

/** Sırayla verilen sayıları dönen sahte zar. */
const dice = (...values: number[]) => {
  const queue = [...values];
  return (n: number) => {
    const v = queue.shift();
    if (v === undefined || v >= n) throw new Error(`beklenmeyen zar: ${v} / ${n}`);
    return v;
  };
};

describe("pickDailyEvent", () => {
  it("ağırlık 100 bilet: 0–59 küçük, 60–94 orta, 95–99 büyük", () => {
    expect(DAILY_EVENT_WEIGHTS.small + DAILY_EVENT_WEIGHTS.medium + DAILY_EVENT_WEIGHTS.large).toBe(
      100,
    );
    expect(pickDailyEvent(pool, new Set(), dice(59, 1)).id).toBe("s2");
    expect(pickDailyEvent(pool, new Set(), dice(60, 0)).id).toBe("m1");
    expect(pickDailyEvent(pool, new Set(), dice(94, 0)).id).toBe("m1");
    expect(pickDailyEvent(pool, new Set(), dice(95, 0)).id).toBe("l1");
  });

  it("sezonda çıkmış event yine çıkmaz", () => {
    expect(pickDailyEvent(pool, new Set(["s1"]), dice(0, 0)).id).toBe("s2");
  });

  it("bir boyut tükenince ağırlık kalanlara dağılır (orta + büyük = 40 bilet)", () => {
    const used = new Set(["s1", "s2"]);
    expect(pickDailyEvent(pool, used, dice(34, 0)).id).toBe("m1");
    expect(pickDailyEvent(pool, used, dice(35, 0)).id).toBe("l1");
  });

  it("hepsi çıktıysa tüm havuzdan seçilir", () => {
    const used = new Set(pool.map((e) => e.id));
    expect(pickDailyEvent(pool, used, dice(0, 0)).id).toBe("s1");
  });

  it("gerçek zarla binlerce günde oranlar ağırlığa yakın", () => {
    const big = [
      ...Array.from({ length: 45 }, (_, i) => ({ id: `s${i}`, size: "small" as const })),
      ...Array.from({ length: 45 }, (_, i) => ({ id: `m${i}`, size: "medium" as const })),
      ...Array.from({ length: 10 }, (_, i) => ({ id: `l${i}`, size: "large" as const })),
    ];
    const counts = { small: 0, medium: 0, large: 0 };
    for (let i = 0; i < 20_000; i++) {
      counts[pickDailyEvent(big, new Set(), (n) => Math.floor(Math.random() * n)).size]++;
    }
    expect(counts.small / 20_000).toBeCloseTo(0.6, 1);
    expect(counts.medium / 20_000).toBeCloseTo(0.35, 1);
    expect(counts.large / 20_000).toBeCloseTo(0.05, 1);
  });
});

function task(overrides: Partial<TaskInput>): TaskInput {
  return {
    difficulty: "easy",
    categories: ["physical"],
    rewards: { physical: 40 },
    stage: "childhood",
    profession: null,
    skills: [],
    ...overrides,
  };
}

describe("previewTask — günün eventi", () => {
  const plain = previewTask(task({}));

  it("eventsiz kart değişmez", () => {
    expect(previewTask(task({ dailyEffects: [] }))).toEqual(plain);
  });

  it("Güneşli Pazar: Fiziksel şans +5 puan (%75 → %80); başka kategoriye etkisi yok", () => {
    const effects = [{ scope: "physical", stat: "chance", pct: 5 }] as const;
    expect(previewTask(task({ dailyEffects: effects })).successPct).toBe(plain.successPct + 5);
    const mental = task({ categories: ["mental"], rewards: { mental: 40 } });
    expect(previewTask({ ...mental, dailyEffects: effects })).toEqual(previewTask(mental));
  });

  it("şans 0–100 arasında kalır", () => {
    const up = [{ scope: "all", stat: "chance", pct: 50 }] as const;
    const down = [{ scope: "all", stat: "chance", pct: -50 }] as const;
    expect(previewTask(task({ difficulty: "easy", dailyEffects: up })).successPct).toBe(100);
    expect(previewTask(task({ difficulty: "hard", dailyEffects: down })).successPct).toBe(0);
  });

  it("süre: Fiziksel +%10 yalnız ana kategorisi Fiziksel olan taskı etkiler (T48)", () => {
    const effects = [{ scope: "physical", stat: "duration", pct: 10 }] as const;
    // Çocukluk bonusu yalnız zihinsel işi hızlandırır; fiziksel: 2 saat = 120 dk; × 1,10 = 132 dk.
    expect(plain.durationMs).toBe(120 * MINUTE_MS);
    expect(previewTask(task({ dailyEffects: effects })).durationMs).toBe(132 * MINUTE_MS);
    const mixed = task({
      categories: ["mental", "physical"],
      rewards: { mental: 40, physical: 40 },
    });
    // Ana kategori Zihinsel: Fiziksel süre etkisi uygulanmaz; Zihni Açık %10 hızlandırır (108 dk).
    expect(previewTask({ ...mixed, dailyEffects: effects }).durationMs).toBe(108 * MINUTE_MS);
    // Ana kategori Fiziksel (karma): tam %10 uygulanır, yarısı değil.
    const physicalMain = { ...mixed, categories: ["physical", "mental"] } as const;
    expect(previewTask({ ...physicalMain, dailyEffects: effects }).durationMs).toBe(
      132 * MINUTE_MS,
    );
  });

  it("kazanç ve kayıp yalnızca kendi kategorisinin puanına; mutluluğa ortalamayla", () => {
    const mixed = task({
      categories: ["mental", "financial"],
      rewards: { mental: 40, financial: 40, happiness: 20 },
    });
    const base = previewTask(mixed);
    const p = previewTask({
      ...mixed,
      dailyEffects: [
        { scope: "financial", stat: "gain", pct: 25 },
        { scope: "financial", stat: "loss", pct: 25 },
      ],
    });
    expect(p.rewards).toEqual({
      ...base.rewards,
      financial: Math.round((base.rewards.financial ?? 0) * 1.25),
      // Mutluluk: Zihni Açık ×1,1 ve karma taskta (0 + 25) / 2 = %12,5 → 20 × 1,1 × 1,125 = 24,75 → 25.
      happiness: 25,
    });
    expect(p.losses).toEqual({
      ...base.losses,
      financial: Math.ceil((base.losses.financial ?? 0) * 1.25),
    });
  });

  it("Altın Çağ: tüm tasklarda kazanç +%25 her kısma", () => {
    const mixed = task({
      stage: "adulthood",
      categories: ["physical", "religion"],
      rewards: { physical: 40, religion: 40 },
    });
    const base = previewTask(mixed);
    const p = previewTask({ ...mixed, dailyEffects: [{ scope: "all", stat: "gain", pct: 25 }] });
    expect(p.rewards).toEqual({ physical: 50, religion: 50 });
    expect(base.rewards).toEqual({ physical: 40, religion: 40 });
  });

  it("Mutluluk Günü: tüm tasklarda mutluluk kazancı +%25; mutluluk vermeyen taska etkisi yok", () => {
    const effects = [{ scope: "all", stat: "happiness", pct: 25 }] as const;
    const happy = task({ rewards: { physical: 40, happiness: 20 } });
    const p = previewTask({ ...happy, dailyEffects: effects });
    expect(p.rewards).toEqual({ ...previewTask(happy).rewards, happiness: 25 });
    expect(p.losses).toEqual(previewTask(happy).losses);
    expect(previewTask(task({ dailyEffects: effects }))).toEqual(plain);
  });

  it("kategoriye özel mutluluk etkisi yalnızca o kategorideki tasklara, karma taskta bir kez", () => {
    const effects = [{ scope: "team", stat: "happiness", pct: 50 }] as const;
    const mixed = task({
      stage: "adulthood",
      categories: ["team", "physical"],
      rewards: { team: 20, physical: 20, happiness: 20 },
    });
    // Yetişkinlik bonusu takım işine uygulanmaz: 20 × 1,5 (event) = 30.
    expect(previewTask({ ...mixed, dailyEffects: effects }).rewards.happiness).toBe(30);
    const physical = task({ rewards: { physical: 40, happiness: 20 } });
    expect(previewTask({ ...physical, dailyEffects: effects }).rewards.happiness).toBe(20);
  });

  it("grup etkisi yalnızca grup tasklarına", () => {
    const effects = [{ scope: "group", stat: "chance", pct: 10 }] as const;
    expect(previewTask(task({ dailyEffects: effects })).successPct).toBe(plain.successPct);
    expect(previewTask(task({ kind: "group", dailyEffects: effects })).successPct).toBe(
      plain.successPct + 10,
    );
  });

  it("grup taskına kategoriye özel eventler de, tüm tasklar etkisi de uygulanır (T55)", () => {
    const team = [{ scope: "physical", stat: "gain", pct: 50 }] as const;
    const all = [{ scope: "all", stat: "duration", pct: -10 }] as const;
    const group = previewTask(task({ kind: "group" }));
    expect(
      previewTask(task({ kind: "group", dailyEffects: team })).rewards.physical,
    ).toBeGreaterThan(group.rewards.physical ?? 0);
    expect(previewTask(task({ kind: "group", dailyEffects: all })).durationMs).toBeLessThan(
      group.durationMs,
    );
  });

  it("Ulusal Tatil (tüm tasklarda süre −%10) dönem hızının üstüne çarpılır", () => {
    const p = previewTask(task({ dailyEffects: [{ scope: "all", stat: "duration", pct: -10 }] }));
    // 120 dk × 0,9 = 108 dk (fiziksel işe çocukluk bonusu yok).
    expect(p.durationMs).toBe(108 * MINUTE_MS);
  });
});
