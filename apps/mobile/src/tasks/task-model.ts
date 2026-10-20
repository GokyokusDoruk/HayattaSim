import type { PointAmounts, RewardKey } from "@hayattasim/game-engine";
import { type Difficulty, TASK_CATEGORIES } from "@hayattasim/shared";

import type { TaskRun } from "./tasks-client";

/** Kart çerçevesi zorluğa göre (game-rules §8): Kolay mavi, Orta sarı, Zor kırmızı. */
export const DIFFICULTY_BORDERS: Record<Difficulty, string> = {
  easy: "#3b82f6",
  medium: "#d4a20b",
  hard: "#e5484d",
};

/**
 * Kart arka planı task türüne göre (Doruk, T25): tek özellik yükselten (saf) task mavi, iki özellik
 * yükselten (karma) task yeşil, grup taskı kahverengi.
 */
export const KIND_BACKGROUNDS = { pure: "#e6f0ff", mixed: "#e3f5e6", group: "#f1e4d3" } as const;

export function taskColors(task: {
  categories: readonly string[];
  difficulty: Difficulty;
  group: boolean;
}): { background: string; border: string } {
  const kind = task.group ? "group" : task.categories.length > 1 ? "mixed" : "pure";
  return { background: KIND_BACKGROUNDS[kind], border: DIFFICULTY_BORDERS[task.difficulty] };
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
