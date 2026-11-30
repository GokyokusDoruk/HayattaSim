import type { Action } from "./pose";

/**
 * İş animasyonu → animasyon kütüphanesi klibi (Quaternius Universal Animation Library, CC0).
 * Kütüphanede birebir karşılığı olmayan hareketlerde (düşünme, para sayma, futbol, bayrak) gövde
 * klipten oynar, `override` ile listelenen uzuvlar eski prosedürel pozdan (`poseFor`) gelir; böylece
 * sahne objeleri (top, para, bayrak) hareketle aynı zamanda kalır.
 */
export type LimbGroup = "armL" | "armR" | "legs" | "head";

export interface ActionClip {
  /** Klip; yoksa poz tamamen prosedürel (`poseFor`). */
  clip?: string;
  /**
   * Sırayla dönen klipler (2026-11-30): karakter tek bir hareketi sonsuza dek tekrarlamasın, her
   * `cycleSeconds` saniyede yumuşak geçişle sıradakine geçer. İlki `clip` ile aynıdır.
   */
  cycle?: readonly string[];
  cycleSeconds?: number;
  /** Klip hızı çarpanı. */
  speed?: number;
  override?: readonly LimbGroup[];
}

export const ACTION_CLIPS: Record<Action, ActionClip> = {
  // Boşta: normal duruş ile kollarını kavuşturup bekleme arasında gidip gelir (UAL2).
  idle: { clip: "Idle_Loop", cycle: ["Idle_Loop", "Idle_FoldArms_Loop"], cycleSeconds: 7 },
  run: { clip: "Jog_Fwd_Loop" },
  // Düşünme: kollar kavuşturulmuş tam vücut klibi; baş prosedürel olarak yana yatıp sallanır.
  think: { clip: "Idle_FoldArms_Loop", override: ["head"] },
  count: { clip: "Idle_Loop", override: ["armR", "armL", "head"] },
  sport: { clip: "Idle_Loop", override: ["legs", "armR", "armL"] },
  // Kütüphanedeki diz çökme klibi yere eğilip tamir ediyor; ibadet için dik diz çöküş prosedürel.
  pray: {},
  speech: { clip: "Idle_Talking_Loop", override: ["armR"] },
};

/** Animasyon dosyasında bulunan klipler (fit.py CLIPS ile aynı). */
export const AVAILABLE_CLIPS = [
  "Idle_Loop",
  "Jog_Fwd_Loop",
  "Idle_Talking_Loop",
  "Fixing_Kneeling",
  "Walk_Loop",
  "Interact",
  "Dance_Loop",
  "Idle_FoldArms_Loop",
] as const;
