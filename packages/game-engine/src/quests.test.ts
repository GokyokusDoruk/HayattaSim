import {
  DAILY_QUESTS,
  type QuestDefinition,
  questDefinition,
  questTitle,
} from "@hayattasim/shared";
import { describe, expect, it } from "vitest";
import { advanceQuest, pickQuests, type QuestEvent, type QuestProgress } from "./quests.js";

const quest = (id: string) => questDefinition(`daily-${id}`) as QuestDefinition;
const fresh: QuestProgress = { progress: 0, state: {} };

const collected = (over: Partial<Extract<QuestEvent, { kind: "taskCollected" }>> = {}) =>
  ({
    kind: "taskCollected",
    categories: ["physical"],
    difficulty: "easy",
    group: false,
    star: false,
    succeeded: true,
    ...over,
  }) as const;
const started = (over: Partial<Extract<QuestEvent, { kind: "taskStarted" }>> = {}) =>
  ({
    kind: "taskStarted",
    categories: ["physical"],
    difficulty: "easy",
    running: 1,
    hour: 12,
    ...over,
  }) as const;

/** Olayları sırayla uygular. */
const run = (def: QuestDefinition, ...events: QuestEvent[]) =>
  events.reduce((p, e) => advanceQuest(def, p, e), fresh);

describe("günlük görev havuzu", () => {
  it("27 görev, hepsi 5 coin, kimlikler benzersiz, başlıkta {n} hedefle dolar", () => {
    expect(DAILY_QUESTS).toHaveLength(27);
    expect(new Set(DAILY_QUESTS.map((q) => q.id)).size).toBe(27);
    expect(DAILY_QUESTS.every((q) => q.coins === 5 && q.period === "daily")).toBe(true);
    expect(questTitle(quest("physical"))).toEqual({
      tr: "2 Fiziksel task tamamla",
      en: "Complete 2 Physical tasks",
    });
  });

  it("çocuklukta kimlik görevleri gelmez; 3 farklı görev seçilir", () => {
    const all = (n: number) => n - 1; // hep sondakini seçen zar
    const child = pickQuests(DAILY_QUESTS, "childhood", 30, () => 0);
    expect(child.map((q) => q.id)).not.toContain("daily-religion");
    expect(child).toHaveLength(23);
    const picked = pickQuests(DAILY_QUESTS, "adulthood", 3, all);
    expect(new Set(picked.map((q) => q.id)).size).toBe(3);
  });
});

describe("advanceQuest", () => {
  it("kategori görevi: yalnızca başarılı task sayılır, başka kategori sayılmaz", () => {
    const def = quest("physical");
    expect(run(def, collected({ succeeded: false })).progress).toBe(0);
    expect(run(quest("star"), collected({ star: true, succeeded: false })).progress).toBe(0);
    expect(run(def, collected({ categories: ["mental"] })).progress).toBe(0);
    // Karma Fiziksel + Din taskı da Fiziksel sayılır; sayaç hedefi geçmez.
    expect(
      run(def, collected(), collected({ categories: ["religion", "physical"] }), collected())
        .progress,
    ).toBe(2);
  });

  it("başarı, zorluk, karma/saf ve ★ süzgeçleri", () => {
    expect(run(quest("succeed"), collected(), collected({ succeeded: false })).progress).toBe(1);
    expect(run(quest("succeed-medium"), collected()).progress).toBe(0);
    expect(run(quest("succeed-medium"), collected({ difficulty: "medium" })).progress).toBe(1);
    const mixed = collected({ categories: ["mental", "financial"] });
    expect(run(quest("mixed"), mixed).progress).toBe(1);
    expect(run(quest("pure"), mixed).progress).toBe(0);
    expect(run(quest("pure"), collected({ group: true })).progress).toBe(0);
    expect(run(quest("star"), collected(), collected({ star: true })).progress).toBe(1);
  });

  it("başlatma görevleri: Zor task, sabah 10'dan önce, aynı anda 3 task, 3 farklı kategori", () => {
    expect(run(quest("start-hard"), started({ difficulty: "hard" })).progress).toBe(1);
    expect(run(quest("morning"), started({ hour: 10 })).progress).toBe(0);
    expect(run(quest("morning"), started({ hour: 9 })).progress).toBe(1);
    expect(
      run(quest("concurrent"), started({ running: 2 }), started({ running: 3 })).progress,
    ).toBe(3);
    const cats = run(
      quest("categories"),
      started(),
      started(),
      started({ categories: ["mental", "financial"] }),
    );
    expect(cats).toEqual({
      progress: 3,
      state: { categories: ["financial", "mental", "physical"] },
    });
  });

  it("arka arkaya başarı: başarısız toplanan task sayacı sıfırlar", () => {
    const def = quest("streak");
    expect(run(def, collected(), collected({ succeeded: false }), collected()).progress).toBe(1);
    expect(run(def, collected({ succeeded: false }), collected(), collected()).progress).toBe(2);
  });

  it("başarısızlıktan sonra task başlatmak", () => {
    const def = quest("after-failure");
    expect(run(def, started()).progress).toBe(0);
    expect(run(def, collected({ succeeded: false }), started()).progress).toBe(1);
  });

  it("seçimli event, puan ve mutluluk toplamı, sosyal görevler", () => {
    const safe = { kind: "personalEvent", risky: false, succeeded: null } as const;
    expect(run(quest("personal-event"), safe).progress).toBe(1);
    expect(run(quest("personal-risky"), safe).progress).toBe(0);
    expect(
      run(quest("personal-risky"), { kind: "personalEvent", risky: true, succeeded: false })
        .progress,
    ).toBe(1);
    const points = { kind: "pointsCollected", points: 60, happiness: 15 } as const;
    expect(run(quest("points"), points, points).progress).toBe(120);
    expect(run(quest("points"), points, points, points, points)).toMatchObject({ progress: 200 });
    expect(run(quest("happiness"), points).progress).toBe(15);
    expect(run(quest("trade"), { kind: "tradeCompleted" }).progress).toBe(1);
    expect(run(quest("trade"), { kind: "chatMessage" }).progress).toBe(0);
  });
});
