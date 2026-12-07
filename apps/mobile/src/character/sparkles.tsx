import { ACCESSORY_RARITY_COLOR, type AccessoryRarity } from "@hayattasim/shared";
import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import {
  AdditiveBlending,
  Box3,
  BufferAttribute,
  BufferGeometry,
  Color,
  type Mesh,
  type Object3D,
  type PerspectiveCamera,
  type Points,
  ShaderMaterial,
  Vector3,
} from "three";

/**
 * Nadirlik efektleri (Doruk, 2026-12-07: "görsel olarak kaliteli gözüksün"): nadir eşyanın çevresinde
 * eşyanın nadirlik renginde parıltılar yükselip söner. Daha nadir eşyada parıltı daha çok ve daha
 * iri; sıradan ve sıra dışı eşyada hiç yok.
 */
export const SPARKLE_COUNT: Record<AccessoryRarity, number> = {
  junk: 0,
  common: 0,
  uncommon: 0,
  rare: 3,
  epic: 6,
  legendary: 10,
  mythic: 14,
  exotic: 20,
};

/** Parıltı boyu, eşya kutusunun köşegenine oran (en az/en çok, dünya birimi). */
const SIZE_RATIO = 0.16;
const SIZE_MIN = 0.014;
const SIZE_MAX = 0.05;

const VERTEX = /* glsl */ `
attribute vec4 aSeed;
uniform vec3 uMin;
uniform vec3 uSize;
uniform float uTime;
uniform float uPx;
varying float vAlpha;
void main() {
  // Her parıltı kendi hızında yükselir; ömrünün başında belirir, sonunda söner.
  float t = fract(aSeed.w + uTime * (0.16 + 0.14 * aSeed.x));
  vec3 p = uMin + uSize * vec3(aSeed.x, fract(aSeed.y + t * 0.35), aSeed.z);
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  float life = sin(t * 3.14159);
  vAlpha = life * life;
  gl_PointSize = uPx * (0.55 + 0.9 * fract(aSeed.z * 7.13)) * life / max(0.05, -mv.z);
}`;

const FRAGMENT = /* glsl */ `
uniform vec3 uColor;
varying float vAlpha;
void main() {
  vec2 c = gl_PointCoord * 2.0 - 1.0;
  float d = dot(c, c);
  // Yuvarlak öz + dört kollu yıldız ışını.
  float core = exp(-d * 9.0);
  float rays = exp(-abs(c.x) * 16.0) * exp(-abs(c.y) * 2.6) + exp(-abs(c.y) * 16.0) * exp(-abs(c.x) * 2.6);
  float a = (core + rays * 0.75) * vAlpha;
  if (a < 0.01) discard;
  gl_FragColor = vec4(mix(uColor, vec3(1.0), core * 0.55) * a, a);
}`;

function makeGeometry(count: number): BufferGeometry {
  const seeds = new Float32Array(count * 4);
  // Sabit tohum: her açılışta aynı dağılım (titreşim ya da sıçrama olmasın).
  let s = 12345;
  const rnd = () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
  for (let i = 0; i < seeds.length; i++) seeds[i] = rnd();
  const geometry = new BufferGeometry();
  geometry.setAttribute("aSeed", new BufferAttribute(seeds, 4));
  // Konum kabarcığı kullanılmaz ama three.js çizim sayısı için ister.
  geometry.setAttribute("position", new BufferAttribute(new Float32Array(count * 3), 3));
  return geometry;
}

/**
 * Kutunun içinde yükselen parıltılar. `box` yoksa, bu bileşenin ebeveynindeki (kardeş) parçaların
 * kutusu ölçülür; yüklenen modeller sonradan geldiği için ölçüm ara ara tazelenir.
 */
export function Sparkles({ rarity, box }: { rarity: AccessoryRarity | undefined; box?: Box3 }) {
  const count = rarity ? SPARKLE_COUNT[rarity] : 0;
  if (!rarity || count === 0) return null;
  return <SparkleField rarity={rarity} count={count} box={box} />;
}

function SparkleField({
  rarity,
  count,
  box,
}: {
  rarity: AccessoryRarity;
  count: number;
  box: Box3 | undefined;
}) {
  const ref = useRef<Points>(null);
  const camera = useThree((s) => s.camera) as PerspectiveCamera;
  const size = useThree((s) => s.size);
  const geometry = useMemo(() => makeGeometry(count), [count]);
  const material = useMemo(
    () =>
      new ShaderMaterial({
        vertexShader: VERTEX,
        fragmentShader: FRAGMENT,
        uniforms: {
          uMin: { value: new Vector3() },
          uSize: { value: new Vector3() },
          uTime: { value: 0 },
          uPx: { value: 0 },
          uColor: { value: new Color(ACCESSORY_RARITY_COLOR[rarity]) },
        },
        transparent: true,
        depthWrite: false,
        blending: AdditiveBlending,
      }),
    [rarity],
  );
  useEffect(
    () => () => {
      geometry.dispose();
      material.dispose();
    },
    [geometry, material],
  );
  const measured = useRef({ box: new Box3(), at: -1 });
  useFrame(({ clock }) => {
    const points = ref.current;
    if (!points) return;
    const u = material.uniforms;
    let target = box;
    if (!target) {
      // Kardeş parçaların kutusu (bu bileşenin kendi yerel ekseninde), saniyede bir tazelenir.
      if (clock.elapsedTime - measured.current.at > 1) {
        measured.current.at = clock.elapsedTime;
        localBox(points.parent, points, measured.current.box);
      }
      target = measured.current.box;
    }
    if (target.isEmpty()) {
      points.visible = false;
      return;
    }
    points.visible = true;
    // Parıltılar eşyanın biraz dışına da taşar.
    const pad = target.getSize(new Vector3()).multiplyScalar(0.18);
    u.uMin!.value.copy(target.min).sub(pad);
    u.uSize!.value.copy(target.max).add(pad).sub(u.uMin!.value);
    u.uTime!.value = clock.elapsedTime;
    const world = points.getWorldScale(new Vector3()).y;
    const diag = u.uSize!.value.length();
    const sizeWorld = Math.min(SIZE_MAX, Math.max(SIZE_MIN, diag * SIZE_RATIO)) * world;
    const fov = ((camera.fov ?? 32) * Math.PI) / 180;
    u.uPx!.value = (sizeWorld * size.height) / (2 * Math.tan(fov / 2));
  });
  return (
    <points
      ref={ref}
      geometry={geometry}
      material={material}
      frustumCulled={false}
      renderOrder={5}
    />
  );
}

/** `root` altındaki ağların (`skip` hariç) kutusu, `root`'un yerel ekseninde. */
function localBox(root: Object3D | null, skip: Object3D, out: Box3): void {
  out.makeEmpty();
  if (!root) return;
  root.updateWorldMatrix(true, true);
  const inverse = root.matrixWorld.clone().invert();
  const part = new Box3();
  root.traverse((o) => {
    if (o === skip || !(o as Mesh).isMesh || !o.visible) return;
    const mesh = o as Mesh;
    if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
    const bb = mesh.geometry.boundingBox;
    if (!bb) return;
    part.copy(bb).applyMatrix4(mesh.matrixWorld).applyMatrix4(inverse);
    out.union(part);
  });
}
