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

function Hat({ def, dims }: { def: AccessoryDef; dims: BodyDimensions }) {
  const r = dims.headR;
  const y = headCenter(dims);
  const { color, accent = color, style } = def.look;
  if (style === "welder" || style === "ironman") {
    // Tam yüz maskesi: kafayı saran kabuk + yüz plakası.
    return (
      <group position={[0, y, 0]}>
        <mesh>
          <sphereGeometry args={[r * 1.1, 24, 18]} />
          <meshStandardMaterial color={color} metalness={0.5} roughness={0.35} />
        </mesh>
        <mesh position={[0, r * 0.05, r * 0.98]}>
          <boxGeometry args={[r * 1.25, r * (style === "ironman" ? 0.8 : 0.5), r * 0.25]} />
          <meshStandardMaterial color={accent} metalness={0.6} roughness={0.3} />
        </mesh>
        {style === "ironman" ? (
          <mesh position={[0, -r * 0.45, r * 1.0]}>
            <boxGeometry args={[r * 0.55, r * 0.35, r * 0.2]} />
            <meshStandardMaterial color={accent} metalness={0.6} roughness={0.3} />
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
          <meshStandardMaterial color={color} />
        </mesh>
        <mesh position={[0, r * 1.18, 0]}>
          <sphereGeometry args={[r * 0.22, 12, 10]} />
          <meshStandardMaterial color={color} />
        </mesh>
      </group>
    );
  }
  // Baret / kask: yarım küre + siper.
  return (
    <group position={[0, y, 0]}>
      <mesh position={[0, r * 0.1, 0]}>
        <sphereGeometry args={[r * 1.12, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.55]} />
        <meshStandardMaterial color={color} />
      </mesh>
      <mesh position={[0, r * 0.12, r * 0.55]}>
        <cylinderGeometry
          args={[r * 1.15, r * 1.15, r * 0.06, 20, 1, false, -Math.PI / 2, Math.PI]}
        />
        <meshStandardMaterial color={color} />
      </mesh>
    </group>
  );
}

function Top({ def, dims }: { def: AccessoryDef; dims: BodyDimensions }) {
  const { torsoW, torsoD, torsoH, armH, armR, legH } = dims;
  const top = legH + torsoH;
  const zScale = torsoD / torsoW;
  return (
    <group>
      <mesh position={[0, top - torsoH * 0.5, 0]} scale={[1, 1, zScale]}>
        <cylinderGeometry args={[torsoW * 1.1, torsoW * 1.14, torsoH * 0.98, 22]} />
        <meshStandardMaterial color={def.look.color} />
      </mesh>
      {[-1, 1].map((side) => (
        <mesh
          key={side}
          position={[side * (torsoW + armR * 0.7), top - armH * 0.4, 0]}
          rotation={[0, 0, side * 0.08]}
        >
          <capsuleGeometry args={[armR * 1.2, Math.max(armH * 0.7 - armR * 2, 0.01), 6, 12]} />
          <meshStandardMaterial color={def.look.color} />
        </mesh>
      ))}
      {def.look.style === "hoodie" ? (
        <mesh position={[0, top + dims.headR * 0.05, -torsoD * 0.5]} rotation={[0.3, 0, 0]}>
          <torusGeometry args={[dims.headR * 0.55, dims.headR * 0.2, 8, 16]} />
          <meshStandardMaterial color={def.look.color} />
        </mesh>
      ) : null}
    </group>
  );
}

function Bottom({ def, dims }: { def: AccessoryDef; dims: BodyDimensions }) {
  const { legH, legR, hipW, torsoD, torsoW } = dims;
  const legGap = hipW * 0.52;
  const zScale = torsoD / torsoW;
  return (
    <group>
      <mesh position={[0, legH, 0]} scale={[1, 1, zScale]}>
        <cylinderGeometry args={[hipW * 1.1, hipW * 1.14, dims.torsoH * 0.3, 22]} />
        <meshStandardMaterial color={def.look.color} />
      </mesh>
      {[-1, 1].map((side) => (
        <mesh key={side} position={[side * legGap, legH * 0.52, 0]}>
          <capsuleGeometry args={[legR * 1.14, Math.max(legH * 0.86 - legR * 2, 0.01), 6, 14]} />
          <meshStandardMaterial color={def.look.color} />
        </mesh>
      ))}
    </group>
  );
}

function Shoes({ def, dims }: { def: AccessoryDef; dims: BodyDimensions }) {
  const { legR, hipW } = dims;
  const legGap = hipW * 0.52;
  const accent = def.look.accent ?? def.look.color;
  return (
    <group>
      {[-1, 1].map((side) => (
        <group key={side} position={[side * legGap, legR * 0.7, legR * 0.7]}>
          <mesh>
            <boxGeometry args={[legR * 2.4, legR * 1.4, legR * 3.6]} />
            <meshStandardMaterial color={def.look.color} />
          </mesh>
          <mesh position={[0, -legR * 0.6, 0]}>
            <boxGeometry args={[legR * 2.5, legR * 0.3, legR * 3.7]} />
            <meshStandardMaterial color={accent} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

function Earrings({ def, dims }: { def: AccessoryDef; dims: BodyDimensions }) {
  const r = dims.headR;
  return (
    <group position={[0, headCenter(dims) - r * 0.1, 0]}>
      {[-1, 1].map((side) => (
        <mesh key={side} position={[side * r * 1.0, 0, 0]}>
          <sphereGeometry args={[r * 0.12, 12, 10]} />
          <meshStandardMaterial color={def.look.color} metalness={0.8} roughness={0.25} />
        </mesh>
      ))}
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
