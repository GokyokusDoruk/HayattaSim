import { Color, Vector3 } from "three";

import type { Action } from "./pose";

/**
 * Yüz ifadeleri (Doruk, 2026-12-07). Modelde yüz kemiği ya da biçim hedefi yok: ifade, ağız
 * çevresindeki deriyi, kaş parçasını ve göz kapağını gölgelendiricide (bağlama uzayında, deri
 * dönüşümünden önce) az miktarda kaydırarak verilir. Ölçüler modelin kendisinden alınır.
 */
export const EXPRESSIONS = ["neutral", "happy", "sad", "surprised", "focused"] as const;
export type Expression = (typeof EXPRESSIONS)[number];

/** İfadenin kasları (0..1; gülümseme −1 üzgün ağız, +1 gülen ağız). */
export interface FaceState {
  smile: number;
  open: number;
  browUp: number;
  browIn: number;
  browSad: number;
  squint: number;
}

export const EXPRESSION_FACE: Record<Expression, FaceState> = {
  neutral: { smile: 0.12, open: 0, browUp: 0, browIn: 0, browSad: 0, squint: 0 },
  happy: { smile: 1, open: 0.2, browUp: 0.3, browIn: 0, browSad: 0, squint: 0.5 },
  sad: { smile: -0.9, open: 0, browUp: 0, browIn: 0, browSad: 1, squint: 0.25 },
  surprised: { smile: 0, open: 1, browUp: 1, browIn: 0, browSad: 0, squint: 0 },
  focused: { smile: -0.15, open: 0, browUp: 0, browIn: 0.9, browSad: 0, squint: 0.35 },
};

/** İş yaparken yüz: koşu, spor, hesap ve düşünme odaklı; konuşma güler; ibadet sakin. */
export function expressionForAction(action: Action | undefined): Expression {
  switch (action) {
    case "run":
    case "sport":
    case "count":
    case "think":
      return "focused";
    case "speech":
    case "cheer":
      return "happy";
    case "sulk":
      return "sad";
    default:
      return "neutral";
  }
}

/** Yüz ölçüleri (bağlama uzayı): ağız ortası ve köşesi, sağ göz merkezi ve yarıçapı, kaş eni. */
export interface FaceLandmarks {
  mouth: Vector3;
  corner: number;
  eye: Vector3;
  eyeR: number;
  browW: number;
}

type Points = {
  count: number;
  getX(i: number): number;
  getY(i: number): number;
  getZ(i: number): number;
};

function boundsOf(p: Points) {
  const min = new Vector3(Infinity, Infinity, Infinity);
  const max = new Vector3(-Infinity, -Infinity, -Infinity);
  for (let i = 0; i < p.count; i++) {
    min.min(new Vector3(p.getX(i), p.getY(i), p.getZ(i)));
    max.max(new Vector3(p.getX(i), p.getY(i), p.getZ(i)));
  }
  return { min, max };
}

/**
 * Yüz ölçüleri: gözler göz parçasının kutusundan; ağız, yüzün orta çizgisinde burun ucunun altındaki
 * en derin nokta (dudak arası); ağız köşesi, o derinlikteki köşelerin en dışı. Bulunamazsa null.
 */
export function faceLandmarks(
  body: Points,
  eyes: Points,
  brows: Points | null,
): FaceLandmarks | null {
  const e = boundsOf(eyes);
  if (!Number.isFinite(e.min.x)) return null;
  const eyeHalf = (e.max.x - e.min.x) / 2;
  const eyeY = (e.min.y + e.max.y) / 2;
  const eyeR = (e.max.y - e.min.y) / 2;
  // Sağ göz merkezi: sağ yarıdaki köşelerin ortası.
  let ex = 0;
  let ez = 0;
  let n = 0;
  for (let i = 0; i < eyes.count; i++) {
    if (eyes.getX(i) <= 0) continue;
    ex += eyes.getX(i);
    ez += eyes.getZ(i);
    n++;
  }
  if (n === 0) return null;
  const eye = new Vector3(ex / n, eyeY, ez / n);

  // Yüzün orta çizgisi: göz hizasından çeneye kadar, önde.
  const strip: Vector3[] = [];
  for (let i = 0; i < body.count; i++) {
    const v = new Vector3(body.getX(i), body.getY(i), body.getZ(i));
    if (Math.abs(v.x) < eyeHalf * 0.12 && v.y < eyeY && v.y > eyeY - eyeHalf * 3.2 && v.z > 0) {
      strip.push(v);
    }
  }
  if (strip.length < 5) return null;
  const nose = strip.reduce((a, v) => (v.z > a.z ? v : a));
  // Dudak arası: burun ucunun altında, burun-çene aralığının üst yarısındaki en derin nokta.
  const lipZone = strip.filter((v) => v.y < nose.y - eyeHalf * 0.3 && v.y > nose.y - eyeHalf * 1.3);
  if (lipZone.length === 0) return null;
  const slit = lipZone.reduce((a, v) => (v.z < a.z ? v : a));
  let corner = 0;
  for (let i = 0; i < body.count; i++) {
    const x = body.getX(i);
    if (
      x > 0 &&
      Math.abs(body.getY(i) - slit.y) < eyeHalf * 0.1 &&
      Math.abs(body.getZ(i) - slit.z) < eyeHalf * 0.07
    ) {
      corner = Math.max(corner, x);
    }
  }
  if (corner < eyeHalf * 0.2) corner = eyeHalf * 0.55;
  const browW = brows ? Math.max(eyeHalf, boundsOf(brows).max.x) : eyeHalf * 1.25;
  return { mouth: new Vector3(0, slit.y, slit.z), corner, eye, eyeR, browW };
}

/** Gölgelendiricideki ifade değerleri (paylaşılan nesneler: değer değişince ek derleme olmaz). */
export interface FaceUniforms {
  uSmile: { value: number };
  uOpen: { value: number };
  uBrowUp: { value: number };
  uBrowIn: { value: number };
  uBrowSad: { value: number };
  uLidTop: { value: number };
  uLidLow: { value: number };
  uMouth: { value: Vector3 };
  uCorner: { value: number };
  uEye: { value: Vector3 };
  uEyeR: { value: number };
  uBrowW: { value: number };
  uLidColor: { value: Color };
}

export function faceUniforms(face: FaceLandmarks, lidColor: Color): FaceUniforms {
  return {
    uSmile: { value: 0 },
    uOpen: { value: 0 },
    uBrowUp: { value: 0 },
    uBrowIn: { value: 0 },
    uBrowSad: { value: 0 },
    uLidTop: { value: 0 },
    uLidLow: { value: 0 },
    uMouth: { value: face.mouth.clone() },
    uCorner: { value: face.corner },
    uEye: { value: face.eye.clone() },
    uEyeR: { value: face.eyeR },
    uBrowW: { value: face.browW },
    uLidColor: { value: lidColor },
  };
}

type Shader = {
  uniforms: Record<string, { value: unknown }>;
  vertexShader: string;
  fragmentShader: string;
};

/** Deride ağız: köşeler gülünce kalkar, üzülünce iner; şaşkınlıkta alt dudak ve çene iner. */
export function addMouth(shader: Shader, u: FaceUniforms): void {
  Object.assign(shader.uniforms, {
    uSmile: u.uSmile,
    uOpen: u.uOpen,
    uMouth: u.uMouth,
    uCorner: u.uCorner,
  });
  shader.vertexShader = shader.vertexShader
    .replace(
      "#include <common>",
      `#include <common>
uniform float uSmile;
uniform float uOpen;
uniform vec3 uMouth;
uniform float uCorner;
vec3 mouthOffset(vec3 p) {
  vec3 q = p - uMouth;
  float front = smoothstep(-0.035, -0.005, q.z);
  float ax = abs(q.x) / uCorner;
  float w = exp(-(pow(q.x / (uCorner * 1.7), 2.0) + pow(q.y / (uCorner * 1.1), 2.0))) * front;
  float cw = min(ax * ax, 1.6);
  vec3 o = vec3(0.0);
  o.y += uSmile * uCorner * 0.26 * cw * w;
  o.x += uSmile * uCorner * 0.1 * sign(q.x) * min(ax, 1.4) * w;
  o.z -= abs(uSmile) * uCorner * 0.08 * cw * w;
  float below = smoothstep(uCorner * 0.04, -uCorner * 0.12, q.y);
  float wj = exp(-(pow(q.x / (uCorner * 1.5), 2.0) + pow((q.y + uCorner * 0.5) / (uCorner * 1.5), 2.0))) * front;
  o.y -= uOpen * uCorner * 0.3 * below * wj;
  return o;
}`,
    )
    .replace(
      "#include <begin_vertex>",
      "#include <begin_vertex>\ntransformed += mouthOffset(position);",
    );
}

/** Kaşlar: şaşkınlıkta kalkar, odaklanınca iç uçlar iner ve yaklaşır, üzgünken iç uçlar kalkar. */
export function addBrows(shader: Shader, u: FaceUniforms): void {
  Object.assign(shader.uniforms, {
    uBrowUp: u.uBrowUp,
    uBrowIn: u.uBrowIn,
    uBrowSad: u.uBrowSad,
    uBrowW: u.uBrowW,
  });
  shader.vertexShader = shader.vertexShader
    .replace(
      "#include <common>",
      `#include <common>
uniform float uBrowUp;
uniform float uBrowIn;
uniform float uBrowSad;
uniform float uBrowW;
vec3 browOffset(vec3 p) {
  float ax = clamp(abs(p.x) / uBrowW, 0.0, 1.0);
  float inner = 1.0 - ax;
  float dy = uBrowUp * uBrowW * 0.13
    - uBrowIn * uBrowW * 0.11 * inner
    + uBrowSad * uBrowW * 0.14 * inner * inner
    - uBrowSad * uBrowW * 0.03 * ax;
  float dx = -uBrowIn * uBrowW * 0.035 * sign(p.x) * inner;
  // Alın geriye eğimli: kalkan kaş biraz geri gider (alından kopmasın).
  return vec3(dx, dy, -max(dy, 0.0) * 0.3);
}`,
    )
    .replace(
      "#include <begin_vertex>",
      "#include <begin_vertex>\ntransformed += browOffset(position);",
    );
}

/**
 * Göz kapakları: göz küresinin üst (ve kısınca alt) kısmı ten rengine boyanır; kırpışta üst kapak
 * iner. Kapak kenarında ince koyu kirpik çizgisi.
 */
export function addLids(shader: Shader, u: FaceUniforms): void {
  Object.assign(shader.uniforms, {
    uLidTop: u.uLidTop,
    uLidLow: u.uLidLow,
    uEye: u.uEye,
    uEyeR: u.uEyeR,
    uLidColor: u.uLidColor,
  });
  shader.vertexShader = shader.vertexShader
    .replace("#include <common>", "#include <common>\nvarying vec3 vEyeP;")
    .replace("#include <begin_vertex>", "#include <begin_vertex>\nvEyeP = position;");
  shader.fragmentShader = shader.fragmentShader
    .replace(
      "#include <common>",
      `#include <common>
varying vec3 vEyeP;
uniform float uLidTop;
uniform float uLidLow;
uniform vec3 uEye;
uniform float uEyeR;
uniform vec3 uLidColor;`,
    )
    .replace(
      "#include <map_fragment>",
      `#include <map_fragment>
{
  float ey = (vEyeP.y - uEye.y) / uEyeR;
  float top = 1.02 - 1.9 * uLidTop;
  float low = -1.02 + 1.0 * uLidLow;
  float lash = smoothstep(0.16, 0.0, abs(ey - top)) * step(ey, top);
  if (ey > top || ey < low) diffuseColor.rgb = uLidColor;
  else diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.08, 0.06, 0.05), lash * 0.85);
}`,
    );
}

/** Kırpış: 2.5–5 sn arayla, 0.14 sn sürer. Dönen değer üst kapağın inişi (0..1). */
export function blinkAt(seconds: number): number {
  const period = 3.7;
  const cycle = Math.floor(seconds / period);
  // Her döngüde kırpışın yeri biraz kayar (makine gibi düzenli olmasın).
  const offset = (((Math.sin(cycle * 12.9898) * 43758.5453) % 1) + 1) % 1;
  const t = seconds - cycle * period - offset * 1.2;
  const d = 0.14;
  if (t < 0 || t > d) return 0;
  return Math.sin((t / d) * Math.PI);
}

/** Yüz değerlerini hedefe yumuşakça yaklaştırır ve gölgelendiriciye yazar. */
export function stepFace(
  u: FaceUniforms,
  current: FaceState,
  target: FaceState,
  delta: number,
  seconds: number,
): void {
  const k = 1 - Math.exp(-delta * 7);
  for (const key of Object.keys(current) as (keyof FaceState)[]) {
    current[key] += (target[key] - current[key]) * k;
  }
  u.uSmile.value = current.smile;
  u.uOpen.value = current.open;
  u.uBrowUp.value = current.browUp;
  u.uBrowIn.value = current.browIn;
  u.uBrowSad.value = current.browSad;
  u.uLidLow.value = current.squint;
  // Kısınca ve üzgünken üst kapak da biraz iner; şaşkınken kırpılmaz.
  const rest = Math.max(current.squint * 0.35, current.browSad * 0.2);
  u.uLidTop.value = Math.max(rest, current.browUp > 0.6 ? 0 : blinkAt(seconds));
}
