import type { AccessoryDef } from "@hayattasim/shared";

import type { BodyDimensions } from "./body-model";

/** Karakterin üstüne giyilen aksesuarlar; her slotun stili `look.style` ile seçilir. */
export function WornAccessories({
  items,
  dims,
}: {
  items: readonly AccessoryDef[];
  dims: BodyDimensions;
}) {
  return (
    <group>
      {items.map((def) => (
        <Piece key={def.id} def={def} dims={dims} />
      ))}
    </group>
  );
}

function Piece({ def, dims }: { def: AccessoryDef; dims: BodyDimensions }) {
  switch (def.slot) {
    case "hat":
      return <Hat def={def} dims={dims} />;
    case "top":
      return <Top def={def} dims={dims} />;
    case "bottom":
      return <Bottom def={def} dims={dims} />;
    case "shoes":
      return <Shoes def={def} dims={dims} />;
    case "earring":
      return <Earrings def={def} dims={dims} />;
    case "ring":
      return <Ring def={def} dims={dims} />;
    default:
      return null;
  }
}

const headCenter = (d: BodyDimensions) => d.legH + d.torsoH + d.headR * 0.85;
/** Metal gibi parlayan stiller. */
const METALLIC = new Set(["armor", "welder", "ironman", "visor", "crown", "helmet"]);

function Mat({ color, style }: { color: string; style?: string }) {
  const metal = style ? METALLIC.has(style) : false;
  return (
    <meshStandardMaterial color={color} metalness={metal ? 0.5 : 0} roughness={metal ? 0.4 : 0.8} />
  );
}

function Hat({ def, dims }: { def: AccessoryDef; dims: BodyDimensions }) {
  const r = dims.headR;
  const y = headCenter(dims);
  const { color, accent = color, style } = def.look;
  const dome = (
    <mesh position={[0, r * 0.1, 0]}>
      <sphereGeometry args={[r * 1.12, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.55]} />
      <Mat color={color} style={style} />
    </mesh>
  );

  if (style === "welder" || style === "ironman") {
    // Tam yüz maskesi: kafayı saran kabuk + yüz plakası.
    return (
      <group position={[0, y, 0]}>
        <mesh>
          <sphereGeometry args={[r * 1.1, 24, 18]} />
          <Mat color={color} style={style} />
        </mesh>
        <mesh position={[0, r * 0.05, r * 0.98]}>
          <boxGeometry args={[r * 1.25, r * (style === "ironman" ? 0.8 : 0.5), r * 0.25]} />
          <Mat color={accent} style={style} />
        </mesh>
        {style === "ironman" ? (
          <mesh position={[0, -r * 0.45, r * 1.0]}>
            <boxGeometry args={[r * 0.55, r * 0.35, r * 0.2]} />
            <Mat color={accent} style={style} />
          </mesh>
        ) : null}
      </group>
    );
  }
  if (style === "beanie") {
    return (
      <group position={[0, y, 0]}>
        <mesh position={[0, r * 0.08, 0]}>
          <sphereGeometry args={[r * 1.12, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.58]} />
          <Mat color={color} />
        </mesh>
        <mesh position={[0, r * 1.18, 0]}>
          <sphereGeometry args={[r * 0.22, 12, 10]} />
          <Mat color={color} />
        </mesh>
      </group>
    );
  }
  if (style === "tophat") {
    return (
      <group position={[0, y + r * 0.95, 0]}>
        <mesh>
          <cylinderGeometry args={[r * 1.35, r * 1.35, r * 0.1, 24]} />
          <Mat color={color} />
        </mesh>
        <mesh position={[0, r * 0.55, 0]}>
          <cylinderGeometry args={[r * 0.8, r * 0.85, r * 1.1, 24]} />
          <Mat color={color} />
        </mesh>
        <mesh position={[0, r * 0.15, 0]}>
          <cylinderGeometry args={[r * 0.86, r * 0.86, r * 0.18, 24]} />
          <Mat color={accent} />
        </mesh>
      </group>
    );
  }
  if (style === "crown") {
    return (
      <group position={[0, y + r * 0.95, 0]}>
        <mesh>
          <cylinderGeometry args={[r * 0.95, r * 0.95, r * 0.35, 20]} />
          <Mat color={color} style={style} />
        </mesh>
        {[0, 1, 2, 3, 4].map((i) => {
          const a = (i / 5) * Math.PI * 2;
          return (
            <mesh key={i} position={[Math.sin(a) * r * 0.85, r * 0.35, Math.cos(a) * r * 0.85]}>
              <coneGeometry args={[r * 0.18, r * 0.45, 8]} />
              <Mat color={color} style={style} />
            </mesh>
          );
        })}
      </group>
    );
  }
  if (style === "halo") {
    return (
      <mesh position={[0, y + r * 1.45, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[r * 0.8, r * 0.09, 10, 28]} />
        <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.6} />
      </mesh>
    );
  }
  if (style === "beret") {
    return (
      <group position={[0, y + r * 0.78, 0]} rotation={[0, 0, 0.18]}>
        <mesh scale={[1, 0.38, 1]}>
          <sphereGeometry args={[r * 1.2, 24, 14]} />
          <Mat color={color} />
        </mesh>
        <mesh position={[0, r * 0.28, 0]}>
          <cylinderGeometry args={[r * 0.07, r * 0.07, r * 0.18, 8]} />
          <Mat color={color} />
        </mesh>
      </group>
    );
  }
  if (style === "visor") {
    return (
      <mesh position={[0, y + r * 0.08, r * 0.82]}>
        <boxGeometry args={[r * 1.6, r * 0.42, r * 0.3]} />
        <meshStandardMaterial
          color={color}
          emissive={color}
          emissiveIntensity={0.7}
          metalness={0.4}
          roughness={0.3}
        />
      </mesh>
    );
  }
  if (style === "hood") {
    return (
      <group position={[0, y, 0]}>
        <mesh scale={[1, 1.05, 1.05]}>
          <sphereGeometry args={[r * 1.2, 24, 18, 0, Math.PI * 2, 0, Math.PI * 0.8]} />
          <Mat color={color} />
        </mesh>
      </group>
    );
  }
  // Baret / miğfer / kasket: yarım küre + siper.
  return (
    <group position={[0, y, 0]}>
      {dome}
      <mesh position={[0, r * 0.12, r * 0.55]}>
        <cylinderGeometry
          args={[r * 1.15, r * 1.15, r * 0.06, 20, 1, false, -Math.PI / 2, Math.PI]}
        />
        <Mat color={style === "cap" ? accent : color} style={style} />
      </mesh>
    </group>
  );
}

function Top({ def, dims }: { def: AccessoryDef; dims: BodyDimensions }) {
  const { torsoW, torsoD, torsoH, armH, armR, legH, hipW } = dims;
  const { style, color, accent = color } = def.look;
  const top = legH + torsoH;
  const zScale = torsoD / torsoW;
  const sleeveFactor = style === "jersey" ? 0.35 : style === "armor" ? 0.55 : 0.7;
  return (
    <group>
      <mesh position={[0, top - torsoH * 0.5, 0]} scale={[1, 1, zScale]}>
        <cylinderGeometry args={[torsoW * 1.1, torsoW * 1.14, torsoH * 0.98, 22]} />
        <Mat color={color} style={style} />
      </mesh>
      {style === "jacket" || style === "jersey" ? (
        <mesh position={[0, top - torsoH * 0.5, torsoD * 1.08]} scale={[1, 1, 0.2]}>
          <boxGeometry args={[torsoW * 0.28, torsoH * 0.9, torsoD * 0.3]} />
          <Mat color={accent} />
        </mesh>
      ) : null}
      {style === "armor" ? (
        <mesh position={[0, top - torsoH * 0.28, 0]} scale={[1, 1, zScale]}>
          <cylinderGeometry args={[torsoW * 1.3, torsoW * 1.1, torsoH * 0.18, 22]} />
          <Mat color={accent} style={style} />
        </mesh>
      ) : null}
      {[-1, 1].map((side) => (
        <mesh
          key={side}
          position={[side * (torsoW + armR * 0.7), top - armH * (sleeveFactor / 2 + 0.05), 0]}
          rotation={[0, 0, side * 0.08]}
        >
          <capsuleGeometry
            args={[armR * 1.2, Math.max(armH * sleeveFactor - armR * 2, 0.01), 6, 12]}
          />
          <Mat color={style === "jersey" ? accent : color} style={style} />
        </mesh>
      ))}
      {style === "hoodie" ? (
        <mesh position={[0, top + dims.headR * 0.05, -torsoD * 0.5]} rotation={[0.3, 0, 0]}>
          <torusGeometry args={[dims.headR * 0.55, dims.headR * 0.2, 8, 16]} />
          <Mat color={color} />
        </mesh>
      ) : null}
      {style === "robe" ? (
        <mesh position={[0, legH * 0.72, 0]} scale={[1, 1, zScale]}>
          <cylinderGeometry args={[hipW * 1.15, hipW * 1.5, legH * 0.62, 24, 1, true]} />
          <meshStandardMaterial color={color} side={2} />
        </mesh>
      ) : null}
      {style === "cape" ? (
        <mesh position={[0, top - torsoH * 0.55 - armH * 0.05, -torsoD * 1.25]}>
          <boxGeometry args={[torsoW * 2.5, torsoH + legH * 0.6, torsoD * 0.2]} />
          <meshStandardMaterial color={color} />
        </mesh>
      ) : null}
    </group>
  );
}

function Bottom({ def, dims }: { def: AccessoryDef; dims: BodyDimensions }) {
  const { legH, legR, hipW, torsoD, torsoW, torsoH } = dims;
  const { style, color } = def.look;
  const legGap = hipW * 0.52;
  const zScale = torsoD / torsoW;
  const shorts = style === "shorts";
  const length = shorts ? legH * 0.42 : legH * 0.86;
  const centerY = shorts ? legH - length / 2 : legH * 0.52;
  return (
    <group>
      <mesh position={[0, legH, 0]} scale={[1, 1, zScale]}>
        <cylinderGeometry args={[hipW * 1.1, hipW * 1.14, torsoH * 0.3, 22]} />
        <Mat color={color} style={style} />
      </mesh>
      {[-1, 1].map((side) => (
        <mesh key={side} position={[side * legGap, centerY, 0]}>
          <capsuleGeometry args={[legR * 1.14, Math.max(length - legR * 2, 0.01), 6, 14]} />
          <Mat color={color} style={style} />
        </mesh>
      ))}
    </group>
  );
}

function Shoes({ def, dims }: { def: AccessoryDef; dims: BodyDimensions }) {
  const { legR, hipW } = dims;
  const { style, color, accent = color } = def.look;
  const legGap = hipW * 0.52;
  const boot = style === "boot";
  const sandal = style === "sandal";
  const dress = style === "dress";
  const height = legR * (boot ? 3.2 : sandal ? 0.5 : 1.4);
  const width = legR * (dress ? 2.0 : 2.4);
  return (
    <group>
      {[-1, 1].map((side) => (
        <group key={side} position={[side * legGap, height / 2, legR * 0.7]}>
          <mesh position={[0, 0, boot ? -legR * 0.5 : 0]}>
            <boxGeometry args={[width, height, legR * (boot ? 2.8 : dress ? 4.0 : 3.6)]} />
            <Mat color={color} />
          </mesh>
          {!sandal ? (
            <mesh position={[0, -height / 2 + legR * 0.15, 0]}>
              <boxGeometry args={[width * 1.04, legR * 0.3, legR * 3.8]} />
              <Mat color={accent} />
            </mesh>
          ) : null}
        </group>
      ))}
    </group>
  );
}

function Earrings({ def, dims }: { def: AccessoryDef; dims: BodyDimensions }) {
  const r = dims.headR;
  const hoop = def.look.style === "hoop";
  return (
    <group position={[0, headCenter(dims) - r * 0.1, 0]}>
      {[-1, 1].map((side) =>
        hoop ? (
          <mesh key={side} position={[side * r * 1.0, -r * 0.1, 0]} rotation={[0, Math.PI / 2, 0]}>
            <torusGeometry args={[r * 0.16, r * 0.04, 8, 16]} />
            <meshStandardMaterial color={def.look.color} metalness={0.8} roughness={0.25} />
          </mesh>
        ) : (
          <mesh key={side} position={[side * r * 1.0, 0, 0]}>
            <sphereGeometry args={[r * 0.12, 12, 10]} />
            <meshStandardMaterial color={def.look.color} metalness={0.8} roughness={0.25} />
          </mesh>
        ),
      )}
    </group>
  );
}

function Ring({ def, dims }: { def: AccessoryDef; dims: BodyDimensions }) {
  const { torsoW, armR, armH, torsoH, legH } = dims;
  const top = legH + torsoH;
  return (
    <mesh
      position={[-(torsoW + armR * 0.7), top - armH + armR * 1.2, 0]}
      rotation={[Math.PI / 2, 0, 0]}
    >
      <torusGeometry args={[armR * 1.15, armR * 0.32, 8, 16]} />
      <meshStandardMaterial color={def.look.color} metalness={0.8} roughness={0.25} />
    </mesh>
  );
}
