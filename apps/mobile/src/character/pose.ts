import type { TaskCategory } from "@hayattasim/shared";

/**
 * Karakterin iş animasyonları (Doruk, 2026-10-30): her task kategorisinin kendi hareketi var.
 * Açılar radyandır; eksenler (+z ileri): kalça/omuz/dirsek için negatif x ileri-yukarı, diz için
 * pozitif x geri bükülme, gövde için pozitif x öne eğilme.
 */
export const ACTIONS = [
  "idle",
  "run",
  "think",
  "count",
  "sport",
  "pray",
  "speech",
  // Biten görev kartı (2026-12-07): başarıda sevinir, başarısızlıkta "hayır" diye başını sallar.
  "cheer",
  "sulk",
] as const;
export type Action = (typeof ACTIONS)[number];

/** Task kategorisine göre animasyon: fiziksel koşar, zihinsel düşünür, finansal para sayar... */
export const ACTION_BY_CATEGORY: Record<TaskCategory, Action> = {
  physical: "run",
  mental: "think",
  financial: "count",
  team: "sport",
  religion: "pray",
  ideology: "speech",
};

export interface Pose {
  /** Gövdenin (kalçanın) dikey kayması, bacak boyunun kesri olarak; diz çökerken eksi. */
  bob: number;
  /** Gövde eğimi (x), baş eğimi (x), baş dönüşü (y), baş yan yatışı (z). */
  lean: number;
  headX: number;
  headY: number;
  headZ: number;
  /** Omuzlar: x (ileri/geri), z (yana açılma; sol için +, sağ için -). */
  shL: { x: number; z: number };
  shR: { x: number; z: number };
  elL: number;
  elR: number;
  hipL: number;
  hipR: number;
  kneeL: number;
  kneeR: number;
  /** Ayak bileği (burun yukarı/aşağı). */
  footL: number;
  footR: number;
  /** Bakış yönü: karakter bu açıyla döner (y ekseni). */
  facing: number;
}

const REST: Pose = {
  bob: 0,
  lean: 0,
  headX: 0,
  headY: 0,
  headZ: 0,
  shL: { x: 0, z: 0.08 },
  shR: { x: 0, z: -0.08 },
  elL: -0.08,
  elR: -0.08,
  hipL: 0,
  hipR: 0,
  kneeL: 0,
  kneeR: 0,
  footL: 0,
  footR: 0,
  facing: 0,
};

const pose = (over: Partial<Pose>): Pose => ({ ...REST, ...over });

/** Hareket hızı (rad/sn) eylemlere göre. */
export const ACTION_SPEED: Record<Action, number> = {
  idle: 1.4,
  run: 9,
  think: 1.6,
  count: 5,
  sport: 3.6,
  pray: 1.8,
  speech: 4.5,
  cheer: 1.4,
  sulk: 1.4,
};

/** Döngü anı: 0..1. */
const fract = (x: number) => x - Math.floor(x);

/**
 * Anahtar karelerden yumuşak eğri (2026-12-07, "animasyonlar güzelleşsin"): düz sinüs yerine
 * hazırlık, vuruş ve toparlanma anları olan hareket. `keys` [an, değer] çiftleri, an 0..1 artan;
 * döngü sondan başa yumuşakça bağlanır. Aralarda yavaş başlayıp yavaş biten geçiş.
 */
export function track(p: number, keys: readonly (readonly [number, number])[]): number {
  const t = fract(p);
  const n = keys.length;
  const first = keys[0]!;
  const last = keys[n - 1]!;
  let a = last;
  let b = first;
  let start = last[0] - 1;
  let end = first[0];
  for (let i = 0; i < n; i++) {
    const k = keys[i]!;
    if (k[0] > t) {
      b = k;
      end = k[0];
      a = i > 0 ? keys[i - 1]! : last;
      start = i > 0 ? a[0] : last[0] - 1;
      break;
    }
    if (i === n - 1) {
      a = k;
      start = k[0];
      b = first;
      end = first[0] + 1;
    }
  }
  const x = end > start ? (t - start) / (end - start) : 0;
  const e = x * x * x * (x * (x * 6 - 15) + 10);
  return a[1] + (b[1] - a[1]) * e;
}

/**
 * `t` saniye cinsinden zaman; dönen poz o andaki eklem açılarıdır. Fonksiyon saftır ve her eylem için
 * sonlu değerler döndürür.
 */
export function poseFor(action: Action, t: number): Pose {
  const w = t * ACTION_SPEED[action];
  const s = Math.sin(w);
  const c = Math.cos(w);
  switch (action) {
    case "run": {
      // Karşılıklı kol-bacak: bacak ileri giderken diz hafif bükük, geri giderken çok bükük.
      const stride = 0.95;
      return pose({
        bob: Math.abs(c) * 0.05 - 0.04,
        lean: 0.2,
        facing: Math.PI / 2,
        hipL: -s * stride,
        hipR: s * stride,
        kneeL: Math.max(0, s) * 1.35 + 0.15,
        kneeR: Math.max(0, -s) * 1.35 + 0.15,
        footL: -Math.max(0, s) * 0.5,
        footR: -Math.max(0, -s) * 0.5,
        shL: { x: s * 0.95, z: 0.1 },
        shR: { x: -s * 0.95, z: -0.1 },
        elL: -1.5,
        elR: -1.5,
        headX: -0.1,
      });
    }
    case "think": {
      // Elini çenesine koymuş düşünüyor: bakışı ara ara yukarı kaçar ("hmm"), başını iki yana yatırır.
      const p = fract(t / 7);
      return pose({
        facing: 0.55,
        lean: 0.04 + Math.sin(w) * 0.01,
        headX: track(p, [
          [0, 0.14],
          [0.3, 0.12],
          [0.4, -0.22],
          [0.58, -0.2],
          [0.68, 0.16],
        ]),
        headY: track(p, [
          [0, -0.28],
          [0.3, -0.25],
          [0.4, 0.12],
          [0.58, 0.16],
          [0.68, -0.05],
          [0.9, -0.28],
        ]),
        headZ: track(p, [
          [0, 0.2],
          [0.35, 0.18],
          [0.45, -0.06],
          [0.68, -0.1],
          [0.85, 0.2],
        ]),
        shR: { x: -1.35, z: 0.15 },
        elR: -2.15,
        shL: { x: -0.35, z: 0.1 },
        elL: -1.5,
        hipR: 0.06,
        footR: 0,
      });
    }
    case "count": {
      // Sol el desteyi göğüs hizasında tutar; sağ el her parada başparmakla hızlı bir fiske atar
      // (para tam o an uçar), baş her sayışta hafifçe sallanır.
      const p = fract(t * 1.2);
      const flick = track(p, [
        [0, 0],
        [0.08, 1],
        [0.3, 0.15],
        [0.85, 0],
      ]);
      return pose({
        facing: 0.5,
        lean: 0.12 + Math.sin(t * 0.9) * 0.02,
        headX: 0.33 + flick * 0.06,
        headY: Math.sin(t * 0.6) * 0.08,
        shL: { x: -0.75, z: 0.26 },
        elL: -1.15 + Math.sin(t * 0.9) * 0.04,
        shR: { x: -0.75 - flick * 0.15, z: -0.3 + flick * 0.06 },
        elR: -1.2 + flick * 0.45,
        hipL: 0.04,
        hipR: -0.04,
      });
    }
    case "sport": {
      // Futbol vuruşu: geri kurulma, hızlı vuruş (an 0.25'te topa değer), takip, küçük sekme ve
      // toparlanma. Kollar dengede karşı yöne savrulur, baş önce topa sonra topun gidişine bakar.
      const p = fract(w / (Math.PI * 2));
      return pose({
        facing: Math.PI / 2,
        lean: track(p, [
          [0, 0.08],
          [0.14, 0.16],
          [0.25, -0.1],
          [0.36, -0.14],
          [0.62, 0.08],
        ]),
        bob: track(p, [
          [0, -0.01],
          [0.14, -0.045],
          [0.25, 0],
          [0.33, 0.025],
          [0.45, -0.025],
          [0.62, -0.01],
        ]),
        hipR: track(p, [
          [0, 0.08],
          [0.14, 0.6],
          [0.25, -1.1],
          [0.36, -1.3],
          [0.62, 0.05],
        ]),
        kneeR: track(p, [
          [0, 0.12],
          [0.14, 1.35],
          [0.22, 0.4],
          [0.27, 0.05],
          [0.4, 0.2],
          [0.62, 0.12],
        ]),
        footR: track(p, [
          [0, 0],
          [0.14, 0.35],
          [0.25, -0.5],
          [0.4, -0.3],
          [0.62, 0],
        ]),
        hipL: track(p, [
          [0, 0.1],
          [0.14, 0.2],
          [0.3, 0.05],
          [0.62, 0.1],
        ]),
        kneeL: track(p, [
          [0, 0.12],
          [0.14, 0.38],
          [0.3, 0.1],
          [0.45, 0.3],
          [0.62, 0.12],
        ]),
        shL: {
          x: track(p, [
            [0, 0],
            [0.14, -0.7],
            [0.27, 0.6],
            [0.42, 0.45],
            [0.7, 0],
          ]),
          z: 0.6,
        },
        shR: {
          x: track(p, [
            [0, 0],
            [0.14, 0.55],
            [0.27, -0.6],
            [0.42, -0.45],
            [0.7, 0],
          ]),
          z: -0.6,
        },
        elL: -0.5,
        elR: -0.5,
        headX: track(p, [
          [0, 0.2],
          [0.25, 0.28],
          [0.38, -0.05],
          [0.55, -0.08],
          [0.75, 0.2],
        ]),
      });
    }
    case "pray": {
      // Diz çökmüş dua: bir süre eller göğüste dik durur, sonra yavaşça öne eğilip eller dizlere
      // iner, bir an kalır ve doğrulur. Hep hafif nefes alıp verir.
      const p = fract(t / 8);
      const bow = track(p, [
        [0, 0],
        [0.38, 0],
        [0.55, 1],
        [0.75, 1],
        [0.92, 0],
      ]);
      const breath = Math.sin(t * 1.8) * 0.02;
      return pose({
        facing: Math.PI / 2,
        bob: -0.46 - bow * 0.04,
        lean: 0.18 + bow * 0.62 + breath,
        headX: 0.28 + bow * 0.25,
        hipL: -0.4 - bow * 0.35,
        hipR: -0.4 - bow * 0.35,
        kneeL: 1.9 + bow * 0.25,
        kneeR: 1.9 + bow * 0.25,
        footL: 0.7,
        footR: 0.7,
        shL: { x: -0.85 + bow * 0.2, z: 0.35 - bow * 0.15 },
        shR: { x: -0.85 + bow * 0.2, z: -0.35 + bow * 0.15 },
        elL: -1.9 + bow * 1.3,
        elR: -1.9 + bow * 1.3,
      });
    }
    case "speech": {
      // Bayraklı konuşmacı: sözünü vurgularken sağ kolunu ritimle yukarı iter, sol yumruğu
      // vurgu anlarında öne çıkar; gövde ve baş vurguya eşlik eder.
      const p = fract(t * 0.75);
      const beat = track(p, [
        [0, 0],
        [0.1, 1],
        [0.3, 0.35],
        [0.5, 0.1],
        [0.6, 0.8],
        [0.8, 0.2],
      ]);
      return pose({
        facing: 0.45,
        lean: -0.04 + beat * 0.05,
        headX: -0.12 + beat * 0.08,
        headY: -0.2 + Math.sin(t * 0.7) * 0.15,
        shR: { x: -2.45 - beat * 0.25, z: -0.35 },
        elR: -0.45 + beat * 0.3,
        shL: { x: -0.6 - beat * 0.55, z: 0.25 },
        elL: -1.95 + beat * 0.6,
        hipL: 0.05,
        hipR: -0.05,
      });
    }
    default:
      // Nefes: omuzlar ve baş çok hafif kıpırdar.
      return pose({
        lean: s * 0.01,
        headY: Math.sin(w * 0.5) * 0.08,
        shL: { x: s * 0.03, z: 0.08 },
        shR: { x: -s * 0.03, z: -0.08 },
      });
  }
}
