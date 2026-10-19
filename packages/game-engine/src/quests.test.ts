import {
  DAILY_QUESTS,
  SEASONAL_QUEST_COINS,
  SEASONAL_QUESTS,
  WEEKLY_QUESTS,
  type QuestDefinition,
  questDefinition,
  questTitle,
} from "@hayattasim/shared";
import { describe, expect, it } from "vitest";
import {
  advanceQuest,
  pickQuests,
  pickSeasonalQuests,
  type QuestEvent,
  type QuestProgress,
} from "./quests.js";

const quest = (id: string) => questDefinition(`daily-${id}`) as QuestDefinition;
const weekly = (id: string) => questDefinition(`weekly-${id}`) as QuestDefinition;
const seasonal = (id: string) => questDefinition(`seasonal-${id}`) as QuestDefinition;
const fresh: QuestProgress = { progress: 0, state: {} };

const collected = (over: Partial<Extract<QuestEvent, { kind: "taskCollected" }>> = {}) =>
  ({
    kind: "taskCollected",
    categories: ["physical"],
    difficulty: "easy",
    group: false,
    star: false,
    succeeded: true,
    day: "2026-10-19",
    harmony: null,
    ...over,
  }) as const;
const skill = (over: Partial<Extract<QuestEvent, { kind: "skillChanged" }>> = {}) =>
  ({ kind: "skillChanged", branch: "strength", level: 1, upgrade: false, ...over }) as const;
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

describe("haftalık ve sezonluk görev havuzları", () => {
  it("18 haftalık görev (20–40 coin), 18 sezonluk görev; seçilen 8 sezonluk görev 400 coin", () => {
    expect(WEEKLY_QUESTS).toHaveLength(18);
    expect(
      WEEKLY_QUESTS.every((q) => q.period === "weekly" && q.coins >= 20 && q.coins <= 40),
    ).toBe(true);
    expect(SEASONAL_QUESTS).toHaveLength(18);
    const ids = [...WEEKLY_QUESTS, ...SEASONAL_QUESTS].map((q) => q.id);
    expect(new Set(ids).size).toBe(ids.length);
    const all = (n: number) => n - 1;
    for (const random of [() => 0, all]) {
      const picked = pickSeasonalQuests(SEASONAL_QUESTS, SEASONAL_QUEST_COINS, random);
      expect(picked).toHaveLength(8);
      expect(picked.reduce((sum, q) => sum + q.coins, 0)).toBe(400);
      expect(new Set(picked.map((q) => q.id)).size).toBe(8);
    }
    const child = pickQuests(WEEKLY_QUESTS, "childhood", 30, () => 0);
    expect(child.map((q) => q.id)).not.toContain("weekly-all-categories");
    expect(child).toHaveLength(15);
  });

  it("farklı kategoriler ve karma ikililer yalnızca başarılı taskla sayılır", () => {
    const def = weekly("all-categories");
    const p = run(
      def,
      collected(),
      collected(),
      collected({ categories: ["mental", "religion"] }),
      collected({ categories: ["team"], succeeded: false }),
    );
    expect(p.progress).toBe(3);
    const combos = seasonal("mixed-combos");
    expect(
      run(
        combos,
        collected({ categories: ["mental", "religion"] }),
        collected({ categories: ["religion", "mental"] }),
        collected({ categories: ["physical", "team"] }),
        collected({ categories: ["physical"] }),
      ).progress,
    ).toBe(2);
  });

  it("bir günde 3 Zor task: gün değişince sayaç baştan başlar", () => {
    const def = seasonal("hard-day");
    const hard = (day: string) => collected({ difficulty: "hard", day });
    expect(run(def, hard("2026-10-19"), hard("2026-10-19"), hard("2026-10-20")).progress).toBe(1);
    expect(
      run(def, hard("2026-10-19"), hard("2026-10-20"), hard("2026-10-20"), hard("2026-10-20"))
        .progress,
    ).toBe(3);
  });

  it("uyum, beceri, kimlik puanı, dönem, arkadaş ve günlüklerin hepsi", () => {
    const harmony = seasonal("harmony");
    expect(run(harmony, collected({ group: true, harmony: 75 })).progress).toBe(0);
    expect(run(harmony, collected({ group: true, harmony: 80 })).progress).toBe(1);
    expect(run(seasonal("skill-s3"), skill({ level: 2 })).progress).toBe(0);
    expect(run(seasonal("skill-s3"), skill({ level: 3 })).progress).toBe(1);
    expect(run(seasonal("skill-s3"), skill({ level: 3, upgrade: true })).progress).toBe(0);
    expect(run(seasonal("upgrade"), skill({ upgrade: true })).progress).toBe(1);
    const branches = seasonal("branches");
    expect(
      run(branches, skill(), skill(), skill({ branch: "faith" }), skill({ level: 2 })).progress,
    ).toBe(2);
    expect(run(weekly("skills"), skill(), skill({ upgrade: true })).progress).toBe(2);
    const invest = { kind: "identityInvested", amount: 300 } as const;
    expect(run(weekly("invest"), invest, invest).progress).toBe(500);
    const old = seasonal("old-age");
    expect(run(old, { kind: "stageReached", stage: "adulthood" }).progress).toBe(0);
    expect(run(old, { kind: "stageReached", stage: "oldAge" }).progress).toBe(1);
    const friends = (n: number) => ({ kind: "friendAdded", friends: n }) as const;
    expect(run(seasonal("friends"), friends(2), friends(4)).progress).toBe(4);
    const now = { kind: "friendsNow", friends: 4 } as const;
    expect(run(seasonal("friends"), now).progress).toBe(4);
    expect(run(weekly("friend"), now).progress).toBe(0);
    expect(run(weekly("friend"), friends(1)).progress).toBe(1);
    const done = { kind: "dailyQuestsDone" } as const;
    expect(run(weekly("daily-all"), done, done).progress).toBe(2);
    expect(run(weekly("points"), { kind: "pointsCollected", points: 900, happiness: 0 })).toEqual({
      progress: 900,
      state: {},
    });
  });
});
