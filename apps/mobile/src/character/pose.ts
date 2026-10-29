import type { TaskCategory } from "@hayattasim/shared";

/**
 * Karakterin iş animasyonları (Doruk, 2026-10-30): her task kategorisinin kendi hareketi var.
 * Açılar radyandır; eksenler (+z ileri): kalça/omuz/dirsek için negatif x ileri-yukarı, diz için
 * pozitif x geri bükülme, gövde için pozitif x öne eğilme.
 */
export const ACTIONS = ["idle", "run", "think", "count", "sport", "pray", "speech"] as const;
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
  sport: 5.5,
  pray: 1.8,
  speech: 4.5,
};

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
    case "think":
      // Sağ el çenede, baş hafif yana yatık ve yavaşça sallanıyor.
      return pose({
        facing: 0.55,
        lean: 0.04,
        headX: 0.12 + s * 0.03,
        headY: -0.25 + c * 0.05,
        headZ: 0.18,
        shR: { x: -1.35, z: 0.15 },
        elR: -2.15,
        shL: { x: -0.35, z: 0.1 },
        elL: -1.5,
        hipR: 0.06,
        footR: 0,
      });
    case "count":
      // İki elle para sayıyor: eller dönüşümlü aşağı-yukarı, bakış ellerde.
      return pose({
        facing: 0.5,
        lean: 0.12,
        headX: 0.35,
        shL: { x: -0.95 + s * 0.18, z: 0.28 },
        shR: { x: -0.95 - s * 0.18, z: -0.28 },
        elL: -1.35 - s * 0.35,
        elR: -1.35 + s * 0.35,
        hipL: 0.04,
        hipR: -0.04,
      });
    case "sport": {
      // Futbol: sağ ayak topa vuruyor (ileri-geri sallanma), kollar denge için açık.
      const kick = Math.max(0, s);
      return pose({
        facing: Math.PI / 2,
        lean: 0.08,
        bob: -0.01,
        hipR: -kick * 1.15 + (s < 0 ? -s * 0.5 : 0),
        kneeR: s < 0 ? -s * 0.9 : 0.1,
        footR: -kick * 0.5,
        hipL: 0.1,
        kneeL: 0.12,
        shL: { x: kick * 0.5, z: 0.65 },
        shR: { x: -kick * 0.5, z: -0.65 },
        elL: -0.5,
        elR: -0.5,
        headX: 0.18,
      });
    }
    case "pray":
      // Diz çökmüş, eller göğüste birleşik, baş hafif öne eğik; nefes alır gibi hafif sallanma.
      return pose({
        facing: Math.PI / 2,
        bob: -0.46,
        lean: 0.22 + s * 0.02,
        headX: 0.3,
        hipL: -0.4,
        hipR: -0.4,
        kneeL: 1.9,
        kneeR: 1.9,
        footL: 0.7,
        footR: 0.7,
        shL: { x: -0.85, z: 0.35 },
        shR: { x: -0.85, z: -0.35 },
        elL: -1.9,
        elR: -1.9,
      });
    case "speech":
      // Bayrak sallayan, yumruk sıkan konuşmacı: sağ kol yukarıda dalgalanıyor.
      return pose({
        facing: 0.45,
        lean: -0.04,
        headX: -0.12,
        headY: -0.2,
        shR: { x: -2.55 + s * 0.12, z: -0.35 },
        elR: -0.35 - c * 0.12,
        shL: { x: -0.7 + Math.max(0, s) * 0.6, z: 0.25 },
        elL: -1.9 + Math.max(0, s) * 0.5,
        hipL: 0.05,
        hipR: -0.05,
      });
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
