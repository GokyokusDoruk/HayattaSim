// Günlük, haftalık ve sezonluk görevler ve giriş ödülü (game-rules §11, quests-draft.md, Doruk T26).
// İlerlemeyi oyun motoru (`advanceQuest`) sayar; burada yalnızca görevlerin tanımı var.

import type { Difficulty, LifeStage, SkillLevel, TaskCategory } from "./game-config.js";

/** Her gün oyuna ilk girişte verilen coin. */
export const LOGIN_REWARD_COINS = 5;
/** Her gün oyuncuya verilen günlük görev sayısı. */
export const DAILY_QUEST_COUNT = 3;
/** Günlük görev ödülü. */
export const DAILY_QUEST_COINS = 5;
/** "Toplam {n} puan kazan" görevinin hedefi (Doruk T27: 100 az; 200 ≈ 5 Kolay ya da 2–3 Orta task). */
export const DAILY_POINTS_QUEST_TARGET = 200;
/** "Bu hafta toplam {n} puan kazan" hedefi: günlük 200 × 7 (Doruk T27'ye göre taslaktaki 800 artırıldı). */
export const WEEKLY_POINTS_QUEST_TARGET = 1400;
/** Her pazartesi verilen haftalık görev sayısı. */
export const WEEKLY_QUEST_COUNT = 3;
/** Haftalık görev ödülleri zorluğa göre: kolay 25, orta 50, zor 75 coin (Doruk, T29). */
export const WEEKLY_QUEST_COINS = { easy: 25, medium: 50, hard: 75 } as const;
/** Sezon başında havuzdan rastgele seçilen sezonluk görev sayısı (Doruk, T29). */
export const SEASONAL_QUEST_COUNT = 5;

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
      /** Hepsi aynı oyun gününde: gün değişince sayaç yeniden başlar. */
      sameDay?: boolean;
      /** Grup taskında uyum en az bu yüzde. */
      minHarmony?: number;
    }
  /** Başarıyla toplanan tasklardaki farklı kategori sayısı. */
  | { kind: "distinctCollectedCategories" }
  /** Başarıyla toplanan karma tasklardaki farklı kategori ikilisi sayısı (ör. Fiziksel + Din). */
  | { kind: "distinctMixedCombos" }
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
  /** Gruplara yatırılan kimlik puanı toplamı. */
  | { kind: "identityPoints" }
  | { kind: "tradeCompleted" }
  /** Bir dalda bu seviyeyi açmak. */
  | { kind: "skillLevel"; level: SkillLevel }
  /** Farklı dallarda S1 açmak. */
  | { kind: "distinctSkillBranches" }
  /** Bir beceriyi geliştirmek (Kaslı → Daha Kaslı). */
  | { kind: "skillUpgraded" }
  | { kind: "professionChosen" }
  /** Bu yaşam dönemine ulaşmak. */
  | { kind: "stageReached"; stage: LifeStage }
  /** Yeni bir arkadaş eklemek (isteği kabul eden de gönderen de sayılır). */
  | { kind: "friendAdded" }
  /** Bir günün günlük görevlerinin hepsini bitirmek (her gün 1 sayılır). */
  | { kind: "dailyQuestsDone" };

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

const GROWN: LifeStage[] = ["youth", "adulthood", "middleAge", "oldAge"];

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

const weekly = (
  id: string,
  title: QuestDefinition["title"],
  metric: QuestMetric,
  target: number,
  coins: number,
  stages?: LifeStage[],
): QuestDefinition => ({
  id: `weekly-${id}`,
  period: "weekly",
  title,
  metric,
  target,
  coins,
  ...(stages ? { stages } : {}),
});

/**
 * Haftalık görev havuzu (quests-draft.md H1–H20); her pazartesi rastgele 3 görev. Ödül zorluğa göre
 * 25, 50 ya da 75 coin (taslaktaki 20 / 30 / 40). "3 farklı arkadaşla grup
 * taskı" (H17) ve haftalık sıralama (H18) o özellikler gelince eklenecek.
 */
export const WEEKLY_QUESTS: readonly QuestDefinition[] = [
  weekly(
    "succeed",
    { tr: "Bu hafta {n} task başarıyla tamamla", en: "Complete {n} tasks successfully this week" },
    { kind: "taskCollected" },
    15,
    WEEKLY_QUEST_COINS.medium,
  ),
  weekly(
    "start-hard",
    { tr: "Bu hafta {n} Zor task başlat", en: "Start {n} Hard tasks this week" },
    { kind: "taskStarted", difficulty: "hard" },
    5,
    WEEKLY_QUEST_COINS.medium,
  ),
  weekly(
    "all-categories",
    {
      tr: "Bu hafta 6 kategorinin hepsinde en az 1 task tamamla",
      en: "Complete at least 1 task in all 6 categories this week",
    },
    { kind: "distinctCollectedCategories" },
    6,
    WEEKLY_QUEST_COINS.hard,
    GROWN,
  ),
  weekly(
    "personal-events",
    {
      tr: "Bu hafta {n} gün seçimli event oyna",
      en: "Play the choice event on {n} days this week",
    },
    { kind: "personalEvent" },
    5,
    WEEKLY_QUEST_COINS.medium,
  ),
  weekly(
    "group",
    { tr: "Bu hafta {n} grup taskı tamamla", en: "Complete {n} group tasks this week" },
    { kind: "taskCollected", type: "group" },
    3,
    WEEKLY_QUEST_COINS.hard,
  ),
  weekly(
    "points",
    { tr: "Bu hafta toplam {n} puan kazan", en: "Earn {n} points in total this week" },
    { kind: "pointsGained" },
    WEEKLY_POINTS_QUEST_TARGET,
    WEEKLY_QUEST_COINS.medium,
  ),
  weekly(
    "happiness",
    { tr: "Bu hafta toplam {n} mutluluk kazan", en: "Earn {n} happiness in total this week" },
    { kind: "happinessGained" },
    150,
    WEEKLY_QUEST_COINS.medium,
  ),
  weekly(
    "skills",
    { tr: "Bu hafta {n} beceri aç veya geliştir", en: "Unlock or upgrade {n} skills this week" },
    { kind: "skillChanged" },
    2,
    WEEKLY_QUEST_COINS.hard,
  ),
  weekly(
    "invest",
    {
      tr: "Bu hafta gruplara toplam {n} kimlik puanı yatır",
      en: "Invest {n} identity points in groups this week",
    },
    { kind: "identityPoints" },
    500,
    WEEKLY_QUEST_COINS.easy,
    GROWN,
  ),
  weekly(
    "mixed",
    { tr: "Bu hafta {n} karma task tamamla", en: "Complete {n} mixed tasks this week" },
    { kind: "taskCollected", type: "mixed" },
    10,
    WEEKLY_QUEST_COINS.medium,
  ),
  weekly(
    "physical",
    { tr: "Bu hafta {n} Fiziksel task tamamla", en: "Complete {n} Physical tasks this week" },
    { kind: "taskCollected", categories: ["physical"] },
    10,
    WEEKLY_QUEST_COINS.easy,
  ),
  weekly(
    "mental",
    { tr: "Bu hafta {n} Zihinsel task tamamla", en: "Complete {n} Mental tasks this week" },
    { kind: "taskCollected", categories: ["mental"] },
    10,
    WEEKLY_QUEST_COINS.easy,
  ),
  weekly(
    "financial",
    { tr: "Bu hafta {n} Finansal task tamamla", en: "Complete {n} Financial tasks this week" },
    { kind: "taskCollected", categories: ["financial"] },
    10,
    WEEKLY_QUEST_COINS.easy,
  ),
  weekly(
    "identity",
    {
      tr: "Bu hafta {n} Din, Takım ya da İdeoloji taskı tamamla",
      en: "Complete {n} Religion, Team or Ideology tasks this week",
    },
    { kind: "taskCollected", categories: ["religion", "team", "ideology"] },
    6,
    WEEKLY_QUEST_COINS.easy,
    GROWN,
  ),
  weekly(
    "trade",
    { tr: "Bu hafta {n} takas yap", en: "Make {n} trades this week" },
    { kind: "tradeCompleted" },
    2,
    WEEKLY_QUEST_COINS.easy,
  ),
  weekly(
    "friend",
    { tr: "Bu hafta yeni bir arkadaş ekle", en: "Add a new friend this week" },
    { kind: "friendAdded" },
    1,
    WEEKLY_QUEST_COINS.easy,
  ),
  weekly(
    "daily-all",
    {
      tr: "Bu hafta {n} gün günlük görevlerin hepsini bitir",
      en: "Finish all daily quests on {n} days this week",
    },
    { kind: "dailyQuestsDone" },
    5,
    WEEKLY_QUEST_COINS.hard,
  ),
  weekly(
    "risky",
    {
      tr: "Bu hafta seçimli eventte {n} riskli seçeneği başar",
      en: "Succeed with the risky option {n} times this week",
    },
    { kind: "personalEvent", risky: true, succeeded: true },
    3,
    WEEKLY_QUEST_COINS.medium,
  ),
];

const seasonal = (
  id: string,
  title: QuestDefinition["title"],
  metric: QuestMetric,
  target: number,
  coins: number,
): QuestDefinition => ({ id: `seasonal-${id}`, period: "seasonal", title, metric, target, coins });

/**
 * Sezonluk görev havuzu (quests-draft.md S1–S24); sezonda karakterin ilk görev açılışında rastgele
 * 5 görev seçilir (Doruk, T29). Sezon sonuna bağlı (S9–S11, S23), sıralama (S12) ve her hafta haftalık görev
 * (S22) görevleri o özellikler gelince eklenecek. Karakter sezonda büyüdüğü için döneme göre süzülmez.
 */
export const SEASONAL_QUESTS: readonly QuestDefinition[] = [
  seasonal(
    "skill-s3",
    { tr: "Bir beceri dalını S3'e çıkar", en: "Raise a skill branch to S3" },
    { kind: "skillLevel", level: 3 },
    1,
    75,
  ),
  seasonal(
    "identity-s4",
    { tr: "Bir kimlik dalını S4'e çıkar", en: "Raise an identity branch to S4" },
    { kind: "skillLevel", level: 4 },
    1,
    100,
  ),
  seasonal(
    "branches",
    { tr: "{n} farklı dalda S1 aç", en: "Unlock S1 in {n} different branches" },
    { kind: "distinctSkillBranches" },
    3,
    25,
  ),
  seasonal(
    "upgrade",
    { tr: "Bir beceriyi geliştir (ör. Daha Kaslı)", en: "Upgrade a skill (e.g. Stronger)" },
    { kind: "skillUpgraded" },
    1,
    25,
  ),
  seasonal(
    "succeed",
    { tr: "Sezon içinde {n} task başarıyla tamamla", en: "Complete {n} tasks successfully" },
    { kind: "taskCollected" },
    100,
    75,
  ),
  seasonal(
    "hard",
    { tr: "Sezon içinde {n} Zor task başar", en: "Succeed at {n} Hard tasks" },
    { kind: "taskCollected", difficulty: "hard" },
    20,
    75,
  ),
  seasonal(
    "old-age",
    { tr: "Yaşlılık dönemine ulaş", en: "Reach old age" },
    { kind: "stageReached", stage: "oldAge" },
    1,
    50,
  ),
  seasonal(
    "profession",
    { tr: "Yetişkinliğe girerken meslek seç", en: "Choose a profession as you reach adulthood" },
    { kind: "professionChosen" },
    1,
    25,
  ),
  seasonal(
    "happiness",
    { tr: "Toplam {n} mutluluk biriktir", en: "Earn {n} happiness in total" },
    { kind: "happinessGained" },
    2000,
    75,
  ),
  seasonal(
    "group",
    { tr: "{n} grup taskı tamamla", en: "Complete {n} group tasks" },
    { kind: "taskCollected", type: "group" },
    10,
    50,
  ),
  seasonal(
    "harmony",
    {
      tr: "Uyumu %75'in üstünde olan bir grup taskını başar",
      en: "Succeed at a group task with harmony above 75%",
    },
    { kind: "taskCollected", type: "group", minHarmony: 76 },
    1,
    50,
  ),
  seasonal(
    "personal-events",
    { tr: "{n} seçimli event oyna", en: "Play {n} choice events" },
    { kind: "personalEvent" },
    20,
    50,
  ),
  seasonal(
    "risky",
    {
      tr: "Seçimli eventlerde {n} riskli seçeneği başar",
      en: "Succeed with the risky option {n} times",
    },
    { kind: "personalEvent", risky: true, succeeded: true },
    10,
    50,
  ),
  seasonal(
    "trade",
    { tr: "{n} takas yap", en: "Make {n} trades" },
    { kind: "tradeCompleted" },
    5,
    25,
  ),
  seasonal(
    "friends",
    { tr: "Bu sezon {n} yeni arkadaş edin", en: "Make {n} new friends this season" },
    { kind: "friendAdded" },
    4,
    25,
  ),
  seasonal(
    "hard-day",
    { tr: "Bir günde {n} Zor taskı başar", en: "Succeed at {n} Hard tasks in one day" },
    { kind: "taskCollected", difficulty: "hard", sameDay: true },
    3,
    50,
  ),
  seasonal(
    "mixed-combos",
    {
      tr: "{n} karma kombinasyonun hepsinden en az 1 task tamamla",
      en: "Complete at least 1 task of all {n} mixed combinations",
    },
    { kind: "distinctMixedCombos" },
    9,
    75,
  ),
  seasonal(
    "streak",
    {
      tr: "Hiç başarısız olmadan {n} taskı üst üste başar",
      en: "Succeed at {n} tasks in a row without a failure",
    },
    { kind: "successStreak" },
    10,
    100,
  ),
];

/** Bütün görev havuzları. */
export const ALL_QUESTS: readonly QuestDefinition[] = [
  ...DAILY_QUESTS,
  ...WEEKLY_QUESTS,
  ...SEASONAL_QUESTS,
];

/** Kimliğiyle görev tanımı (eski kayıtlar için havuzdan çıkmış olsa da bulunur). */
export function questDefinition(id: string): QuestDefinition | undefined {
  return ALL_QUESTS.find((q) => q.id === id);
}

/** Görev başlığındaki `{n}` yer tutucusunu hedefle doldurur. */
export function questTitle(def: QuestDefinition): { tr: string; en: string } {
  const fill = (s: string) => s.replace("{n}", String(def.target));
  return { tr: fill(def.title.tr), en: fill(def.title.en) };
}
