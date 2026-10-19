import type { DailyEffect, DailyEventSize } from "@hayattasim/game-engine";

/** Event boyutuna göre şerit rengi: küçük gri-mavi, orta turuncu, büyük mor. */
export const EVENT_SIZE_COLORS: Record<DailyEventSize, { background: string; border: string }> = {
  small: { background: "#f0f4ff", border: "#8da4ef" },
  medium: { background: "#fff1e7", border: "#f5ae73" },
  large: { background: "#f7edfe", border: "#be93e4" },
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
