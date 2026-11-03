import { describe, expect, it, vi } from "vitest";

// Bu dosya kuralları (bonuslar, birleşim, yuvarlama) 1 kat hızda sınar; GAME_SPEED hızı game-speed.test.ts içindedir.
vi.mock("@hayattasim/shared", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@hayattasim/shared")>()),
  GAME_SPEED: 1,
}));
import type { OwnedSkill } from "./skills.js";
import {
  explainTask,
  isTaskCategoryOpen,
  previewTask,
  rollSucceeded,
  settleOutcome,
  type TaskInput,
  taskOutcome,
} from "./task.js";

const HOUR_MS = 3_600_000;
const MINUTE_MS = 60_000;

function task(overrides: Partial<TaskInput>): TaskInput {
  return {
    difficulty: "medium",
    categories: ["physical"],
    rewards: { physical: 80 },
    stage: "adulthood",
    profession: null,
    skills: [],
    ...overrides,
  };
}

const skill = (branch: OwnedSkill["branch"], upTo: number, upgraded = false): OwnedSkill[] =>
  Array.from({ length: upTo }, (_, i) => ({
    branch,
    level: (i + 1) as OwnedSkill["level"],
    upgraded,
  }));

describe("previewTask — game-rules örnekleri", () => {
  it("bonussuz kolay task: %75, +40 / −20", () => {
    const p = previewTask(
      task({ difficulty: "easy", stage: "childhood", rewards: { physical: 40 } }),
    );
    expect(p.successPct).toBe(75);
    expect(p.rewards).toEqual({ physical: 40 });
    expect(p.losses).toEqual({ physical: 20 });
  });

  it("§7: Kondisyon Yüklenmesi olan yetişkin Beyaz Yaka, 80'lik fiziksel task → 150", () => {
    // Yetişkinlik bonusu fiziksel işe uygulanmaz (T58): 80 × 1,25 × 1,5 = 150.
    const p = previewTask(task({ profession: "WHITE_COLLAR", skills: skill("strength", 2) }));
    expect(p.rewards.physical).toBe(150);
  });

  it("§7: dönem ve meslek kazancı toplanır (T58)", () => {
    // Gençlik fiziksel +%10 ve Beyaz Yaka +%50 toplanır: 80 × 1,6 = 128.
    expect(previewTask(task({ stage: "youth", profession: "WHITE_COLLAR" })).rewards.physical).toBe(
      128,
    );
    expect(previewTask(task({ stage: "youth" })).rewards.physical).toBe(88);
    // Yetişkinlikte fiziksel işe dönem bonusu yok.
    expect(previewTask(task({})).rewards.physical).toBe(80);
  });

  it("§7: Çocuk zihinsel iş %10 hızlı; fiziksel işe uygulanmaz (T58)", () => {
    const mental = previewTask(
      task({ stage: "childhood", categories: ["mental"], rewards: { mental: 80 } }),
    );
    expect(mental.durationMs).toBe(4 * HOUR_MS * 0.9);
    const p = previewTask(task({ stage: "childhood", skills: skill("health", 2) }));
    expect(p.durationMs).toBe(4 * HOUR_MS * 0.9); // yalnız Sağlık S2 (%10)
  });

  it("§6: %25 ve %50 kayıp azaltması çarpılır → kayıp %37,5 (Orta yaş İşçi)", () => {
    const p = previewTask(task({ stage: "middleAge", profession: "WORKER" }));
    // 40 × 0,75 × 0,5 = 15
    expect(p.losses.physical).toBe(15);
  });

  it("§6: azaltmalar çok olsa da kayıp yukarı yuvarlanır ve en az 1'dir", () => {
    const skills = [
      ...skill("charisma", 3, true),
      ...skill("academic", 3, true),
      ...skill("trade", 3, true),
    ];
    // 20 × 0,75 × 0,5 × 0,6 × 0,85 × 0,85 × 0,85 = 2,76… → 3
    const p = previewTask(
      task({
        difficulty: "easy",
        rewards: { physical: 40 },
        stage: "middleAge",
        profession: "WORKER",
        skills,
      }),
    );
    expect(p.losses.physical).toBe(3);
    const tiny = previewTask(
      task({ rewards: { physical: 2 }, stage: "middleAge", profession: "WORKER", skills }),
    );
    expect(tiny.losses.physical).toBe(1);
  });

  it("§6: başarı şansı en fazla %100", () => {
    const skills = [...skill("strength", 3, true), ...skill("health", 3, true)];
    const p = previewTask(task({ difficulty: "easy", rewards: { physical: 40 }, skills }));
    expect(p.successPct).toBe(100);
    expect(previewTask(task({ skills: skill("strength", 3) })).successPct).toBe(55);
  });

  it("T48: karma task — şans ve kazanç yalnız ana kategorinin becerilerinden gelir", () => {
    const skills = [...skill("faith", 1), ...skill("strength", 2)];
    const rewards = { physical: 40, religion: 40, happiness: 20 };
    // Ana kategori Din: Güç (fiziksel) becerileri etkilemez. Şans 40 + 5; kazanç dönem bonusuz.
    const religionMain = previewTask(
      task({ categories: ["religion", "physical"], rewards, skills }),
    );
    expect(religionMain.successPct).toBe(40 + 5);
    expect(religionMain.rewards).toEqual({ physical: 40, religion: 40, happiness: 20 });
    // Ana kategori Fiziksel: Güç S2 (+10 şans, +%25 kazanç) ikinci kategorinin puanını da artırır.
    const physicalMain = previewTask(
      task({ categories: ["physical", "religion"], rewards, skills }),
    );
    expect(physicalMain.successPct).toBe(40 + 10);
    // 40 × 1,25 = 50 (iki kategori de); Mutluluk 20 × 1,25 = 25.
    expect(physicalMain.rewards).toEqual({ physical: 50, religion: 50, happiness: 25 });
    expect(physicalMain.losses).toEqual({ physical: 20, religion: 20, happiness: 10 });
  });

  it("T48: süre yalnız ana kategorinin hızından ve 'tüm tasklar' hızından gelir", () => {
    const other = (n: 2 | 3) =>
      previewTask(task({ categories: ["religion", "physical"], skills: skill("health", n) }));
    expect(other(2).durationMs).toBe(4 * HOUR_MS);
    expect(other(3).durationMs).toBe(4 * HOUR_MS * 0.9); // yalnız "tüm tasklar" hızı (%10)
    const main = (n: 2 | 3) =>
      previewTask(task({ categories: ["physical", "religion"], skills: skill("health", n) }));
    expect(main(2).durationMs).toBe(4 * HOUR_MS * 0.9);
    expect(main(3).durationMs).toBe(4 * HOUR_MS * 0.8); // kategori %10 + tüm tasklar %10 (hızlar toplanır)
  });

  it("T48: 'tüm tasklarda kazanç' her puana uygulanır, ikinci kategorinin kazanç becerisi uygulanmaz", () => {
    const p = previewTask(
      task({
        categories: ["mental", "financial"],
        rewards: { mental: 40, financial: 40 },
        skills: [...skill("economy", 3)],
      }),
    );
    // Ana kategori Zihinsel: ekonomi (finansal) kategori kazancı etkisiz, "tüm tasklar" +%10 geçerli.
    // Her puan: 40 × 1,10 = 44 (yetişkinlik bonusu finansal ana kategoriye uygulanır, burada mental).
    expect(p.rewards).toEqual({ mental: 44, financial: 44 });
  });

  it("kazanç küsüratlıysa en yakın tama yuvarlanır (48,3 → 48)", () => {
    const p = previewTask(task({ rewards: { physical: 20 }, skills: skill("strength", 3, true) }));
    // 20 × 1,40 × 1,15 = 32,2 → 32 (kategori ve tüm tasklar kazancı çarpılır, T50)
    expect(p.rewards.physical).toBe(32);
  });

  it("grup tasklarında da dönem ve meslek bonusu var, %50 grup kazancı yok (T55)", () => {
    const p = previewTask(task({ stage: "youth", profession: "WHITE_COLLAR", kind: "group" }));
    // 80 × (1 + 0,1 dönem + 0,5 meslek) = 128; kayıp değişmez.
    expect(p.rewards.physical).toBe(128);
    expect(p.losses).toEqual(previewTask(task({})).losses);
  });

  it("Sanatçı yetişkin: normal tasklar %10 hızlı", () => {
    const p = previewTask(task({ profession: "ARTIST" }));
    expect(p.durationMs).toBe(216 * MINUTE_MS);
  });

  it("çocuklukta Dini, Fanatizm ve İdeolojik tasklar kapalı", () => {
    expect(isTaskCategoryOpen("childhood", "religion")).toBe(false);
    expect(isTaskCategoryOpen("childhood", "physical")).toBe(true);
    expect(isTaskCategoryOpen("adulthood", "team")).toBe(true);
    expect(() =>
      previewTask(
        task({ stage: "childhood", categories: ["ideology"], rewards: { ideology: 80 } }),
      ),
    ).toThrow(RangeError);
  });

  it("kazancı artıran bonuslar mutluluk kazancını da artırır, kaybı değil (T25)", () => {
    const happy = { rewards: { physical: 80, happiness: 20 } };
    // Yaşlılık +%25: 20 → 25.
    expect(previewTask(task({ ...happy, stage: "oldAge" })).rewards.happiness).toBe(25);
    // Güç S2 (+%25 Fiziksel kazanç): 20 × 1,25 = 25.
    expect(previewTask(task({ ...happy, skills: skill("strength", 2) })).rewards.happiness).toBe(
      25,
    );
    // Beyaz Yaka normal taskta +%50: 20 × 1,5 = 30; grup taskında da aynı, grup +%50 yok.
    expect(previewTask(task({ ...happy, profession: "WHITE_COLLAR" })).rewards.happiness).toBe(30);
    const group = previewTask(task({ ...happy, profession: "WHITE_COLLAR", kind: "group" }));
    expect(group.rewards.happiness).toBe(30);
    expect(group.losses.happiness).toBe(10);
  });
});

describe("zar ve sonuç", () => {
  it("%100 her zaman, %0 hiçbir zaman başarılı", () => {
    expect(rollSucceeded(100, 0.999999)).toBe(true);
    expect(rollSucceeded(0, 0)).toBe(false);
    expect(rollSucceeded(50, 0.49)).toBe(true);
    expect(rollSucceeded(50, 0.5)).toBe(false);
    expect(() => rollSucceeded(50, 1)).toThrow(RangeError);
  });

  it("§8 örneği: başarısız task 20 Fiziksel ve 20 Din kaybettirir", () => {
    const p = previewTask(
      task({
        difficulty: "easy",
        categories: ["physical", "religion"],
        rewards: { physical: 40, religion: 40 },
      }),
    );
    expect(taskOutcome(p, false)).toEqual({ physical: -20, religion: -20 });
    expect(taskOutcome(p, true)).toEqual({ physical: 40, religion: 40 });
  });

  it("kayıp bakiyeden fazlaysa bakiye kadar düşülür, kazanç olduğu gibi eklenir", () => {
    expect(
      settleOutcome(
        { physical: -20, religion: -20, happiness: -5 },
        { physical: 15, religion: 40 },
      ),
    ).toEqual({ physical: -15, religion: -20 });
    expect(settleOutcome({ physical: 60, happiness: 10 }, {})).toEqual({
      physical: 60,
      happiness: 10,
    });
  });
});

describe("explainTask — bonusların kaynağa göre dökümü (T47)", () => {
  const effects = [{ scope: "physical", stat: "gain", pct: 10 }] as const;
  const full = task({
    difficulty: "easy",
    rewards: { physical: 40, happiness: 10 },
    stage: "youth",
    profession: "WHITE_COLLAR",
    skills: [...skill("strength", 1)],
    dailyEffects: [...effects, { scope: "all", stat: "chance", pct: 5 }],
  });

  it("temel + kaynak farkları = gerçek sonuç (başarı, süre, kazanç, kayıp)", () => {
    const { base, parts } = explainTask(full);
    const final = previewTask(full);
    const sum = (pick: (p: (typeof parts)[number]) => number) =>
      parts.reduce((total, p) => total + pick(p), 0);
    expect(base.successPct + sum((p) => p.successPct)).toBe(final.successPct);
    expect(base.durationMs + sum((p) => p.durationMs)).toBe(final.durationMs);
    for (const key of ["physical", "happiness"] as const) {
      expect((base.rewards[key] ?? 0) + sum((p) => p.rewards[key] ?? 0)).toBe(final.rewards[key]);
      expect((base.losses[key] ?? 0) + sum((p) => p.losses[key] ?? 0)).toBe(final.losses[key]);
    }
  });

  it("şans yetenek ve eventten; kazanç dönem, meslek ve eventten gelir", () => {
    const { base, parts } = explainTask(full);
    expect(base.successPct).toBe(75);
    const bySource = Object.fromEntries(parts.map((p) => [p.source, p]));
    expect(bySource.skills?.successPct).toBeGreaterThan(0);
    expect(bySource.event?.successPct).toBe(5);
    expect(bySource.stage?.rewards.physical).toBeGreaterThan(0);
    expect(bySource.profession?.rewards.physical).toBeGreaterThan(0);
    expect(bySource.event?.rewards.physical).toBeGreaterThan(0);
    expect(bySource.group).toBeUndefined();
  });

  it("bonussuz taskta döküm boş", () => {
    const { base, parts } = explainTask(task({ stage: "adulthood", rewards: { physical: 40 } }));
    expect(parts).toEqual([]);
    expect(base.rewards.physical).toBe(40);
  });

  it("nadir taskta da yetenek kaynağı vardır (T51)", () => {
    const { parts } = explainTask({ ...full, rarity: "rare" });
    expect(parts.map((p) => p.source)).toContain("skills");
  });
});

describe("aksesuar bonusu (Doruk, 2026-10-29)", () => {
  it("yalnız ana kategorinin başarı oranını artırır; %100'ü geçmez", () => {
    const base = previewTask(task({})).successPct;
    expect(previewTask(task({ accessorySuccess: { physical: 3 } })).successPct).toBe(base + 3);
    expect(previewTask(task({ accessorySuccess: { mental: 3 } })).successPct).toBe(base);
    expect(previewTask(task({ accessorySuccess: { physical: 99 } })).successPct).toBe(100);
  });

  it("süreyi, kazancı ve kaybı değiştirmez", () => {
    const plain = previewTask(task({}));
    const worn = previewTask(task({ accessorySuccess: { physical: 3 } }));
    expect(worn.durationMs).toBe(plain.durationMs);
    expect(worn.rewards).toEqual(plain.rewards);
    expect(worn.losses).toEqual(plain.losses);
  });

  it("dökümde ayrı 'accessories' kaynağı olarak görünür ve toplam tutar", () => {
    const input = task({ accessorySuccess: { physical: 2 } });
    const { base, parts } = explainTask(input);
    const accessories = parts.find((p) => p.source === "accessories");
    expect(accessories?.successPct).toBe(2);
    expect(base.successPct + parts.reduce((s, p) => s + p.successPct, 0)).toBe(
      previewTask(input).successPct,
    );
  });
});
