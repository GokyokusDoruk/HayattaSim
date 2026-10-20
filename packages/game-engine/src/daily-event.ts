// Ortak günlük event (daily-events-draft): her gün 00:00 İstanbul'da herkes için tek event seçilir;
// etkisi o gün başlatılan tasklara uygulanır.

import type { TaskCategory, TaskRarity } from "@hayattasim/shared";
import type { RandomInt } from "./candidates.js";

export type DailyEventSize = "small" | "medium" | "large";
/** Etkinin hangi tasklara uygulandığı: bir kategori, tümü, grup (ortak), nadir ya da efsanevi tasklar. */
export type DailyEffectScope = TaskCategory | "all" | "group" | "rare" | "legendary";
/**
 * chance = başarı şansı (yüzde puan), gain = kazanç, loss = kayıp, duration = süre,
 * happiness = kazançtaki mutluluk (mutluluk vermeyen taska etkisi yok).
 */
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
  /** Nadir/efsanevi taskta türü; verilmezse sıradan. */
  rarity?: TaskRarity;
}

/** Etki bu taska (kategoriden bağımsız olarak, bütün olarak) uygulanıyor mu: tümü / grup. */
function appliesWhole(effect: DailyEffect, target: EffectTarget): boolean {
  if (effect.scope === "all") return true;
  if (effect.scope === "rare" || effect.scope === "legendary") {
    return target.rarity === effect.scope;
  }
  return effect.scope === "group" && target.kind === "group";
}

/**
 * Eventin bir taska etkisi, becerilerle aynı kuralla: kategoriye özel şans etkisi taskın o
 * kategorisi için bir kez eklenir; kazanç ve kayıp yalnızca o kategorinin puanına, süre karma
 * taskta taskın yarısına uygulanır. "Tüm tasklar" (ve grup taskları) etkisi taskın tamamına uygulanır.
 * Grup tasklarına yalnızca "tüm tasklar" ve "grup taskları" etkileri uygulanır.
 * Mutluluk etkisi taskın mutluluk kazancına bir kez uygulanır (karma taskta da).
 */
export function dailyEffectTotals(effects: readonly DailyEffect[], target: EffectTarget) {
  const main = target.categories[0];
  const totals = {
    chancePct: 0,
    /** Süre değişimi (yüzde): "tüm tasklar" ya da ana kategoriye özel etkiler (T48). */
    durationPct: 0,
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
    // Grup taskı ayrıdır (Doruk, T25): kategoriye özel eventler ona uygulanmaz.
    if (!whole && (own.length === 0 || target.kind === "group")) continue;
    const parts = whole ? target.categories : own;
    switch (effect.stat) {
      // Şans ve süre yalnızca ana kategoriye (ilk kategori) bağlıdır (Doruk, T48).
      case "chance":
        totals.chancePct += whole || effect.scope === main ? effect.pct : 0;
        break;
      case "duration":
        totals.durationPct += whole || effect.scope === main ? effect.pct : 0;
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
