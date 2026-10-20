import type { DailyEffect, DailyEventSize } from "@hayattasim/game-engine";

/** Event avantajlı (oyuncu lehine) mı dezavantajlı mı: arka plan mavi ya da kırmızı olur (Doruk, T36). */
export type EventTone = "good" | "bad";

/**
 * Etkilerin oyuncuya net etkisi: şans, kazanç ve mutluluk artışı iyi; kayıp ve süre artışı kötüdür.
 * Özel etkiler (ör. "güvenli seçenekte mutluluk") hep lehinedir. Toplam 0 ve üstü avantajlıdır.
 */
export function eventTone(event: {
  effects: readonly DailyEffect[];
  specials: readonly unknown[];
}): EventTone {
  let score = event.specials.length;
  for (const effect of event.effects) {
    score += effect.stat === "loss" || effect.stat === "duration" ? -effect.pct : effect.pct;
  }
  return score >= 0 ? "good" : "bad";
}

/**
 * Tona ve boyuta göre renkler: küçük soluk, orta normal, büyük koyu; yazı her birinde koyu kalır ki
 * okunabilsin.
 */
export const EVENT_COLORS: Record<
  EventTone,
  Record<DailyEventSize, { background: string; border: string }>
> = {
  good: {
    small: { background: "#eef5ff", border: "#a9c9f5" },
    medium: { background: "#cfe2fb", border: "#6aa2e8" },
    large: { background: "#98c0f0", border: "#2f6fc4" },
  },
  bad: {
    small: { background: "#fff0ef", border: "#f2b3ae" },
    medium: { background: "#fad0cc", border: "#e6736a" },
    large: { background: "#f2a29b", border: "#c23b30" },
  },
};

/** Etki satırının parçaları: "Fiziksel tasklarda şans +%5" için { scope, stat, sign: "+", pct: 5 }. */
export function effectParts(effect: DailyEffect) {
  return {
    scope: effect.scope,
    stat: effect.stat,
    sign: effect.pct > 0 ? "+" : "−",
    pct: Math.abs(effect.pct),
  };
}

/**
 * Eventin değişmesine kalan süre, sunucu saatine göre: istemcinin saati kaymış olsa da doğru
 * kalır. `offsetMs` = sunucu saati − istemci saati (eventi alırken ölçülür).
 */
export function untilChange(
  endsAt: string,
  now: Date,
  offsetMs: number,
): { h: number; m: number; ms: number } {
  const ms = Math.max(0, new Date(endsAt).getTime() - (now.getTime() + offsetMs));
  const minutes = Math.ceil(ms / 60_000);
  return { h: Math.floor(minutes / 60), m: minutes % 60, ms };
}
