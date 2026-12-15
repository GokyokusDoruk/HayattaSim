import { ACCESSORY_RARITY_COLOR, type AccessoryDef } from "@hayattasim/shared";
import { useMemo } from "react";

import { torsoPoints } from "./body-geometry";
import { rarityLook } from "./rarity-glow";
import { type BodyDimensions, type Rig, shade } from "./body-model";

/** Giyilen aksesuarlar slotlara göre; karakter iskeleti her eklemde ilgili parçayı çizer. */
export interface WearSet {
  hat?: AccessoryDef;
  top?: AccessoryDef;
  earring?: AccessoryDef;
  ring?: AccessoryDef;
  bottom?: AccessoryDef;
  shoes?: AccessoryDef;
  glasses?: AccessoryDef;
  belt?: AccessoryDef;
  scarf?: AccessoryDef;
}

/**
 * Hiçbir şey giyilmemiş slotta karakter iç çamaşırıyla görünmesin diye (Doruk, 2026-11-30) yalnız
 * görünüş için sade bir kıyafet: tişört, kumaş pantolon, spor ayakkabı. Envantere ya da bonusa girmez.
 */
const BASIC_OUTFIT: Pick<Required<WearSet>, "top" | "bottom" | "shoes"> = {
  top: basic("top", "shirt", "#5b7db1", { tr: "Tişört", en: "T-shirt" }),
  bottom: basic("bottom", "pants", "#3b4252", { tr: "Pantolon", en: "Trousers" }),
  shoes: basic("shoes", "sneaker", "#f1f3f5", { tr: "Spor ayakkabı", en: "Sneakers" }),
};

function basic(
  slot: "top" | "bottom" | "shoes",
  style: string,
  color: string,
  name: AccessoryDef["name"],
): AccessoryDef {
  return {
    id: `basic-${slot}`,
    slot,
    rarity: "common",
    name,
    category: "physical",
    look: { style, color },
  };
}

export function wearSet(items: readonly AccessoryDef[]): WearSet {
  const set: WearSet = {};
  // Rengi nadirlik belirler (Doruk, 2026-12-07); sade kıyafet kendi renginde kalır.
  for (const def of items) set[def.slot] = rarityLook(def);
  // Tam vücut üst giysi (takım, cüppe) alt giyimi zaten gizler.
  set.top ??= BASIC_OUTFIT.top;
  set.bottom ??= BASIC_OUTFIT.bottom;
  set.shoes ??= BASIC_OUTFIT.shoes;
  return set;
}

const METAL = new Set(["armor", "welder", "facemask", "visor", "crown", "helmet", "boot"]);

function Mat({ color, style, emissive }: { color: string; style?: string; emissive?: number }) {
  const metal = style ? METAL.has(style) : false;
  return (
    <meshStandardMaterial
      color={color}
      metalness={metal ? 0.55 : 0.02}
      roughness={metal ? 0.35 : 0.8}
      {...(emissive ? { emissive: color, emissiveIntensity: emissive } : {})}
    />
  );
}

/* ----------------------------------------------------------------------------------------- */
/* Şapka / maske (baş merkezi orijin, yüz +z)                                                */
/* ----------------------------------------------------------------------------------------- */

export function HatWear({ def, dims }: { def: AccessoryDef | undefined; dims: BodyDimensions }) {
  if (!def) return null;
  const r = dims.headR;
  const { color, style } = def.look;
  const accent = def.look.accent ?? shade(color, -0.3);
  const dome = (radius = 1.12, theta = 0.56) => (
    <mesh position={[0, r * 0.01, -r * 0.01]} rotation={[-0.06, 0, 0]}>
      <sphereGeometry args={[r * radius * 0.95, 28, 18, 0, Math.PI * 2, 0, Math.PI * theta]} />
      <Mat color={color} style={style} />
    </mesh>
  );

  switch (style) {
    case "welder":
      return (
        <group>
          {dome(1.14, 0.62)}
          {/* Yüz siperi: koyu cam + parlayan yatay yarık */}
          <mesh position={[0, r * 0.02, r * 0.9]} scale={[1, 1, 0.5]}>
            <boxGeometry args={[r * 1.55, r * 0.95, r * 0.4]} />
            <Mat color={color} style={style} />
          </mesh>
          <mesh position={[0, r * 0.1, r * 1.12]}>
            <boxGeometry args={[r * 1.2, r * 0.3, r * 0.05]} />
            <meshStandardMaterial color="#0b1a12" emissive="#1f6b3a" emissiveIntensity={0.7} />
          </mesh>
          {[-1, 1].map((s) => (
            <mesh key={s} position={[s * r * 0.72, r * 0.02, r * 1.08]}>
              <sphereGeometry args={[r * 0.07, 8, 8]} />
              <Mat color={accent} style={style} />
            </mesh>
          ))}
          <mesh position={[0, -r * 0.62, r * 0.82]}>
            <boxGeometry args={[r * 1.1, r * 0.3, r * 0.3]} />
            <Mat color={color} style={style} />
          </mesh>
        </group>
      );
    case "facemask":
      return (
        <group>
          <mesh scale={[0.98, 1.08, 1.02]}>
            <sphereGeometry args={[r * 1.12, 28, 20]} />
            <Mat color={color} style={style} />
          </mesh>
          {/* Koyu yüz plakası */}
          <mesh position={[0, -r * 0.05, r * 0.86]} scale={[0.85, 1, 0.45]}>
            <sphereGeometry args={[r * 0.95, 24, 16]} />
            <Mat color={accent} style={style} />
          </mesh>
          {[-1, 1].map((s) => (
            <mesh
              key={s}
              position={[s * r * 0.34, r * 0.12, r * 1.06]}
              rotation={[0, 0, s * -0.18]}
            >
              <boxGeometry args={[r * 0.38, r * 0.1, r * 0.06]} />
              <meshStandardMaterial color="#aef6ff" emissive="#7de9ff" emissiveIntensity={1.4} />
            </mesh>
          ))}
          <mesh position={[0, -r * 0.45, r * 1.02]}>
            <boxGeometry args={[r * 0.36, r * 0.18, r * 0.06]} />
            <Mat color={color} style={style} />
          </mesh>
          {/* Alın çizgisi */}
          <mesh position={[0, r * 0.62, r * 0.78]} rotation={[0.5, 0, 0]}>
            <boxGeometry args={[r * 0.2, r * 0.5, r * 0.06]} />
            <Mat color={accent} style={style} />
          </mesh>
        </group>
      );
    case "beanie":
      return (
        <group position={[0, r * 0.01, -r * 0.01]} rotation={[-0.06, 0, 0]}>
          {/* Yalnız tepeyi örten kubbe; kafaya yapışık, alın ve yüz açık kalır */}
          <mesh>
            <sphereGeometry args={[r * 1.045, 28, 16, 0, Math.PI * 2, 0, Math.PI * 0.34]} />
            <Mat color={color} />
          </mesh>
          {/* Kıvrık kenar */}
          <mesh
            position={[0, r * 1.045 * Math.cos(Math.PI * 0.34), 0]}
            rotation={[Math.PI / 2, 0, 0]}
          >
            <torusGeometry args={[r * 1.045 * Math.sin(Math.PI * 0.34), r * 0.06, 8, 28]} />
            <Mat color={shade(color, -0.18)} />
          </mesh>
          <mesh position={[0, r * 1.07, 0]}>
            <sphereGeometry args={[r * 0.15, 14, 12]} />
            <Mat color={accent} />
          </mesh>
        </group>
      );
    case "cap":
      return (
        <group>
          {dome(1.1, 0.5)}
          <mesh position={[0, r * 0.28, r * 0.88]} rotation={[0.22, 0, 0]} scale={[1.1, 0.14, 0.9]}>
            <sphereGeometry args={[r * 0.8, 20, 10]} />
            <Mat color={accent === color ? shade(color, -0.25) : accent} />
          </mesh>
          <mesh position={[0, r * 1.08, -r * 0.04]}>
            <sphereGeometry args={[r * 0.07, 8, 8]} />
            <Mat color={accent} />
          </mesh>
        </group>
      );
    case "beret":
      return (
        // Başın üstüne oturan, bir yana yatık yumuşak bere: alçak kubbe + kenar şeridi + sap.
        <group position={[r * 0.1, r * 0.74, -r * 0.08]} rotation={[-0.12, 0, 0.3]}>
          <mesh position={[0, r * 0.06, 0]} scale={[1, 0.3, 1.02]}>
            <sphereGeometry args={[r * 1.22, 28, 16]} />
            <Mat color={color} />
          </mesh>
          <mesh rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[r * 0.98, r * 0.07, 10, 36]} />
            <Mat color={shade(color, -0.22)} />
          </mesh>
          <mesh position={[0, r * 0.44, 0]}>
            <cylinderGeometry args={[r * 0.05, r * 0.07, r * 0.2, 8]} />
            <Mat color={shade(color, -0.3)} />
          </mesh>
        </group>
      );
    case "tophat":
      return (
        <group position={[0, r * 0.86, 0]}>
          <mesh>
            <cylinderGeometry args={[r * 1.38, r * 1.38, r * 0.08, 28]} />
            <Mat color={color} />
          </mesh>
          <mesh position={[0, r * 0.58, 0]}>
            <cylinderGeometry args={[r * 0.82, r * 0.88, r * 1.15, 26]} />
            <Mat color={color} />
          </mesh>
          <mesh position={[0, r * 0.16, 0]}>
            <cylinderGeometry args={[r * 0.9, r * 0.9, r * 0.2, 26]} />
            <Mat color={accent} />
          </mesh>
          <mesh position={[0, r * 0.18, r * 0.9]}>
            <boxGeometry args={[r * 0.26, r * 0.22, r * 0.06]} />
            <Mat color="#e5a100" style="crown" />
          </mesh>
        </group>
      );
    case "crown":
      return (
        <group position={[0, r * 0.62, 0]}>
          {/* Kafayı saran bant: alt kenarı kafaya gömülür, üst kenarı daralır */}
          <mesh>
            <cylinderGeometry args={[r * 0.72, r * 0.9, r * 0.36, 24]} />
            <Mat color={color} style={style} />
          </mesh>
          {[0, 1, 2, 3, 4].map((i) => {
            const a = (i / 5) * Math.PI * 2;
            return (
              <group key={i} position={[Math.sin(a) * r * 0.66, r * 0.34, Math.cos(a) * r * 0.66]}>
                <mesh>
                  <coneGeometry args={[r * 0.18, r * 0.46, 8]} />
                  <Mat color={color} style={style} />
                </mesh>
                <mesh position={[0, r * 0.28, 0]}>
                  <sphereGeometry args={[r * 0.07, 8, 8]} />
                  <Mat color={i % 2 ? "#e5484d" : "#2f6fe4"} emissive={0.5} />
                </mesh>
              </group>
            );
          })}
          <mesh position={[0, 0, r * 0.84]}>
            <sphereGeometry args={[r * 0.09, 10, 10]} />
            <Mat color="#ffffff" emissive={0.4} />
          </mesh>
        </group>
      );
    case "halo":
      return (
        <mesh position={[0, r * 1.5, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[r * 0.8, r * 0.09, 12, 32]} />
          <Mat color={color} emissive={0.9} />
        </mesh>
      );
    case "visor":
      return (
        <group>
          <mesh position={[0, r * 0.32, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[r * 1.0, r * 0.07, 8, 28]} />
            <Mat color="#222a35" style={style} />
          </mesh>
          <mesh position={[0, r * 0.1, r * 0.92]} rotation={[-0.12, 0, 0]}>
            <boxGeometry args={[r * 1.55, r * 0.42, r * 0.12]} />
            <Mat color={color} emissive={0.85} />
          </mesh>
        </group>
      );
    case "hood":
      return (
        <group>
          <mesh scale={[1.02, 1.06, 1.04]}>
            <sphereGeometry args={[r * 1.2, 26, 18, Math.PI, Math.PI, 0, Math.PI * 0.88]} />
            <Mat color={color} />
          </mesh>
          <mesh position={[0, r * 0.1, -r * 0.05]} scale={[1.02, 1.06, 1.04]}>
            <sphereGeometry args={[r * 1.2, 26, 14, 0, Math.PI * 2, 0, Math.PI * 0.4]} />
            <Mat color={color} />
          </mesh>
          <mesh position={[0, r * 0.05, r * 0.5]}>
            <torusGeometry args={[r * 0.95, r * 0.12, 10, 28, Math.PI * 1.3]} />
            <Mat color={shade(color, -0.2)} />
          </mesh>
        </group>
      );
    default:
      // Baret / kask: kubbe, sırt çizgisi, siper, alın lambası.
      return (
        <group>
          {dome(1.13, 0.56)}
          <mesh position={[0, r * 0.12, -r * 0.04]} rotation={[0, Math.PI / 2, 0]}>
            <torusGeometry args={[r * 1.15, r * 0.055, 8, 24, Math.PI]} />
            <Mat color={shade(color, -0.15)} style={style} />
          </mesh>
          <mesh position={[0, r * 0.2, r * 0.94]} rotation={[-0.12, 0, 0]}>
            <boxGeometry args={[r * 1.55, r * 0.05, r * 0.5]} />
            <Mat color={color} style={style} />
          </mesh>
          <mesh position={[0, r * 0.18, r * 1.02]}>
            <cylinderGeometry args={[r * 0.09, r * 0.09, r * 0.08, 12]} />
            <Mat color="#fff7c2" emissive={0.5} />
          </mesh>
        </group>
      );
  }
}

/* ----------------------------------------------------------------------------------------- */
/* Küpe ve yüzük                                                                              */
/* ----------------------------------------------------------------------------------------- */

export function EarringWear({
  def,
  dims,
}: {
  def: AccessoryDef | undefined;
  dims: BodyDimensions;
}) {
  if (!def) return null;
  const r = dims.headR;
  const hoop = def.look.style === "hoop";
  const color = def.look.color;
  return (
    <group>
      {[-1, 1].map((s) => (
        <group key={s} position={[s * r * 0.97, -r * 0.2, 0]}>
          {hoop ? (
            <mesh position={[0, -r * 0.14, 0]} rotation={[0, Math.PI / 2, 0]}>
              <torusGeometry args={[r * 0.15, r * 0.035, 8, 20]} />
              <meshStandardMaterial color={color} metalness={0.85} roughness={0.2} />
            </mesh>
          ) : (
            <group>
              <mesh rotation={[0, 0, Math.PI / 2]}>
                <torusGeometry args={[r * 0.09, r * 0.025, 6, 14]} />
                <meshStandardMaterial color="#c9c9d1" metalness={0.9} roughness={0.2} />
              </mesh>
              <mesh>
                <octahedronGeometry args={[r * 0.08, 0]} />
                <meshStandardMaterial color={color} metalness={0.5} roughness={0.15} />
              </mesh>
            </group>
          )}
          {def.rarity !== "common" && def.rarity !== "junk" ? (
            <mesh position={[0, -r * 0.34, 0]} rotation={[Math.PI, 0, 0]}>
              <coneGeometry args={[r * 0.07, r * 0.2, 8]} />
              <meshStandardMaterial color={color} metalness={0.7} roughness={0.2} />
            </mesh>
          ) : null}
        </group>
      ))}
    </group>
  );
}

/**
 * Kolye: giysi boyun çevresini kapattığı için koluna geçirilmiş gibi çizilir (orijin ön kolun üst ucu,
 * `len` kolun alt kısmında halka konumu). Nadir ve efsanevi kolyede önde taşlı bir sallantı vardır.
 */
export function NecklaceWear({
  def,
  dims,
  y,
}: {
  def: AccessoryDef | undefined;
  dims: BodyDimensions;
  y: number;
}) {
  if (!def) return null;
  const r = dims.armR * 1.35;
  const color = def.look.color;
  const gem =
    def.rarity === "junk" || def.rarity === "common" ? null : ACCESSORY_RARITY_COLOR[def.rarity];
  return (
    <group position={[0, y, 0]}>
      <mesh rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[r, r * 0.22, 8, 24]} />
        <meshStandardMaterial color={color} metalness={0.9} roughness={0.2} />
      </mesh>
      <mesh position={[0, -r * 0.45, r * 1.02]}>
        <octahedronGeometry args={[r * (gem ? 0.42 : 0.3), 0]} />
        <meshStandardMaterial
          color={gem ?? color}
          metalness={gem ? 0.2 : 0.9}
          roughness={0.2}
          {...(gem ? { emissive: gem, emissiveIntensity: 0.5 } : {})}
        />
      </mesh>
    </group>
  );
}

/* ----------------------------------------------------------------------------------------- */
/* Üst kıyafet                                                                                */
/* ----------------------------------------------------------------------------------------- */

export function TopTorso({
  def,
  dims,
  female,
}: {
  def: AccessoryDef | undefined;
  dims: BodyDimensions;
  female: boolean;
}) {
  const style = def?.look.style ?? "shirt";
  const grow =
    style === "hoodie" ? 1.32 : style === "armor" ? 1.16 : style === "jacket" ? 1.18 : 1.12;
  const from = style === "robe" ? 0.02 : 0.1;
  const body = useMemo(
    () => torsoPoints(dims, female, grow, from, style === "armor" ? 0.9 : 0.97),
    [dims, female, grow, from, style],
  );
  if (!def) return null;
  const { torsoW, torsoD, torsoH, hipW } = dims;
  const { color } = def.look;
  const accent = def.look.accent ?? shade(color, -0.35);
  const zScale = torsoD / torsoW;
  const frontZ = torsoD * grow * 1.01;

  return (
    <group>
      <mesh scale={[1, 1, zScale]}>
        <latheGeometry args={[body, 28]} />
        <Mat color={color} style={style} />
      </mesh>
      {/* Yaka */}
      {style !== "armor" && style !== "cape" && style !== "jersey" ? (
        <mesh
          position={[0, torsoH * 0.97, 0]}
          rotation={[Math.PI / 2 - 0.15, 0, 0]}
          scale={[1, zScale, 1]}
        >
          <torusGeometry args={[torsoW * 0.5, torsoW * 0.09, 8, 22]} />
          <Mat color={shade(color, style === "shirt" ? 0.12 : -0.12)} />
        </mesh>
      ) : null}
      {(style === "shirt" || style === "jacket") &&
        [0.3, 0.46, 0.62, 0.78].map((f) => (
          <mesh key={f} position={[0, torsoH * f, frontZ]}>
            <sphereGeometry args={[torsoW * 0.04, 8, 6]} />
            <Mat color={style === "shirt" ? "#f5f5f0" : "#c9a227"} />
          </mesh>
        ))}
      {style === "jacket" ? (
        <group>
          {[-1, 1].map((s) => (
            <mesh
              key={s}
              position={[s * torsoW * 0.22, torsoH * 0.78, frontZ * 0.98]}
              rotation={[0, 0, s * 0.45]}
            >
              <boxGeometry args={[torsoW * 0.28, torsoH * 0.42, torsoD * 0.12]} />
              <Mat color={shade(color, -0.2)} />
            </mesh>
          ))}
          {/* Kravat / fular */}
          <mesh position={[0, torsoH * 0.66, frontZ * 1.03]}>
            <boxGeometry args={[torsoW * 0.14, torsoH * 0.5, torsoD * 0.08]} />
            <Mat color={accent} />
          </mesh>
          <mesh position={[0, torsoH * 0.9, frontZ * 1.03]}>
            <sphereGeometry args={[torsoW * 0.09, 8, 8]} />
            <Mat color={accent} />
          </mesh>
        </group>
      ) : null}
      {style === "hoodie" ? (
        <group>
          {/* Kapüşon: boynun etrafında kalın yaka + sırtta sarkan torba */}
          <mesh
            position={[0, torsoH * 1.03, -torsoD * 0.05]}
            rotation={[Math.PI / 2 - 0.35, 0, 0]}
            scale={[1, zScale * 1.3, 1]}
          >
            <torusGeometry args={[torsoW * 0.78, torsoW * 0.34, 14, 28]} />
            <Mat color={shade(color, -0.08)} />
          </mesh>
          <mesh
            position={[0, torsoH * 0.9, -torsoD * 1.25]}
            rotation={[0.3, 0, 0]}
            scale={[1.2, 0.95, 0.7]}
          >
            <sphereGeometry args={[torsoW * 0.78, 16, 12]} />
            <Mat color={color} />
          </mesh>
          {/* Bağcıklar */}
          {[-1, 1].map((s) => (
            <mesh key={s} position={[s * torsoW * 0.14, torsoH * 0.78, frontZ * 1.02]}>
              <capsuleGeometry args={[torsoW * 0.018, torsoH * 0.26, 3, 6]} />
              <Mat color="#f5f5f0" />
            </mesh>
          ))}
        </group>
      ) : null}
      {style === "jersey" ? (
        <group>
          <mesh position={[0, torsoH * 0.88, frontZ * 0.97]} rotation={[0, 0, Math.PI]}>
            <coneGeometry args={[torsoW * 0.3, torsoH * 0.2, 3]} />
            <Mat color={accent} />
          </mesh>
          <mesh position={[0, torsoH * 0.58, 0]} scale={[1, 1, zScale]}>
            <cylinderGeometry
              args={[torsoW * 1.055 * grow, torsoW * 1.06 * grow, torsoH * 0.09, 28]}
            />
            <Mat color={accent} />
          </mesh>
          <mesh position={[0, torsoH * 0.42, frontZ * 1.02]}>
            <sphereGeometry args={[torsoW * 0.1, 10, 8]} />
            <Mat color={accent} />
          </mesh>
        </group>
      ) : null}
      {style === "armor" ? (
        <group>
          {/* Omuzluklar */}
          {[-1, 1].map((s) => (
            <mesh
              key={s}
              position={[s * (torsoW * 1.08 + dims.armR * 0.5), torsoH * 0.9, 0]}
              scale={[1.2, 0.8, 1.1]}
            >
              <sphereGeometry args={[dims.armR * 1.9, 16, 12]} />
              <Mat color={color} style={style} />
            </mesh>
          ))}
          {/* Kemer ve göğüs taşı */}
          <mesh position={[0, torsoH * 0.18, 0]} scale={[1, 1, zScale]}>
            <cylinderGeometry args={[hipW * 1.05, hipW * 1.1, torsoH * 0.12, 26]} />
            <Mat color={accent} style={style} />
          </mesh>
          <mesh position={[0, torsoH * 0.62, frontZ * 1.05]}>
            <octahedronGeometry args={[torsoW * 0.14, 0]} />
            <Mat color={accent} emissive={0.8} />
          </mesh>
        </group>
      ) : null}
      {style === "robe" ? (
        <group>
          <mesh position={[0, -dims.legH * 0.28, 0]} scale={[1, 1, zScale * 1.2]}>
            <cylinderGeometry args={[hipW * 1.12, hipW * 1.65, dims.legH * 0.62, 28, 1, true]} />
            <meshStandardMaterial color={color} side={2} roughness={0.85} />
          </mesh>
          <mesh
            position={[0, torsoH * 0.22, 0]}
            rotation={[Math.PI / 2, 0, 0]}
            scale={[1, zScale, 1]}
          >
            <torusGeometry args={[hipW * 1.1, torsoW * 0.08, 8, 24]} />
            <Mat color={accent} />
          </mesh>
          <mesh position={[0, torsoH * 0.9, frontZ]} rotation={[0, 0, Math.PI]}>
            <coneGeometry args={[torsoW * 0.35, torsoH * 0.3, 3]} />
            <Mat color={accent} />
          </mesh>
        </group>
      ) : null}
      {style === "cape" ? (
        <group>
          <mesh
            position={[0, torsoH * 0.3 - dims.legH * 0.12, -torsoD * 1.35]}
            rotation={[0.06, 0, 0]}
          >
            <boxGeometry args={[torsoW * 2.7, torsoH * 1.2 + dims.legH * 0.7, torsoD * 0.12]} />
            <meshStandardMaterial color={color} roughness={0.8} />
          </mesh>
          <mesh position={[0, torsoH * 0.95, -torsoD * 0.6]} scale={[1.3, 0.6, 0.7]}>
            <sphereGeometry args={[torsoW * 0.6, 14, 10]} />
            <meshStandardMaterial color={color} roughness={0.8} />
          </mesh>
          <mesh position={[0, torsoH * 0.93, torsoD * 0.9]}>
            <sphereGeometry args={[torsoW * 0.1, 10, 10]} />
            <Mat color={accent} style="crown" emissive={0.4} />
          </mesh>
        </group>
      ) : null}
    </group>
  );
}

/** Kol kısımları: kol boyunca uzayan yenler; forma kısa kollu, zırh/pelerin farklı. */
export function TopUpperArm({
  def,
  dims,
  rig,
}: {
  def: AccessoryDef | undefined;
  dims: BodyDimensions;
  rig: Rig;
}) {
  if (!def || def.look.style === "cape") return null;
  const { style, color } = def.look;
  const accent = def.look.accent ?? color;
  const r = dims.armR;
  const long = style !== "jersey";
  const len = rig.upperArm * (long ? 0.97 : 0.62);
  const flare = style === "robe" ? 1.9 : style === "hoodie" ? 1.4 : 1.12;
  return (
    <group>
      <mesh>
        <sphereGeometry args={[r * 1.42 * flare, 14, 12]} />
        <Mat color={style === "jersey" ? accent : color} style={style} />
      </mesh>
      {long ? (
        <mesh position={[0, -len + r * 0.2, 0]}>
          <sphereGeometry args={[r * 1.2 * flare, 12, 10]} />
          <Mat color={color} style={style} />
        </mesh>
      ) : null}
      <mesh position={[0, -len / 2 + r * 0.2, 0]}>
        <cylinderGeometry args={[r * 1.38 * flare, r * 1.16 * flare, len, 16]} />
        <Mat color={style === "jersey" ? accent : color} style={style} />
      </mesh>
      {style === "jersey" ? (
        <mesh position={[0, -len + r * 0.2, 0]}>
          <cylinderGeometry args={[r * 1.2, r * 1.2, r * 0.16, 16]} />
          <Mat color={color} />
        </mesh>
      ) : null}
    </group>
  );
}

export function TopForearm({
  def,
  dims,
  rig,
}: {
  def: AccessoryDef | undefined;
  dims: BodyDimensions;
  rig: Rig;
}) {
  if (!def) return null;
  const { style, color } = def.look;
  if (style === "jersey" || style === "cape") return null;
  const r = dims.armR;
  const len = rig.foreArm * (style === "armor" ? 0.45 : 0.68);
  const flare = style === "robe" ? 1.9 : style === "hoodie" ? 1.35 : 1.12;
  const accent = def.look.accent ?? shade(color, -0.3);
  return (
    <group>
      <mesh position={[0, -len / 2, 0]}>
        <cylinderGeometry
          args={[r * 1.15 * flare, r * 0.98 * (style === "robe" ? 1.9 : flare), len, 16]}
        />
        <Mat color={color} style={style} />
      </mesh>
      {style === "shirt" || style === "jacket" || style === "hoodie" ? (
        <mesh position={[0, -len + r * 0.08, 0]}>
          <cylinderGeometry args={[r * 1.0, r * 1.0, r * 0.2, 16]} />
          <Mat color={style === "hoodie" ? shade(color, -0.2) : accent} />
        </mesh>
      ) : null}
    </group>
  );
}

/* ----------------------------------------------------------------------------------------- */
/* Alt kıyafet                                                                                */
/* ----------------------------------------------------------------------------------------- */

export function BottomPelvis({
  def,
  dims,
  female,
}: {
  def: AccessoryDef | undefined;
  dims: BodyDimensions;
  female: boolean;
}) {
  if (!def) return null;
  const { hipW, torsoD, torsoW, torsoH } = dims;
  const { style, color } = def.look;
  const accent = def.look.accent ?? "#3b2a20";
  const zScale = torsoD / torsoW;
  return (
    <group>
      <mesh position={[0, torsoH * 0.06, 0]} scale={[1, 1, zScale]}>
        <cylinderGeometry args={[hipW * 1.12, hipW * (female ? 1.22 : 1.18), torsoH * 0.34, 26]} />
        <Mat color={color} style={style} />
      </mesh>
      {/* Kemer ve toka */}
      <mesh position={[0, torsoH * 0.22, 0]} scale={[1, 1, zScale]}>
        <cylinderGeometry args={[hipW * 1.1, hipW * 1.1, torsoH * 0.05, 26]} />
        <Mat color={style === "armor" ? accent : "#3b2a20"} />
      </mesh>
      <mesh position={[0, torsoH * 0.22, hipW * zScale * 1.1]}>
        <boxGeometry args={[hipW * 0.28, torsoH * 0.055, hipW * 0.08]} />
        <Mat color="#d5d9e0" style="crown" />
      </mesh>
      {/* Arka cepler */}
      {style === "pants" || style === "shorts"
        ? [-1, 1].map((s) => (
            <mesh key={s} position={[s * hipW * 0.5, torsoH * 0.02, -hipW * zScale * 1.1]}>
              <boxGeometry args={[hipW * 0.5, torsoH * 0.12, hipW * 0.05]} />
              <Mat color={shade(color, -0.2)} />
            </mesh>
          ))
        : null}
    </group>
  );
}

export function BottomThigh({
  def,
  dims,
  rig,
}: {
  def: AccessoryDef | undefined;
  dims: BodyDimensions;
  rig: Rig;
}) {
  if (!def) return null;
  const { style, color } = def.look;
  const r = dims.legR;
  const accent = def.look.accent ?? shade(color, -0.25);
  const shorts = style === "shorts";
  const len = rig.thigh * (shorts ? 0.62 : 1.02);
  return (
    <group>
      <mesh position={[0, -len / 2 + rig.thigh * 0.04, 0]}>
        <cylinderGeometry args={[r * 1.34, r * (shorts ? 1.32 : 1.08), len, 18]} />
        <Mat color={color} style={style} />
      </mesh>
      {shorts ? (
        <mesh position={[0, -len + rig.thigh * 0.04, 0]}>
          <cylinderGeometry args={[r * 1.33, r * 1.33, r * 0.14, 18]} />
          <Mat color={accent} />
        </mesh>
      ) : null}
      {style === "pants" ? (
        <mesh position={[r * 1.34, -rig.thigh * 0.3, 0]} scale={[0.25, 1, 0.5]}>
          <boxGeometry args={[r * 0.4, rig.thigh * 0.5, r * 1.4]} />
          <Mat color={shade(color, -0.18)} />
        </mesh>
      ) : null}
      {!shorts ? (
        <mesh position={[0, -rig.thigh, 0]}>
          <sphereGeometry args={[r * (style === "armor" ? 1.35 : 1.06), 14, 12]} />
          <Mat color={color} style={style} />
        </mesh>
      ) : null}
    </group>
  );
}

export function BottomShin({
  def,
  dims,
  rig,
}: {
  def: AccessoryDef | undefined;
  dims: BodyDimensions;
  rig: Rig;
}) {
  if (!def || def.look.style === "shorts") return null;
  const { style, color } = def.look;
  const r = dims.legR;
  const len = rig.shin * 0.98;
  return (
    <group>
      <mesh position={[0, -len / 2, 0]}>
        <cylinderGeometry args={[r * 1.1, r * (style === "armor" ? 0.95 : 0.88), len, 18]} />
        <Mat color={color} style={style} />
      </mesh>
      <mesh position={[0, -len + r * 0.05, 0]}>
        <cylinderGeometry args={[r * 0.9, r * 0.92, r * 0.18, 18]} />
        <Mat color={shade(color, -0.25)} />
      </mesh>
    </group>
  );
}

/* ----------------------------------------------------------------------------------------- */
/* Ayakkabı (ayak bileği orijin; ayak +z'ye uzanır)                                          */
/* ----------------------------------------------------------------------------------------- */

export function ShoeWear({
  def,
  dims,
  rig,
}: {
  def: AccessoryDef | undefined;
  dims: BodyDimensions;
  rig: Rig;
}) {
  if (!def) return null;
  const r = dims.legR;
  const { style, color } = def.look;
  const accent = def.look.accent ?? shade(color, -0.35);
  const boot = style === "boot";
  const sandal = style === "sandal";
  const dress = style === "dress";
  const soleY = -rig.footH * 0.98;
  const length = r * (dress ? 3.9 : 3.7);

  return (
    <group>
      {!sandal ? (
        <group>
          {/* Üst */}
          <mesh position={[0, -rig.footH * 0.55, r * 1.0]} scale={[1, 0.55, 1]}>
            <capsuleGeometry args={[r * (dress ? 0.95 : 1.1), length * 0.56, 6, 14]} />
            <Mat color={color} style={style} />
          </mesh>
          {/* Topuk kısmı */}
          <mesh position={[0, -rig.footH * 0.1, -r * 0.1]}>
            <sphereGeometry args={[r * 0.95, 12, 10]} />
            <Mat color={color} style={style} />
          </mesh>
          {/* Burun kapağı */}
          <mesh position={[0, -rig.footH * 0.55, r * 2.15]} scale={[1, 0.6, 1]}>
            <sphereGeometry args={[r * (dress ? 0.82 : 1.05), 14, 10]} />
            <Mat color={dress ? shade(color, 0.08) : shade(color, -0.1)} />
          </mesh>
          {/* Bağcıklar */}
          {!dress
            ? [0.4, 0.95, 1.5].map((z) => (
                <mesh key={z} position={[0, -rig.footH * 0.22, r * z]}>
                  <boxGeometry args={[r * 1.15, r * 0.07, r * 0.14]} />
                  <Mat color="#f5f5f0" />
                </mesh>
              ))
            : null}
          {/* Bilek yakası */}
          <mesh position={[0, rig.footH * 0.18, 0]}>
            <cylinderGeometry args={[r * 0.98, r * 1.05, r * 0.3, 16]} />
            <Mat color={shade(color, -0.12)} />
          </mesh>
        </group>
      ) : (
        <group>
          {[0.2, 1.1, 1.9].map((z) => (
            <mesh key={z} position={[0, soleY + r * 0.25, r * z]}>
              <boxGeometry args={[r * 2.0, r * 0.12, r * 0.22]} />
              <Mat color={color} />
            </mesh>
          ))}
        </group>
      )}
      {/* Bot koncu: bileğin üstüne uzanan gövde */}
      {boot ? (
        <group>
          <mesh position={[0, rig.shin * 0.2, 0]}>
            <cylinderGeometry args={[r * 1.12, r * 1.18, rig.shin * 0.5, 18]} />
            <Mat color={color} style={style} />
          </mesh>
          <mesh position={[0, rig.shin * 0.46, 0]}>
            <cylinderGeometry args={[r * 1.18, r * 1.18, r * 0.22, 18]} />
            <Mat color={accent} />
          </mesh>
          <mesh position={[0, rig.shin * 0.1, r * 1.1]}>
            <boxGeometry args={[r * 0.8, rig.shin * 0.36, r * 0.1]} />
            <Mat color={shade(color, 0.1)} />
          </mesh>
        </group>
      ) : null}
    </group>
  );
}

/* ----------------------------------------------------------------------------------------- */
/* Gözlük (baş merkezi orijin, yüz +z), kemer (bel) ve atkı (boyun)                            */
/* ----------------------------------------------------------------------------------------- */

export function GlassesWear({
  def,
  dims,
}: {
  def: AccessoryDef | undefined;
  dims: BodyDimensions;
}) {
  if (!def) return null;
  const r = dims.headR;
  const { color, style } = def.look;
  const lens = def.look.accent ?? "#bfeaff";
  const dark = style === "shades";
  const z = r * 0.93;
  const frame = <meshStandardMaterial color={color} metalness={0.5} roughness={0.35} />;
  const glass = (
    <meshStandardMaterial
      color={dark ? "#0b0d12" : lens}
      transparent
      opacity={dark ? 0.95 : 0.55}
      roughness={0.1}
    />
  );
  if (style === "shield") {
    return (
      <group position={[0, r * 0.12, z]}>
        <mesh>
          <boxGeometry args={[r * 1.7, r * 0.42, r * 0.12]} />
          <meshStandardMaterial
            color={lens}
            transparent
            opacity={0.6}
            emissive={lens}
            emissiveIntensity={0.35}
          />
        </mesh>
        <mesh position={[0, r * 0.23, 0]}>
          <boxGeometry args={[r * 1.74, r * 0.06, r * 0.14]} />
          {frame}
        </mesh>
      </group>
    );
  }
  const sides = style === "monocle" ? [1] : [-1, 1];
  return (
    <group position={[0, r * 0.12, z]}>
      {sides.map((s) => (
        <group key={s} position={[s * r * 0.38, 0, 0]}>
          <mesh>
            <torusGeometry args={[r * (style === "goggles" ? 0.3 : 0.26), r * 0.045, 8, 22]} />
            {frame}
          </mesh>
          <mesh position={[0, 0, -r * 0.01]}>
            <circleGeometry args={[r * (style === "goggles" ? 0.3 : 0.26), 22]} />
            {glass}
          </mesh>
        </group>
      ))}
      {style === "monocle" ? (
        <mesh position={[r * 0.38, -r * 0.45, 0]}>
          <boxGeometry args={[r * 0.02, r * 0.5, r * 0.02]} />
          {frame}
        </mesh>
      ) : (
        <mesh>
          <boxGeometry args={[r * 0.2, r * 0.04, r * 0.04]} />
          {frame}
        </mesh>
      )}
      {style === "goggles"
        ? [-1, 1].map((s) => (
            <mesh key={s} position={[s * r * 0.85, 0, -r * 0.35]} rotation={[0, s * 0.9, 0]}>
              <boxGeometry args={[r * 0.5, r * 0.07, r * 0.04]} />
              {frame}
            </mesh>
          ))
        : null}
    </group>
  );
}

/** Kemer: belin etrafında halka ve toka (gövde orijini kalça çizgisidir). */
export function BeltWear({ def, dims }: { def: AccessoryDef | undefined; dims: BodyDimensions }) {
  if (!def) return null;
  const { torsoW, torsoD, torsoH } = dims;
  const { color, style } = def.look;
  const accent = def.look.accent ?? "#d5d9e0";
  const zScale = torsoD / torsoW;
  const rad = torsoW * 0.98;
  const y = torsoH * 0.2;
  return (
    <group position={[0, y, 0]}>
      <mesh scale={[1, 1, zScale]}>
        <cylinderGeometry args={[rad, rad, torsoH * (style === "sash" ? 0.11 : 0.06), 26]} />
        <Mat color={color} />
      </mesh>
      {style === "chain" ? (
        <mesh scale={[1, 1, zScale]} position={[0, -torsoH * 0.04, 0]}>
          <torusGeometry args={[rad, torsoH * 0.012, 6, 28]} />
          <meshStandardMaterial color={accent} metalness={0.85} roughness={0.25} />
        </mesh>
      ) : null}
      <mesh position={[0, 0, rad * zScale * 1.02]}>
        <boxGeometry args={[torsoW * 0.3, torsoH * 0.075, torsoW * 0.07]} />
        <meshStandardMaterial color={accent} metalness={0.85} roughness={0.25} />
      </mesh>
      {style === "toolbelt"
        ? [-1, 1].map((s) => (
            <mesh key={s} position={[s * rad * 0.7, -torsoH * 0.07, rad * zScale * 0.72]}>
              <boxGeometry args={[torsoW * 0.28, torsoH * 0.12, torsoW * 0.14]} />
              <Mat color={accent} />
            </mesh>
          ))
        : null}
      {style === "sash" ? (
        <mesh position={[rad * 0.55, -torsoH * 0.14, rad * zScale * 0.85]} rotation={[0, 0, 0.12]}>
          <boxGeometry args={[torsoW * 0.22, torsoH * 0.26, torsoW * 0.04]} />
          <Mat color={color} />
        </mesh>
      ) : null}
    </group>
  );
}

/** Atkı: boynu saran halka ve önde sarkan uç (gövde orijini kalça çizgisidir). */
export function ScarfWear({ def, dims }: { def: AccessoryDef | undefined; dims: BodyDimensions }) {
  if (!def) return null;
  const { torsoW, torsoD, torsoH } = dims;
  const { color } = def.look;
  const accent = def.look.accent ?? shade(color, -0.3);
  const rad = torsoW * 0.5;
  const zScale = Math.max(0.8, torsoD / torsoW);
  return (
    <group position={[0, torsoH * 1.0, 0]}>
      <mesh rotation={[Math.PI / 2, 0, 0]} scale={[1, zScale, 1]}>
        <torusGeometry args={[rad, torsoW * 0.17, 10, 26]} />
        <Mat color={color} />
      </mesh>
      <mesh position={[rad * 0.35, -torsoH * 0.17, rad * zScale * 1.05]} rotation={[0.08, 0, 0.06]}>
        <boxGeometry args={[torsoW * 0.3, torsoH * 0.34, torsoW * 0.06]} />
        <Mat color={color} />
      </mesh>
      <mesh position={[rad * 0.35, -torsoH * 0.3, rad * zScale * 1.08]} rotation={[0.08, 0, 0.06]}>
        <boxGeometry args={[torsoW * 0.31, torsoH * 0.05, torsoW * 0.065]} />
        <Mat color={accent} />
      </mesh>
    </group>
  );
}
