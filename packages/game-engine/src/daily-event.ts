// Ortak günlük event (daily-events-draft): her gün 00:00 İstanbul'da herkes için tek event seçilir;
// etkisi o gün başlatılan tasklara uygulanır.

import type { TaskCategory } from "@hayattasim/shared";
import type { RandomInt } from "./candidates.js";

export type DailyEventSize = "small" | "medium" | "large";
/** Etkinin hangi tasklara uygulandığı: bir kategori, tümü, grup taskları ya da mutluluk veren tasklar. */
export type DailyEffectScope = TaskCategory | "all" | "group" | "happinessTasks";
/** chance = başarı şansı (yüzde puan), gain = kazanç, loss = kayıp, duration = süre, happiness = mutluluk ödülü. */
export type DailyEffectStat = "chance" | "gain" | "loss" | "duration" | "happiness";

export interface DailyEffect {
  scope: DailyEffectScope;
  stat: DailyEffectStat;
  /** Ör. 5 → şansta +5 puan, kazançta +%5; eksi değer azaltır. */
  pct: number;
}

/** Seçim ağırlığı (yüzde): küçük %60, orta %35, büyük %5. */
export const DAILY_EVENT_WEIGHTS: Record<DailyEventSize, number> = {
  small: 60,
  medium: 35,
  large: 5,
};

export interface DailyEventCandidate {
  id: string;
  size: DailyEventSize;
}

/**
 * Günün eventi: önce boyut ağırlığa göre, sonra o boyuttan bir event eşit şansla seçilir. Bu sezon
 * çıkmış eventler (`used`) seçilmez; bir boyutta hiç event kalmadıysa ağırlık kalan boyutlara
 * dağılır. Sezonda hiç çıkmamış event kalmadıysa yine tüm havuzdan seçilir.
 */
export function pickDailyEvent<T extends DailyEventCandidate>(
  pool: readonly T[],
  used: ReadonlySet<string>,
  randomInt: RandomInt,
): T {
  if (pool.length === 0) throw new RangeError("Günlük event havuzu boş");
  const fresh = pool.filter((e) => !used.has(e.id));
  const candidates = fresh.length > 0 ? fresh : pool;
  const sizes = (Object.keys(DAILY_EVENT_WEIGHTS) as DailyEventSize[]).filter((size) =>
    candidates.some((e) => e.size === size),
  );
  const total = sizes.reduce((sum, size) => sum + DAILY_EVENT_WEIGHTS[size], 0);
  let ticket = randomInt(total);
  let size = sizes[0] as DailyEventSize;
  for (const s of sizes) {
    if (ticket < DAILY_EVENT_WEIGHTS[s]) {
      size = s;
      break;
    }
    ticket -= DAILY_EVENT_WEIGHTS[s];
  }
  const ofSize = candidates.filter((e) => e.size === size);
  return ofSize[randomInt(ofSize.length)] as T;
}

export interface EffectTarget {
  categories: readonly TaskCategory[];
  kind: "normal" | "group";
  /** Taskın ödülünde mutluluk var mı. */
  givesHappiness: boolean;
}

/** Etki bu taska (kategoriden bağımsız olarak, bütün olarak) uygulanıyor mu: tümü / grup / mutluluk. */
function appliesWhole(effect: DailyEffect, target: EffectTarget): boolean {
  if (effect.scope === "all") return true;
  if (effect.scope === "group") return target.kind === "group";
  if (effect.scope === "happinessTasks") return target.givesHappiness;
  return false;
}

/**
 * Eventin bir taska etkisi, becerilerle aynı kuralla: kategoriye özel şans etkisi taskın o
 * kategorisi için bir kez eklenir; kazanç ve kayıp yalnızca o kategorinin puanına, süre karma
 * taskta taskın yarısına uygulanır. "Tüm tasklar" (ve grup taskları) etkisi taskın tamamına uygulanır.
 */
export function dailyEffectTotals(effects: readonly DailyEffect[], target: EffectTarget) {
  const n = target.categories.length;
  const totals = {
    chancePct: 0,
    /** Süre değişimi × kategori sayısı (karma taskta kategoriye özel etki yarıya uygulanır). */
    durationPctTimesN: 0,
    happinessPct: 0,
    gain: {} as Partial<Record<TaskCategory, number>>,
    loss: {} as Partial<Record<TaskCategory, number>>,
  };
  const add = (map: Partial<Record<TaskCategory, number>>, c: TaskCategory, pct: number) => {
    map[c] = (map[c] ?? 0) + pct;
  };
  for (const effect of effects) {
    const whole = appliesWhole(effect, target);
    const own = target.categories.filter((c) => c === effect.scope);
    if (!whole && own.length === 0) continue;
    const parts = whole ? target.categories : own;
    switch (effect.stat) {
      case "chance":
        totals.chancePct += whole ? effect.pct : effect.pct * own.length;
        break;
      case "duration":
        totals.durationPctTimesN += whole ? n * effect.pct : effect.pct * own.length;
        break;
      case "gain":
        for (const c of parts) add(totals.gain, c, effect.pct);
        break;
      case "loss":
        for (const c of parts) add(totals.loss, c, effect.pct);
        break;
      case "happiness":
        totals.happinessPct += effect.pct;
        break;
    }
  }
  return totals;
}
