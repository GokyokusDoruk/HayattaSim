import type { AccessoryDef } from "@hayattasim/shared";

/**
 * Hazır 3B modeli olan aksesuar stilleri ve kafaya oturma ölçüleri (kaynaklar:
 * `assets/accessories/LICENSE.txt`). Modellerin birimleri birbirinden çok farklıdır; her biri sınır
 * kutusuna göre ölçeklenir. Ölçüler `headR` katıdır; orijin eski kodla çizilen parçalarınkiyle aynıdır
 * (şapka: baş merkezi, gözlük: gözlerin arkası; yüz +z). Listede olmayan stiller kodla çizilir.
 */
export interface ModelFit {
  /** `assets/accessories/<file>.glb` */
  file: string;
  /** Modelin eni (x). */
  width: number;
  /** Hizalanan yükseklik: `bottom` alt kenar, `middle` orta. */
  y: { bottom: number } | { middle: number };
  /** `front`: ön yüzün z'si (gözlük); `middle`: ortanın z'si (şapka). */
  z: { front: number } | { middle: number };
  /** Ortanın x'i (varsayılan 0); küpede kulaktan dışarı doğru. */
  x?: number;
  /** Model, ölçülmeden önce bu açılarla (x, y, z; radyan) döndürülür. */
  rotate?: readonly [number, number, number];
  /** `width` neyi ölçer: modelin eni (varsayılan) ya da en uzun kenarı (küpe gibi küçük parçalar). */
  scaleBy?: "x" | "max";
}

const HAT_MODELS: Record<string, ModelFit> = {
  crown: { file: "hat_crown", width: 1.6, y: { bottom: 0.72 }, z: { middle: -0.05 } },
  tophat: { file: "hat_tophat", width: 2.6, y: { bottom: 0.62 }, z: { middle: -0.05 } },
  beanie: { file: "hat_beanie", width: 2.3, y: { bottom: 0.18 }, z: { middle: -0.08 } },
  cap: { file: "hat_cap", width: 2.85, y: { bottom: 0.42 }, z: { middle: -0.05 } },
  helmet: { file: "hat_helmet", width: 2.45, y: { bottom: 0.2 }, z: { middle: 0.1 } },
  halo: { file: "hat_halo", width: 1.7, y: { middle: 1.5 }, z: { middle: 0 } },
};

const GLASSES_MODELS: Record<string, ModelFit> = {
  round: { file: "glasses_round", width: 2.1, y: { middle: 0.12 }, z: { front: 1.2 } },
  shades: { file: "glasses_shades", width: 2.1, y: { middle: 0.12 }, z: { front: 1.2 } },
  shield: { file: "glasses_shield", width: 2.12, y: { middle: 0.12 }, z: { front: 1.22 } },
  goggles: { file: "glasses_goggles", width: 2.25, y: { middle: 0.12 }, z: { front: 1.28 } },
  // Cam sağ gözde; zinciri aşağı sarkar (orta, camın biraz sağı ve altı).
  monocle: {
    file: "glasses_monocle",
    width: 0.8,
    x: 0.47,
    y: { middle: -0.24 },
    z: { front: 1.22 },
  },
};

/**
 * Kemer (r = bel yarı eni değil, bel eni; derinlik ayrıca ölçeklenir) ve atkı (r = boyun yarıçapı).
 * Zincirli kemer ve alet kemeri kodla çizilir.
 */
const BELT_MODELS: Record<string, ModelFit> = {
  belt: {
    file: "belt",
    width: 2.08,
    y: { middle: 0 },
    z: { middle: 0 },
    rotate: [Math.PI / 2, 0, 0],
  },
  // Önde düğümlü, ucu sarkan kuşak.
  sash: { file: "belt_sash", width: 2.1, y: { middle: -0.9 }, z: { middle: 0.05 } },
};

export const SCARF_FIT: ModelFit = {
  file: "scarf",
  width: 1.85,
  y: { middle: -0.2 },
  z: { middle: 0.2 },
};

/** Kolye (ring slotu): boyun anchor'ında, atkıyla aynı çevrede durur; r = boyun yarıçapı. */
export const NECKLACE_FIT: ModelFit = {
  file: "necklace",
  width: 1.55,
  y: { middle: -0.32 },
  // Giysinin (kazak, zırh) üstünde dursun diye göğüsten biraz önde.
  z: { middle: 0.26 },
  // Dik duran halka boyun çevresine yatırılır; önü göğse doğru biraz sarkar.
  rotate: [-1.0, 0, 0],
};

/**
 * Küpeler: modelde iki küpe tek parçaydı; tek küpe ayrılıp kaydedildi (`assets/accessories/LICENSE.txt`).
 * Orijin kulak memesidir; sol kulakta x aynalanır. Halka yanaktan bakınca görünecek şekilde dikilir.
 */
const EARRING_MODELS: Record<string, ModelFit> = {
  hoop: {
    file: "earring_hoop",
    width: 0.36,
    scaleBy: "max",
    y: { middle: -0.16 },
    z: { middle: 0 },
    rotate: [0, 0, Math.PI / 2],
  },
  stud: {
    file: "earring_stud",
    width: 0.26,
    scaleBy: "max",
    x: 0.08,
    y: { middle: -0.02 },
    z: { middle: 0 },
  },
};

export function modelFitFor(def: Pick<AccessoryDef, "slot" | "look">): ModelFit | null {
  if (def.slot === "hat") return HAT_MODELS[def.look.style] ?? null;
  if (def.slot === "glasses") return GLASSES_MODELS[def.look.style] ?? null;
  if (def.slot === "ring") return NECKLACE_FIT;
  if (def.slot === "earring") return EARRING_MODELS[def.look.style] ?? null;
  if (def.slot === "belt") return BELT_MODELS[def.look.style] ?? null;
  if (def.slot === "scarf") return SCARF_FIT;
  return null;
}

export const MODEL_FILES: readonly string[] = [
  ...Object.values(HAT_MODELS),
  ...Object.values(GLASSES_MODELS),
  NECKLACE_FIT,
  ...Object.values(EARRING_MODELS),
  ...Object.values(BELT_MODELS),
  SCARF_FIT,
].map((m) => m.file);
