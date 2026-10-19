import type { PointAmounts, RewardKey } from "@hayattasim/game-engine";
import { type Difficulty, TASK_CATEGORIES } from "@hayattasim/shared";

import type { TaskRun } from "./tasks-client";

/** Kart arka planı zorluğa göre (game-rules §8): Kolay mavi, Orta sarı, Zor kırmızı. */
export const DIFFICULTY_COLORS: Record<Difficulty, { background: string; border: string }> = {
  easy: { background: "#e6f0ff", border: "#3b82f6" },
  medium: { background: "#fff6d1", border: "#d4a20b" },
  hard: { background: "#ffe6e6", border: "#e5484d" },
};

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

/** Kalan süre saat / dakika / saniye olarak; geçmişteyse sıfır. */
export function remaining(endsAt: string, now: Date): { h: number; m: number; s: number } {
  const total = Math.max(0, Math.ceil((new Date(endsAt).getTime() - now.getTime()) / 1000));
  return { h: Math.floor(total / 3600), m: Math.floor((total % 3600) / 60), s: total % 60 };
}

/** Süre saat ve dakika olarak (kartta "3 sa 36 dk"). */
export function duration(ms: number): { h: number; m: number } {
  const minutes = Math.round(ms / 60_000);
  return { h: Math.floor(minutes / 60), m: minutes % 60 };
}

const KEY_ORDER: readonly RewardKey[] = [...TASK_CATEGORIES, "happiness"];

/** Puan satırları sabit sırada (Fiziksel … İdeoloji, Mutluluk); sıfırlar atılır. */
export function amountRows(amounts: PointAmounts): [RewardKey, number][] {
  return KEY_ORDER.flatMap((key) => {
    const value = amounts[key];
    return value ? [[key, value] as [RewardKey, number]] : [];
  });
}
