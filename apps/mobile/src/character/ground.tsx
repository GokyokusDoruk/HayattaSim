import {
  ACCESSORY_RARITIES,
  ACCESSORY_RARITY_COLOR,
  type AccessoryDef,
  type AccessoryRarity,
} from "@hayattasim/shared";
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo } from "react";
import { AdditiveBlending, Color, ShaderMaterial } from "three";

/** Zeminde hale çıkan en düşük nadirlik: efsanevi ve üstü. */
const AURA_FROM: AccessoryRarity = "legendary";

/** Giyilenler arasındaki en yüksek nadirlik (hiç yoksa null). */
export function topRarity(worn: readonly (AccessoryDef | undefined)[]): AccessoryRarity | null {
  let best = -1;
  for (const def of worn) if (def) best = Math.max(best, ACCESSORY_RARITIES.indexOf(def.rarity));
  return best >= 0 ? (ACCESSORY_RARITIES[best] ?? null) : null;
}

/** Zemin halesi gösterilir mi: en nadir eşya efsanevi ya da üstüyse. */
export function hasAura(rarity: AccessoryRarity | null): rarity is AccessoryRarity {
  return (
    rarity !== null && ACCESSORY_RARITIES.indexOf(rarity) >= ACCESSORY_RARITIES.indexOf(AURA_FROM)
  );
}

const PLANE_VERTEX = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv * 2.0 - 1.0;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

const SHADOW_FRAGMENT = /* glsl */ `
varying vec2 vUv;
void main() {
  float d = dot(vUv, vUv);
  float a = 0.32 * exp(-d * 5.5);
  gl_FragColor = vec4(0.05, 0.07, 0.12, a);
}`;

const AURA_FRAGMENT = /* glsl */ `
uniform vec3 uColor;
uniform float uTime;
uniform float uStrength;
varying vec2 vUv;
void main() {
  float r = length(vUv);
  float angle = atan(vUv.y, vUv.x);
  // Nabız gibi atan ışık halkası ve içinde yavaşça dönen ışınlar.
  float pulse = 0.75 + 0.25 * sin(uTime * 2.4);
  float ring = exp(-pow((r - 0.72) * 9.0, 2.0)) * pulse;
  float rays = (0.5 + 0.5 * sin(angle * 8.0 + uTime * 0.9)) * exp(-r * r * 2.2) * 0.35;
  float a = (ring + rays) * uStrength * smoothstep(1.0, 0.85, r);
  gl_FragColor = vec4(uColor * a, a);
}`;

/**
 * Karakterin ayağının altında yumuşak gölge; en nadir eşyası efsanevi ya da üstüyse gölgenin
 * çevresinde o nadirliğin renginde ışık halkası.
 */
export function Ground({ radius, rarity }: { radius: number; rarity: AccessoryRarity | null }) {
  const shadow = useMemo(
    () =>
      new ShaderMaterial({
        vertexShader: PLANE_VERTEX,
        fragmentShader: SHADOW_FRAGMENT,
        transparent: true,
        depthWrite: false,
      }),
    [],
  );
  const aura = useMemo(
    () =>
      new ShaderMaterial({
        vertexShader: PLANE_VERTEX,
        fragmentShader: AURA_FRAGMENT,
        uniforms: {
          uColor: { value: new Color() },
          uTime: { value: 0 },
          uStrength: { value: 0 },
        },
        transparent: true,
        depthWrite: false,
        blending: AdditiveBlending,
      }),
    [],
  );
  useEffect(
    () => () => {
      shadow.dispose();
      aura.dispose();
    },
    [shadow, aura],
  );
  const glowing = hasAura(rarity);
  useEffect(() => {
    if (!glowing) return;
    aura.uniforms.uColor!.value.set(ACCESSORY_RARITY_COLOR[rarity]);
    // Daha nadir eşyada halka daha parlak.
    const step = ACCESSORY_RARITIES.indexOf(rarity) - ACCESSORY_RARITIES.indexOf(AURA_FROM);
    aura.uniforms.uStrength!.value = 0.55 + step * 0.22;
  }, [aura, glowing, rarity]);
  useFrame(({ clock }) => {
    aura.uniforms.uTime!.value = clock.elapsedTime;
  });
  return (
    <group rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.002, 0]}>
      <mesh material={shadow} renderOrder={1}>
        <planeGeometry args={[radius * 2, radius * 2]} />
      </mesh>
      {glowing ? (
        <mesh material={aura} position={[0, 0, 0.001]} renderOrder={2}>
          <planeGeometry args={[radius * 2.6, radius * 2.6]} />
        </mesh>
      ) : null}
    </group>
  );
}
