import type { Difficulty } from "@hayattasim/shared";

/**
 * Geçici deneme ayarı (`FAST_TASKS=1`): task süreleri saat yerine kolay 10, orta 20,
 * zor 30 saniye olur. Yalnızca geliştirmede açılabilir; production'da yüklenmez.
 */
export const FAST_TASK_SECONDS: Record<Difficulty, number> = { easy: 10, medium: 20, hard: 30 };

export function taskDurationMs(fast: boolean, difficulty: Difficulty, durationMs: number): number {
  return fast ? FAST_TASK_SECONDS[difficulty] * 1000 : durationMs;
}
