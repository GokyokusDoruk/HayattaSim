// Bir taskın bonuslar uygulanmış süresi, başarı şansı, kazancı ve kaybı (game-rules §6–§8).
//
// Birleşim kuralları (Doruk, 2026-10-18):
// - Kazanç: beceri kazançları toplanır, dönem+meslek kazancı (toplanmış) ile çarpılır.
// - Süre: beceri hızları toplanır, dönem+meslek hızı ile çarpılır.
// - Kayıp: ödülün yarısıdır; tüm azaltmalar (beceri, dönem, meslek) çarpılır, yukarı yuvarlanır, en az 1.
// - Başarı: temel şans + ana kategorinin beceri bonusu + giyilen aksesuarların bonusu, en fazla %100.
// Ana kategori (ilk kategori): şans, süre, kazanç artışı ve kayıp azaltması yalnız onun ve "tüm
// tasklar" becerilerinden gelir; kazanç ve kayıp bonusları taskın tüm puanlarına uygulanır (T48).
// - Günün eventi (görev 5.1): şans puanı eklenir (0–100 arası kalır); süre, kazanç ve kayıp
//   etkileri ayrı bir çarpan olarak en son uygulanır. Mutluluk yalnızca mutluluk etkisinden etkilenir.

import {
  CHILDHOOD_LOCKED_CATEGORIES,
  GAME_SPEED,
  VALUE_DIVISOR,
  type Difficulty,
  LIFE_STAGE_BONUS,
  type LifeStage,
  MAX_SUCCESS_CHANCE,
  PROFESSION_BONUS,
  type Profession,
  TASK_DIFFICULTY,
  type TaskBonus,
  type TaskCategory,
  type TaskRarity,
} from "@hayattasim/shared";
import { type DailyEffect, dailyEffectTotals } from "./daily-event.js";
import { type OwnedSkill, type SkillBonuses, skillBonuses } from "./skills.js";

/** Bir taskın ödül verebildiği alanlar: altı kategori ve mutluluk. */
export type RewardKey = TaskCategory | "happiness";
export type PointAmounts = Partial<Record<RewardKey, number>>;

export interface TaskInput {
  difficulty: Difficulty;
  /** Saf task tek, karma task iki kategorilidir. */
  categories: readonly TaskCategory[];
  /** Şablonun temel ödül paketi (×10 ölçek), ör. { physical: 40, religion: 40, happiness: 20 }. */
  rewards: PointAmounts;
  stage: LifeStage;
  profession: Profession | null;
  skills: readonly OwnedSkill[];
  /** Grup tasklarında meslek bonusu geçerli değildir. Varsayılan: "normal". */
  kind?: "normal" | "group";
  /** Günün eventinin etkileri (task başlatıldığı günün eventi). */
  dailyEffects?: readonly DailyEffect[];
  /**
   * Nadir ve efsanevi tasklar zorluğun süresi, başarı şansı ve kayıp kuralını değiştirir (T45):
   * `hours` temel süre, `baseSuccessPct` temel şans (%), `baseLosses` azaltmalardan önceki kayıp.
   */
  hours?: number;
  baseSuccessPct?: number;
  baseLosses?: PointAmounts;
  /**
   * Nadir ya da efsanevi task: ana kategorisinin ve "tüm tasklar" yetenekleri, dönem, meslek ve
   * günün eventi sıradan task gibi uygulanır (T51); nadir/efsanevi event etkisi bu alanla eşleşir.
   */
  rarity?: TaskRarity;
  /**
   * Hazır beceri bonusları (grup taskında üyelerin ortalaması, T48); verilirse `skills` yerine
   * kullanılır. Grup taskında kategori ve "tüm tasklar" kazancı toplanmaz, çarpılır.
   */
  skillsOverride?: SkillBonuses;
  /** Giyilen aksesuarların kategori başına başarı oranı artışı (yüzde puanı; Doruk, 2026-10-29). */
  accessorySuccess?: Partial<Record<TaskCategory, number>>;
}

export interface TaskPreview {
  durationMs: number;
  /** Tam sayı yüzde, 0–100. */
  successPct: number;
  /** Başarıda kazanılanlar. */
  rewards: PointAmounts;
  /** Başarısızlıkta kaybedilenler (pozitif sayılar). */
  losses: PointAmounts;
}

const MINUTE_MS = 60_000;

/** Kesri en yakın tam sayıya yuvarlar; tam yarı yukarı (34,5 → 35). */
export function roundHalfUp(numerator: number, denominator: number): number {
  return Math.floor((2 * numerator + denominator) / (2 * denominator));
}

export function ceilDiv(numerator: number, denominator: number): number {
  return Math.ceil(numerator / denominator);
}

/** Çocuklukta Dini, Fanatizm ve İdeolojik tasklar kapalıdır. */
export function isTaskCategoryOpen(stage: LifeStage, category: TaskCategory): boolean {
  return stage !== "childhood" || !CHILDHOOD_LOCKED_CATEGORIES.includes(category);
}

/**
 * Dönem ve meslek bonusları: kazanç ve hız toplanır, kayıp azaltmaları ayrı ayrı (çarpılmak üzere).
 * Meslek bonusu normal tasklarda, grup tasklarında ve seçimli eventlerde geçerlidir (T55).
 */
export function lifeBonuses(
  stage: LifeStage,
  profession: Profession | null,
  enabled: { stage?: boolean; profession?: boolean } = {},
  /** Taskın ana kategorisi: dönemin kategoriye özel kazanç ve hız bonusu yalnız ona uygulanır (T58). */
  main: TaskCategory | null = null,
) {
  const sources: TaskBonus[] = [];
  if (enabled.stage ?? true) sources.push(LIFE_STAGE_BONUS[stage]);
  if (profession && (enabled.profession ?? true)) {
    sources.push(PROFESSION_BONUS[profession]);
  }
  const forMain = (b: TaskBonus) => (main ? (b.categoryGainPct?.[main] ?? 0) : 0);
  const speedFor = (b: TaskBonus) => (main ? (b.categorySpeedPct?.[main] ?? 0) : 0);
  return {
    gainPct: sources.reduce((sum, b) => sum + (b.gainPct ?? 0) + forMain(b), 0),
    speedPct: sources.reduce((sum, b) => sum + (b.speedPct ?? 0) + speedFor(b), 0),
    lossReductions: sources.flatMap((b) => (b.lossReductionPct ? [b.lossReductionPct] : [])),
  };
}

/** Bonus kaynakları: yetenek ağacı, dönem, meslek, günün eventi, grup taskı kazancı. */
export const BONUS_SOURCES = ["stage", "skills", "profession", "accessories", "event"] as const;
export type BonusSource = (typeof BONUS_SOURCES)[number];
type EnabledSources = Readonly<Record<BonusSource, boolean>>;
const ALL_SOURCES: EnabledSources = {
  skills: true,
  stage: true,
  profession: true,
  accessories: true,
  event: true,
};

/** Taskın kartta gösterilecek ve sunucuda kullanılacak hâli; tüm bonuslar uygulanmış. */
export function previewTask(input: TaskInput): TaskPreview {
  return previewWith(input, ALL_SOURCES);
}

function previewWith(input: TaskInput, enabled: EnabledSources): TaskPreview {
  for (const category of input.categories) {
    if (!isTaskCategoryOpen(input.stage, category)) {
      throw new RangeError(`${category} taskları çocuklukta kapalı`);
    }
  }
  const difficulty = TASK_DIFFICULTY[input.difficulty];
  const skills = enabled.skills
    ? (input.skillsOverride ?? skillBonuses(input.skills))
    : skillBonuses([]);
  const main = input.categories[0] as TaskCategory;
  const life = lifeBonuses(
    input.stage,
    input.profession,
    { stage: enabled.stage, profession: enabled.profession },
    main,
  );
  const event = dailyEffectTotals(enabled.event ? (input.dailyEffects ?? []) : [], {
    categories: input.categories,
    kind: input.kind ?? "normal",
    rarity: input.rarity ?? "common",
  });

  // Ana kategori (ilk kategori): şans, süre ve kazanç/kayıp becerileri yalnız ondan ve "tüm tasklar"
  // becerilerinden gelir; karma taskın ikinci kategorisinin becerileri etkilemez (Doruk, T48).
  // Grup taskında süre ortaktır: üyelerin kendi dönem hızı uygulanmaz.
  const speedPct = input.kind === "group" ? 0 : life.speedPct;
  const n = input.categories.length;
  const minutes = ceilDiv(
    (input.hours ?? difficulty.hours) *
      60 *
      (100 - skills.speed[main] - skills.speedAll) *
      (100 - speedPct) *
      (100 + event.durationPct),
    100 * 100 * 100 * GAME_SPEED,
  );

  const successPct = Math.max(
    0,
    Math.min(
      MAX_SUCCESS_CHANCE * 100,
      (input.baseSuccessPct ?? Math.round(difficulty.baseSuccess * 100)) +
        skills.success[main] +
        (enabled.accessories ? (input.accessorySuccess?.[main] ?? 0) : 0) +
        event.chancePct,
    ),
  );

  // Beceri kazancı: kategori ve "tüm tasklar" artışı çarpılır (Doruk, T50: %115 × %105).
  const gainNum = (100 + skills.gain[main]) * (100 + skills.gainAll);
  const gainDen = 100 * 100;
  const rewards: PointAmounts = {};
  const losses: PointAmounts = {};
  for (const [key, base] of Object.entries(input.rewards) as [RewardKey, number][]) {
    if (!Number.isInteger(base) || base <= 0) {
      throw new RangeError(`Ödül pozitif tam sayı olmalı: ${key}=${base}`);
    }
    const baseLoss = input.baseLosses?.[key] ?? ceilDiv(base, 2);
    if (key === "happiness") {
      // Kazancı artıran her bonus mutluluk kazancını da artırır (Doruk, T25). Beceri kazancı ana
      // kategoriden gelir; kategoriye özel event kazancı karma taskta iki kategorinin ortalamasıyla
      // uygulanır; kayıp değişmez.
      const eventTimesN = input.categories.reduce((sum, c) => sum + (event.gain[c] ?? 0), 0);
      rewards.happiness = Math.max(
        1,
        roundHalfUp(
          base *
            gainNum *
            (100 + life.gainPct) *
            (100 * n + eventTimesN) *
            (100 + event.happinessPct),
          gainDen * 100 * 100 * n * 100 * VALUE_DIVISOR,
        ),
      );
      losses.happiness = baseLoss;
      continue;
    }
    rewards[key] = roundHalfUp(
      base * gainNum * (100 + life.gainPct) * (100 + (event.gain[key] ?? 0)),
      gainDen * 100 * 100 * VALUE_DIVISOR,
    );
    const reductions = [...skills.lossReductions[main], ...skills.lossReductionsAll];
    reductions.push(...life.lossReductions);
    const kept = reductions.reduce((product, pct) => product * (100 - pct), 1);
    losses[key] = Math.max(
      1,
      ceilDiv(
        baseLoss * kept * (100 + (event.loss[key] ?? 0)),
        100 ** reductions.length * 100 * VALUE_DIVISOR,
      ),
    );
  }

  return { durationMs: minutes * MINUTE_MS, successPct, rewards, losses };
}

/** Sunucu zarı: `random` [0, 1) aralığında; %100 şans her zaman, %0 hiçbir zaman başarılı olmaz. */
export function rollSucceeded(successPct: number, random: number): boolean {
  if (!(random >= 0 && random < 1)) throw new RangeError("random [0, 1) aralığında olmalı");
  return random * 100 < successPct;
}

/** Task bitince puanlara uygulanacak değişim: başarıda artı, başarısızlıkta eksi. */
export function taskOutcome(preview: TaskPreview, succeeded: boolean): PointAmounts {
  const source = succeeded ? preview.rewards : preview.losses;
  const sign = succeeded ? 1 : -1;
  return Object.fromEntries(
    Object.entries(source).map(([key, amount]) => [key, sign * amount]),
  ) as PointAmounts;
}

/**
 * Değişimi oyuncunun bakiyelerine göre gerçekleşen değişime çevirir: kayıp bakiyeden fazlaysa
 * bakiye kadar düşülür (bakiye eksiye düşmez), ör. 20 kayıp ve 15 bakiye → -15. Sıfır değişim atılır.
 */
export function settleOutcome(change: PointAmounts, balances: PointAmounts): PointAmounts {
  const settled: PointAmounts = {};
  for (const [key, delta] of Object.entries(change) as [RewardKey, number][]) {
    const applied = delta < 0 ? -Math.min(-delta, balances[key] ?? 0) : delta;
    if (applied !== 0) settled[key] = applied;
  }
  return settled;
}

/** Bir bonus kaynağının taskın değerlerine kattığı fark (kayıpta eksi = azaltma). */
export interface BonusPart {
  source: BonusSource;
  successPct: number;
  durationMs: number;
  rewards: PointAmounts;
  losses: PointAmounts;
}

export interface TaskBreakdown {
  /** Hiçbir bonus olmadan değerler. */
  base: TaskPreview;
  /** Yalnız etkisi olan kaynaklar, sabit sırada; temel + farkların toplamı = `previewTask` sonucu. */
  parts: BonusPart[];
}

/**
 * Bonusları kaynağa göre ayırır: kaynaklar sırayla (dönem, yetenek, meslek, event) tek tek
 * açılır ve her adımda değerlerin artışı o kaynağa yazılır. Çarpımsal birleşimde sıra payı belirler;
 * toplam her zaman gerçek sonuca eşittir.
 */
export function explainTask(input: TaskInput): TaskBreakdown {
  const enabled: Record<BonusSource, boolean> = {
    skills: false,
    stage: false,
    profession: false,
    accessories: false,
    event: false,
  };
  const base = previewWith(input, { ...enabled });
  let previous = base;
  const parts: BonusPart[] = [];
  for (const source of BONUS_SOURCES) {
    enabled[source] = true;
    const next = previewWith(input, { ...enabled });
    const part: BonusPart = {
      source,
      successPct: next.successPct - previous.successPct,
      durationMs: next.durationMs - previous.durationMs,
      rewards: diff(next.rewards, previous.rewards),
      losses: diff(next.losses, previous.losses),
    };
    if (
      part.successPct !== 0 ||
      part.durationMs !== 0 ||
      Object.keys(part.rewards).length > 0 ||
      Object.keys(part.losses).length > 0
    ) {
      parts.push(part);
    }
    previous = next;
  }
  return { base, parts };
}

function diff(next: PointAmounts, previous: PointAmounts): PointAmounts {
  const result: PointAmounts = {};
  for (const key of Object.keys(next) as RewardKey[]) {
    const delta = (next[key] ?? 0) - (previous[key] ?? 0);
    if (delta !== 0) result[key] = delta;
  }
  return result;
}
