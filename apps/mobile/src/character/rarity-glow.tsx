import {
  ACCESSORY_RARITY_ACCENT,
  ACCESSORY_RARITY_COLOR,
  type AccessoryDef,
  type AccessoryRarity,
} from "@hayattasim/shared";
import { useFrame } from "@react-three/fiber";
import { type ReactNode, useRef } from "react";
import type { Group, Material, Mesh, MeshStandardMaterial } from "three";

import { Sparkles } from "./sparkles";

/**
 * Nadirlik görünüşü (Doruk, 2026-12-07): eşyanın rengini nadirliği belirler; daha nadir eşya daha
 * ışıltılıdır. Değer, malzemenin kendi renginde ışıma gücüdür (0: hiç). Efsanevi ve üstü yavaşça
 * nabız gibi parlar.
 */
export const RARITY_GLOW: Record<AccessoryRarity, number> = {
  junk: 0,
  common: 0,
  uncommon: 0.05,
  rare: 0.12,
  epic: 0.2,
  legendary: 0.3,
  mythic: 0.42,
  exotic: 0.55,
};

/** Parlaklık nabzı: genlik (ışıma gücüne oran) ve hız (rad/sn). */
const PULSE: Partial<Record<AccessoryRarity, { amp: number; speed: number }>> = {
  legendary: { amp: 0.35, speed: 2 },
  mythic: { amp: 0.5, speed: 2.6 },
  exotic: { amp: 0.6, speed: 3.2 },
};

export function rarityGlowAt(rarity: AccessoryRarity, seconds: number): number {
  const base = RARITY_GLOW[rarity];
  const pulse = PULSE[rarity];
  return pulse ? base * (1 + pulse.amp * Math.sin(seconds * pulse.speed)) : base;
}

/** Eşyanın görünüşü nadirlik renklerine boyanır (ana renk + vurgu); şekil ve stil aynı kalır. */
export function rarityLook(def: AccessoryDef): AccessoryDef {
  return {
    ...def,
    look: {
      ...def.look,
      color: ACCESSORY_RARITY_COLOR[def.rarity],
      accent: ACCESSORY_RARITY_ACCENT[def.rarity],
    },
  };
}

interface Saved {
  emissive: number;
  roughness: number;
  metalness: number;
  own: boolean;
}

function standard(m: Material): MeshStandardMaterial | null {
  return (m as MeshStandardMaterial).isMeshStandardMaterial ? (m as MeshStandardMaterial) : null;
}

/** Malzemeyi nadirliğe göre parlatır; kendi ışıması olan parça (hale) olduğu gibi kalır. */
export function applyGlow(material: MeshStandardMaterial, rarity: AccessoryRarity, k: number) {
  const data = material.userData as { glow?: Saved };
  data.glow ??= {
    emissive: material.emissiveIntensity,
    roughness: material.roughness,
    metalness: material.metalness,
    own: material.emissive.getHex() !== 0 && material.emissiveIntensity > 0,
  };
  const saved = data.glow;
  if (saved.own) return;
  const base = RARITY_GLOW[rarity];
  material.emissive.copy(material.color);
  material.emissiveIntensity = k;
  // Nadir eşya biraz daha parlak yüzeyli ve metalik görünür.
  material.roughness = saved.roughness * (1 - Math.min(0.6, base * 1.1));
  material.metalness = Math.max(saved.metalness, Math.min(0.6, base * 1.1));
}

/**
 * İçindeki tüm parçaları nadirliğe göre parlatır (yüklenen modeller sonradan gelse de) ve nadir
 * eşyanın çevresinde parıltılar uçurur.
 */
export function Glow({
  rarity,
  children,
}: {
  rarity: AccessoryRarity | undefined;
  children: ReactNode;
}) {
  const ref = useRef<Group>(null);
  useFrame(({ clock }) => {
    const group = ref.current;
    if (!group || !rarity) return;
    const k = rarityGlowAt(rarity, clock.elapsedTime);
    group.traverse((o) => {
      const mesh = o as Mesh;
      if (!mesh.isMesh) return;
      const list = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const m of list) {
        const mat = standard(m);
        if (mat) applyGlow(mat, rarity, k);
      }
    });
  });
  return (
    <group ref={ref}>
      {children}
      <Sparkles rarity={rarity} />
    </group>
  );
}
