import { Vector2 } from "three";

import type { BodyDimensions } from "./body-model";

/** Anahtar noktalar arasında yumuşak (kosinüs) geçişle yarıçap profili üretir. */
function smoothProfile(keys: [number, number][], steps: number): [number, number][] {
  const out: [number, number][] = [];
  for (let k = 0; k < keys.length - 1; k += 1) {
    const [y0, r0] = keys[k] as [number, number];
    const [y1, r1] = keys[k + 1] as [number, number];
    for (let i = 0; i < steps; i += 1) {
      const f = i / steps;
      const e = (1 - Math.cos(f * Math.PI)) / 2;
      out.push([y0 + (y1 - y0) * f, r0 + (r1 - r0) * e]);
    }
  }
  out.push(keys[keys.length - 1] as [number, number]);
  return out;
}

/**
 * Gövdenin yarıçap profili (kalçadan omuza). Erkekte omuz geniş, bel düz; kadında bel dar, kalça
 * geniş. `grow` kıyafet için profili biraz şişirir; `from`/`to` gövdenin hangi kesrini (0 kalça, 1
 * omuz/boyun) kapsayacağını seçer.
 */
export function torsoPoints(
  d: BodyDimensions,
  female: boolean,
  grow = 1,
  from = 0,
  to = 1,
): Vector2[] {
  const w = d.torsoW;
  const keys: [number, number][] = female
    ? [
        [0, d.hipW * 1.1],
        [0.2, w * 0.76],
        [0.46, w * 0.86],
        [0.78, w * 0.98],
        [0.93, w * 0.84],
        [1, w * 0.4],
      ]
    : [
        [0, d.hipW * 0.98],
        [0.22, w * 0.85],
        [0.5, w * 0.96],
        [0.78, w * 1.06],
        [0.93, w * 0.9],
        [1, w * 0.42],
      ];
  return smoothProfile(keys, 6)
    .filter(([y]) => y >= from - 1e-6 && y <= to + 1e-6)
    .map(([y, r]) => new Vector2(r * grow, y * d.torsoH));
}

/** Bir kolun ya da bacağın ucuna doğru incelen silindir profili için yarıçaplar. */
export function limbRadii(base: number, taper: number): { top: number; bottom: number } {
  return { top: base, bottom: base * taper };
}
