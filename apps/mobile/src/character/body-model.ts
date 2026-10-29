import type { Gender, LifeStage, SkinTone } from "@hayattasim/shared";

/** Üç gövde: çocukluk bebek, gençlik çocuk, yetişkinlik ve sonrası yetişkin (Doruk). */
export type BodyKind = "baby" | "child" | "adult";

export function bodyKindOf(stage: LifeStage): BodyKind {
  if (stage === "childhood") return "baby";
  if (stage === "youth") return "child";
  return "adult";
}

/** Açıktan koyuya ten renkleri. */
export const SKIN_COLORS: Record<SkinTone, string> = {
  tone1: "#fde3cf",
  tone2: "#f5c9a6",
  tone3: "#e0a87c",
  tone4: "#b97f56",
  tone5: "#8a5a3b",
  tone6: "#5b3a27",
};

/** Saç rengi: yaşlılıkta kırlaşır, diğer dönemlerde koyu kahve. */
export function hairColorOf(stage: LifeStage): string {
  return stage === "oldAge" ? "#c9ccd1" : "#3b2a20";
}

export const UNDERWEAR_COLOR = "#f2f3f5";
export const UNDERWEAR_TRIM = "#2b2f36";

/**
 * Bir gövdenin ölçüleri (metre ölçeğinde; ayak tabanı y=0). Yükseklikler kapsülün toplam boyudur.
 * Bebek: büyük kafa, kısa uzuvlar; çocuk: arada; yetişkin: gerçekçi oran. Kadında omuz dar, kalça geniş.
 */
export interface BodyDimensions {
  kind: BodyKind;
  headR: number;
  legH: number;
  legR: number;
  torsoH: number;
  /** Gövdenin yarı genişliği (x) ve derinliği (z). */
  torsoW: number;
  torsoD: number;
  armH: number;
  armR: number;
  /** Kalçanın yarı genişliği (alt giyim ve bacak aralığı için). */
  hipW: number;
  /** Toplam boy (başın tepesine kadar). */
  height: number;
}

const ADULT = { headR: 0.17, legH: 0.85, legR: 0.09, torsoH: 0.62, armH: 0.62, armR: 0.065 };
const KIND_SCALE: Record<BodyKind, { body: number; head: number; limb: number; width: number }> = {
  baby: { body: 0.45, head: 2.1, limb: 1.6, width: 1.35 },
  child: { body: 0.72, head: 1.3, limb: 1.2, width: 1.1 },
  adult: { body: 1, head: 1, limb: 1, width: 1 },
};

export function bodyDimensions(kind: BodyKind, gender: Gender): BodyDimensions {
  const { body, head, limb, width } = KIND_SCALE[kind];
  const female = gender === "female";
  // Çocuk ve bebekte cinsiyet farkı küçüktür.
  const dimorphism = kind === "adult" ? 1 : kind === "child" ? 0.5 : 0.2;
  const shoulder = 0.2 * (1 + (female ? -0.12 : 0.1) * dimorphism);
  const hip = 0.17 * (1 + (female ? 0.14 : -0.04) * dimorphism);
  const headR = ADULT.headR * body * head * (female ? 0.96 : 1);
  const legH = ADULT.legH * body * (kind === "baby" ? 0.8 : 1);
  const torsoH = ADULT.torsoH * body * (kind === "baby" ? 1.15 : 1);
  return {
    kind,
    headR,
    legH,
    legR: ADULT.legR * body * limb * (female ? 0.95 : 1),
    torsoH,
    torsoW: shoulder * body * width,
    torsoD: 0.12 * body * (kind === "baby" ? 1.3 : 1),
    armH: ADULT.armH * body * (kind === "baby" ? 0.8 : 1),
    armR: ADULT.armR * body * limb,
    hipW: hip * body * width,
    height: legH + torsoH + headR * 2,
  };
}

/**
 * Eklem iskeleti ölçüleri (kalça noktasından başlayarak): bacaklar kalçadan aşağı, gövde ve kollar
 * yukarı kurulur. Ayak tabanı y = -legH'dır (kalça y = legH'de durur).
 */
export interface Rig {
  legGap: number;
  footH: number;
  thigh: number;
  shin: number;
  shoulderX: number;
  shoulderY: number;
  upperArm: number;
  foreArm: number;
  /** Baş merkezinin kalçaya göre yüksekliği. */
  headY: number;
  neckH: number;
}

export function rigOf(d: BodyDimensions): Rig {
  const footH = d.legR * 1.05;
  const leg = d.legH - footH;
  return {
    legGap: d.hipW * 0.52,
    footH,
    thigh: leg * 0.5,
    shin: leg * 0.5,
    shoulderX: d.torsoW * 1.0 + d.armR * 0.7,
    shoulderY: d.torsoH * 0.9,
    upperArm: d.armH * 0.46,
    foreArm: d.armH * 0.44,
    headY: d.torsoH + d.headR * 0.85,
    neckH: d.headR * 0.55,
  };
}

/** Rengi koyulaştırır/açar (`amount` -1..1); dudak, burun deliği gibi ten tonlarını türetmek için. */
export function shade(hex: string, amount: number): string {
  const n = parseInt(hex.slice(1), 16);
  const ch = (shift: number) => {
    const v = (n >> shift) & 255;
    const out = amount < 0 ? v * (1 + amount) : v + (255 - v) * amount;
    return Math.max(0, Math.min(255, Math.round(out)));
  };
  return `#${[16, 8, 0].map((s) => ch(s).toString(16).padStart(2, "0")).join("")}`;
}
