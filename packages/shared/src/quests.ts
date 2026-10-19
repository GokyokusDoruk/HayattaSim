// Günlük görevler ve giriş ödülü (game-rules §11, quests-draft.md, Doruk T26).
// İlerlemeyi oyun motoru (`advanceQuest`) sayar; burada yalnızca görevlerin tanımı var.

import type { Difficulty, LifeStage, TaskCategory } from "./game-config.js";

/** Her gün oyuna ilk girişte verilen coin. */
export const LOGIN_REWARD_COINS = 5;
/** Her gün oyuncuya verilen günlük görev sayısı. */
export const DAILY_QUEST_COUNT = 3;
/** Günlük görev ödülü. */
export const DAILY_QUEST_COINS = 5;
/** "Toplam {n} puan kazan" görevinin hedefi (Doruk T27: 100 az; 200 ≈ 5 Kolay ya da 2–3 Orta task). */
export const DAILY_POINTS_QUEST_TARGET = 200;

export type QuestPeriod = "daily" | "weekly" | "seasonal";

/** Görevin neyi saydığı. */
export type QuestMetric =
  /** Başarıyla toplanan task; başarısız task görevi ilerletmez (Doruk, T27). */
  | {
      kind: "taskCollected";
      categories?: TaskCategory[];
      difficulty?: Difficulty;
      /** pure: tek kategorili normal task; mixed: iki kategorili; group: grup taskı. */
      type?: "pure" | "mixed" | "group";
      /** Mutluluk eki (★) olan task. */
      star?: boolean;
    }
  /** Başlatılan task (normal ya da grup); `beforeHour` İstanbul saatiyle o saatten önce. */
  | { kind: "taskStarted"; difficulty?: Difficulty; beforeHour?: number }
  /** Aynı anda çalışan task sayısı hedefe ulaşınca biter. */
  | { kind: "concurrentTasks" }
  /** Gün içinde farklı kategorilerde başlatılan task sayısı. */
  | { kind: "distinctStartedCategories" }
  /** Arka arkaya başarıyla toplanan task sayısı; başarısız toplanan task sayacı sıfırlar. */
  | { kind: "successStreak" }
  /** Başarısız bir task toplandıktan sonra yeni bir task başlatmak. */
  | { kind: "startAfterFailure" }
  /** Seçimli event: seçim yapmak; `risky` riskli seçenek, `succeeded` riskli seçeneği başarmak. */
  | { kind: "personalEvent"; risky?: boolean; succeeded?: boolean }
  /**
   * Taskların (normal ve grup) ve seçimli eventlerin kazandırdığı Mutluluk dışı puanların toplamı;
   * kaybedilen puan düşülmez (Doruk, T27).
   */
  | { kind: "pointsGained" }
  /** Task ve seçimli eventlerden kazanılan mutluluk toplamı. */
  | { kind: "happinessGained" }
  | { kind: "chatMessage" }
  /** Başlayan bir grup taskında olmak (kuran ya da davetli). */
  | { kind: "groupTaskJoined" }
  /** Beceri açmak ya da geliştirmek. */
  | { kind: "skillChanged" }
  /** Bir gruba kimlik puanı yatırmak (her yatırma 1 sayılır). */
  | { kind: "identityInvested" }
  | { kind: "tradeCompleted" };

export interface QuestDefinition {
  id: string;
  period: QuestPeriod;
  /** `{n}` hedef sayıyla doldurulur. */
  title: { tr: string; en: string };
  metric: QuestMetric;
  target: number;
  coins: number;
  /** Yalnızca bu dönemlerde verilir (ör. kimlik görevleri çocuklukta gelmez); yoksa hepsinde. */
  stages?: LifeStage[];
}

const GROWN: LifeStage[] = ["adulthood", "oldAge"];

const daily = (
  id: string,
  title: QuestDefinition["title"],
  metric: QuestMetric,
  target = 1,
  stages?: LifeStage[],
): QuestDefinition => ({
  id: `daily-${id}`,
  period: "daily",
  title,
  metric,
  target,
  coins: DAILY_QUEST_COINS,
  ...(stages ? { stages } : {}),
});

/**
 * Günlük görev havuzu (quests-draft.md G1–G30). Sıralama sayfası, profil ziyareti ve günün
 * eventine bağlı görev (G22–G24) o özellikler gelince eklenecek.
 */
export const DAILY_QUESTS: readonly QuestDefinition[] = [
  daily(
    "physical",
    { tr: "{n} Fiziksel task tamamla", en: "Complete {n} Physical tasks" },
    { kind: "taskCollected", categories: ["physical"] },
    2,
  ),
  daily(
    "mental",
    { tr: "{n} Zihinsel task tamamla", en: "Complete {n} Mental tasks" },
    { kind: "taskCollected", categories: ["mental"] },
    2,
  ),
  daily(
    "financial",
    { tr: "{n} Finansal task tamamla", en: "Complete {n} Financial tasks" },
    { kind: "taskCollected", categories: ["financial"] },
    2,
  ),
  daily(
    "religion",
    { tr: "{n} Din taskı tamamla", en: "Complete {n} Religion task" },
    { kind: "taskCollected", categories: ["religion"] },
    1,
    GROWN,
  ),
  daily(
    "team",
    { tr: "{n} Takım taskı tamamla", en: "Complete {n} Team task" },
    { kind: "taskCollected", categories: ["team"] },
    1,
    GROWN,
  ),
  daily(
    "ideology",
    { tr: "{n} İdeoloji taskı tamamla", en: "Complete {n} Ideology task" },
    { kind: "taskCollected", categories: ["ideology"] },
    1,
    GROWN,
  ),
  daily(
    "succeed",
    { tr: "{n} task başarıyla tamamla", en: "Complete {n} tasks successfully" },
    { kind: "taskCollected" },
    3,
  ),
  daily(
    "start-hard",
    { tr: "{n} Zor task başlat", en: "Start {n} Hard task" },
    { kind: "taskStarted", difficulty: "hard" },
  ),
  daily(
    "succeed-medium",
    { tr: "{n} Orta task başarıyla tamamla", en: "Complete {n} Medium task successfully" },
    { kind: "taskCollected", difficulty: "medium" },
  ),
  daily(
    "succeed-easy",
    { tr: "{n} Kolay task başarıyla tamamla", en: "Complete {n} Easy tasks successfully" },
    { kind: "taskCollected", difficulty: "easy" },
    2,
  ),
  daily(
    "personal-event",
    { tr: "Bugünkü seçimli eventi oyna", en: "Play today's choice event" },
    { kind: "personalEvent" },
  ),
  daily(
    "personal-risky",
    { tr: "Seçimli eventte riskli seçeneği seç", en: "Pick the risky option in a choice event" },
    { kind: "personalEvent", risky: true },
  ),
  daily(
    "mixed",
    { tr: "{n} karma task tamamla", en: "Complete {n} mixed task" },
    { kind: "taskCollected", type: "mixed" },
  ),
  daily(
    "pure",
    { tr: "{n} saf task tamamla", en: "Complete {n} pure task" },
    { kind: "taskCollected", type: "pure" },
  ),
  daily(
    "concurrent",
    { tr: "Aynı anda {n} task çalıştır", en: "Run {n} tasks at the same time" },
    { kind: "concurrentTasks" },
    3,
  ),
  daily(
    "points",
    { tr: "Toplam {n} puan kazan", en: "Earn {n} points in total" },
    { kind: "pointsGained" },
    DAILY_POINTS_QUEST_TARGET,
  ),
  daily(
    "happiness",
    { tr: "Toplam {n} mutluluk kazan", en: "Earn {n} happiness in total" },
    { kind: "happinessGained" },
    20,
  ),
  daily(
    "chat",
    { tr: "Bir arkadaşına mesaj gönder", en: "Send a message to a friend" },
    { kind: "chatMessage" },
  ),
  daily(
    "group-task",
    { tr: "Bir grup taskına katıl", en: "Take part in a group task" },
    { kind: "groupTaskJoined" },
  ),
  daily(
    "skill",
    { tr: "1 beceri aç veya geliştir", en: "Unlock or upgrade 1 skill" },
    { kind: "skillChanged" },
  ),
  daily(
    "invest",
    { tr: "Bir gruba kimlik puanı yatır", en: "Invest identity points in a group" },
    { kind: "identityInvested" },
    1,
    GROWN,
  ),
  daily(
    "star",
    {
      tr: "Mutluluk eki (★) olan {n} task tamamla",
      en: "Complete {n} task with a happiness bonus (★)",
    },
    { kind: "taskCollected", star: true },
  ),
  daily(
    "streak",
    {
      tr: "Arka arkaya {n} taskı başarıyla tamamla",
      en: "Complete {n} tasks successfully in a row",
    },
    { kind: "successStreak" },
    2,
  ),
  daily(
    "categories",
    {
      tr: "Gün içinde {n} farklı kategoride task başlat",
      en: "Start tasks in {n} different categories today",
    },
    { kind: "distinctStartedCategories" },
    3,
  ),
  daily("trade", { tr: "{n} takas yap", en: "Make {n} trade" }, { kind: "tradeCompleted" }),
  daily(
    "after-failure",
    {
      tr: "Bir task başarısız olsa bile 1 task daha başlat",
      en: "Start another task even after one fails",
    },
    { kind: "startAfterFailure" },
  ),
  daily(
    "morning",
    { tr: "Sabah 10:00'dan önce bir task başlat", en: "Start a task before 10:00 in the morning" },
    { kind: "taskStarted", beforeHour: 10 },
  ),
];

/** Kimliğiyle görev tanımı (eski kayıtlar için havuzdan çıkmış olsa da bulunur). */
export function questDefinition(id: string): QuestDefinition | undefined {
  return DAILY_QUESTS.find((q) => q.id === id);
}

/** Görev başlığındaki `{n}` yer tutucusunu hedefle doldurur. */
export function questTitle(def: QuestDefinition): { tr: string; en: string } {
  const fill = (s: string) => s.replace("{n}", String(def.target));
  return { tr: fill(def.title.tr), en: fill(def.title.en) };
}
