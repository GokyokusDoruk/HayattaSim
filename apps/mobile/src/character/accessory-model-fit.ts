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
};

const GLASSES_MODELS: Record<string, ModelFit> = {
  round: { file: "glasses_round", width: 2.1, y: { middle: 0.12 }, z: { front: 1.2 } },
  shades: { file: "glasses_shades", width: 2.1, y: { middle: 0.12 }, z: { front: 1.2 } },
  shield: { file: "glasses_shield", width: 2.12, y: { middle: 0.12 }, z: { front: 1.22 } },
  goggles: { file: "glasses_goggles", width: 2.25, y: { middle: 0.12 }, z: { front: 1.28 } },
};

/** Kolye (ring slotu): boyun anchor'ında, atkıyla aynı çevrede durur; r = boyun yarıçapı. */
export const NECKLACE_FIT: ModelFit = {
  file: "necklace",
  width: 1.75,
  y: { middle: -0.3 },
  z: { middle: 0.1 },
  // Dik duran halka boyun çevresine yatırılır; önü göğse doğru biraz sarkar.
  rotate: [-0.85, 0, 0],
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
  return null;
}

export const MODEL_FILES: readonly string[] = [
  ...Object.values(HAT_MODELS),
  ...Object.values(GLASSES_MODELS),
  NECKLACE_FIT,
  ...Object.values(EARRING_MODELS),
].map((m) => m.file);
