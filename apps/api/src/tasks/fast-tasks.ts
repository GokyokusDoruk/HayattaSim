import type { Difficulty } from "@hayattasim/shared";

/**
 * Geçici deneme ayarı (`FAST_TASKS=1`): bonussuz task süresi saat yerine kolay 10, orta 20,
 * zor 30 saniye olur; yetenek, event ve dönem süre bonusları aynı oranda uygulanır
 * (ör. 15 sn - 5 sn = 10 sn). Yalnızca geliştirmede açılabilir; production'da yüklenmez.
 */
export const FAST_TASK_SECONDS: Record<Difficulty, number> = { easy: 10, medium: 20, hard: 30 };

/**
 * Süreyi deneme ayarına göre ölçekler. `baseMs` bonussuz gerçek süredir; deneme ayarında
 * `durationMs` aynı oranla küçültülür ve tam saniyeye yuvarlanır (en az 1 saniye).
 */
export function taskDurationMs(
  fast: boolean,
  difficulty: Difficulty,
  durationMs: number,
  baseMs: number,
): number {
  if (!fast) return durationMs;
  return Math.max(1, Math.round((FAST_TASK_SECONDS[difficulty] * durationMs) / baseMs)) * 1000;
}
