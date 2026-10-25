import type { BonusPart, BonusSource, PointAmounts, RewardKey } from "@hayattasim/game-engine";
import { type Difficulty, TASK_CATEGORIES, type TaskRarity } from "@hayattasim/shared";

import type { TaskRun } from "./tasks-client";

/** Kart çerçevesi zorluğa göre (game-rules §8): Kolay mavi, Orta sarı, Zor kırmızı. */
export const DIFFICULTY_BORDERS: Record<Difficulty, string> = {
  easy: "#3b82f6",
  medium: "#d4a20b",
  hard: "#e5484d",
};

/**
 * Kart arka planı task türüne göre (Doruk, T25, T52): tek özellik yükselten (saf) task gri, iki
 * özellik yükselten (karma) task yeşil, grup taskı kahverengi, nadir task mavi, efsanevi task altın.
 */
export const KIND_BACKGROUNDS = {
  pure: "#eceef1",
  mixed: "#d9f2de",
  group: "#f1e4d3",
  rare: "#d6e6ff",
  legendary: "#fff1c9",
} as const;

export function taskColors(task: {
  categories: readonly string[];
  difficulty: Difficulty;
  group: boolean;
  rarity?: TaskRarity;
}): { background: string; border: string } {
  const kind =
    task.rarity === "rare" || task.rarity === "legendary"
      ? task.rarity
      : task.group
        ? "group"
        : task.categories.length > 1
          ? "mixed"
          : "pure";
  return { background: KIND_BACKGROUNDS[kind], border: DIFFICULTY_BORDERS[task.difficulty] };
}

/**
 * Nadir task kartı etrafı hafif mavi, efsanevi altın parlar (Doruk, T45). Sıradan taskta parıltı yok.
 * Stil gölge olarak verilir (mobilde gölge, web'de box-shadow olur).
 */
export const RARITY_GLOW = {
  rare: { color: "#3b82f6", radius: 14, opacity: 0.75 },
  legendary: { color: "#f5b301", radius: 18, opacity: 0.95 },
} as const;

export function rarityGlow(rarity: TaskRarity) {
  if (rarity === "common") return null;
  const glow = RARITY_GLOW[rarity];
  return {
    shadowColor: glow.color,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: glow.opacity,
    shadowRadius: glow.radius,
    elevation: 10,
  } as const;
}

/** Slottaki taskın sonuca göre rengi (Doruk, T16): başarılı yeşil, başarısız kırmızı. */
export const RESULT_COLORS = {
  succeeded: { background: "#e5f6ea", border: "#2f9e57" },
  failed: { background: "#fdeaea", border: "#e5484d" },
} as const;

export type SlotState = "running" | "waiting" | "succeeded" | "failed";

/** Süren task, bitiş anı geçti ama sunucu henüz sonucu yazmadıysa "waiting". */
export function slotState(run: Pick<TaskRun, "status" | "endsAt">, now: Date): SlotState {
  if (run.status === "SUCCEEDED") return "succeeded";
  if (run.status === "FAILED") return "failed";
  return new Date(run.endsAt).getTime() <= now.getTime() ? "waiting" : "running";
}

/**
 * Süren taskın ilerleme çubuğu: geçen sürenin toplama oranı, yüzde olarak (0–100). Bitiş anı geçtiyse
 * ya da süre bilinmiyorsa %100.
 */
export function progressPercent(run: Pick<TaskRun, "startedAt" | "endsAt">, now: Date): number {
  const start = new Date(run.startedAt).getTime();
  const end = new Date(run.endsAt).getTime();
  if (!(end > start)) return 100;
  const done = (now.getTime() - start) / (end - start);
  return Math.min(100, Math.max(0, Math.floor(done * 100)));
}

/** Kalan süre saat / dakika / saniye olarak; geçmişteyse sıfır. */
export function remaining(endsAt: string, now: Date): { h: number; m: number; s: number } {
  const total = Math.max(0, Math.ceil((new Date(endsAt).getTime() - now.getTime()) / 1000));
  return { h: Math.floor(total / 3600), m: Math.floor((total % 3600) / 60), s: total % 60 };
}

/** Süre saat, dakika ve saniye olarak (kartta "3 sa 36 dk 0 sn"). */
export function duration(ms: number): { h: number; m: number; s: number } {
  const seconds = Math.round(ms / 1000);
  return { h: Math.floor(seconds / 3600), m: Math.floor((seconds % 3600) / 60), s: seconds % 60 };
}

/** `tasks.duration*` anahtarlarından hangisinin kullanılacağı: baştaki sıfır birimler yazılmaz. */
export function durationKey(parts: {
  h: number;
  m: number;
}): "tasks.duration" | "tasks.durationMin" | "tasks.durationSec" {
  return parts.h > 0 ? "tasks.duration" : parts.m > 0 ? "tasks.durationMin" : "tasks.durationSec";
}

const KEY_ORDER: readonly RewardKey[] = [...TASK_CATEGORIES, "happiness"];

/** Puan satırları sabit sırada (Fiziksel … İdeoloji, Mutluluk); sıfırlar atılır. */
export function amountRows(amounts: PointAmounts): [RewardKey, number][] {
  return KEY_ORDER.flatMap((key) => {
    const value = amounts[key];
    return value ? [[key, value] as [RewardKey, number]] : [];
  });
}

/** Geçen sürenin toplama oranı, 0–1 (akıcı ilerleme çizgisi için; yüzdeye yuvarlanmaz). */
export function progressFraction(
  run: Pick<TaskRun, "startedAt" | "endsAt">,
  nowMs: number,
): number {
  const start = new Date(run.startedAt).getTime();
  const end = new Date(run.endsAt).getTime();
  if (!(end > start)) return 1;
  return Math.min(1, Math.max(0, (nowMs - start) / (end - start)));
}

/** Bir değere kaynakların katkıları (sabit sıra) ve toplamları; yalnız katkısı olanlar. */
export function bonusSummary(
  parts: readonly BonusPart[],
  pick: (part: BonusPart) => number,
): { delta: number; items: { source: BonusSource; value: number }[] } {
  let delta = 0;
  const items: { source: BonusSource; value: number }[] = [];
  for (const part of parts) {
    const value = pick(part);
    if (value === 0) continue;
    delta += value;
    items.push({ source: part.source, value });
  }
  return { delta, items };
}

/**
 * Kaynak kaynak döküm (Doruk, T58): "50 (Task) +5 (Zihni Açık) +15 (Yetenek Ağacı) −5 (Günün olayı)
 * = 65". Bonus yoksa boş metin. `prefix` işareti temel ve sonuç sayının önüne koyar (kayıpta "−"),
 * `format` sayıyı yazıya çevirir.
 */
export function formatEquation(opts: {
  base: number;
  baseLabel: string;
  items: readonly { label: string; value: number }[];
  final: number;
  prefix?: string;
  format?: (value: number) => string;
  spaced?: boolean;
}): string {
  if (opts.items.length === 0) return "";
  const format = opts.format ?? String;
  const prefix = opts.prefix ?? "";
  const gap = opts.spaced ? " " : "";
  const terms = opts.items
    .map(
      ({ label, value }) => `${value < 0 ? "−" : "+"}${gap}${format(Math.abs(value))} (${label})`,
    )
    .join(" ");
  return `${prefix}${format(opts.base)} (${opts.baseLabel}) ${terms} = ${prefix}${format(opts.final)}`;
}
