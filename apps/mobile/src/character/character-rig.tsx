import type { Gender, LifeStage } from "@hayattasim/shared";
import { useFrame } from "@react-three/fiber";
import { type ReactNode, useMemo, useRef } from "react";
import type { Group } from "three";

import {
  BottomPelvis,
  BottomShin,
  BottomThigh,
  EarringWear,
  HatWear,
  RingWear,
  ShoeWear,
  TopForearm,
  TopTorso,
  TopUpperArm,
  type WearSet,
} from "./accessory-3d";
import { torsoPoints } from "./body-geometry";
import {
  type BodyDimensions,
  hairColorOf,
  type Rig,
  rigOf,
  shade,
  UNDERWEAR_COLOR,
  UNDERWEAR_TRIM,
} from "./body-model";
import type { Pose } from "./pose";

interface Joints {
  root: Group | null;
  spine: Group | null;
  head: Group | null;
  shL: Group | null;
  shR: Group | null;
  elL: Group | null;
  elR: Group | null;
  hipL: Group | null;
  hipR: Group | null;
  kneeL: Group | null;
  kneeR: Group | null;
  footL: Group | null;
  footR: Group | null;
}

/**
 * İnsana benzeyen karakter iskeleti: gövde (yumuşak profil), boyun, yüz (göz, kaş, burun, ağız, kulak),
 * saç, kollar (omuz-dirsek-el), bacaklar (kalça-diz-ayak, ayak parmaklarıyla). Eklemler her karede
 * `getPose()` ile döner; kıyafet ve aksesuarlar eklemlerin içinde olduğu için harekete uyar.
 */
export function CharacterRig({
  dims,
  gender,
  skin,
  stage,
  wear,
  getPose,
  heldRight,
}: {
  dims: BodyDimensions;
  gender: Gender;
  skin: string;
  stage: LifeStage;
  wear: WearSet;
  getPose(): Pose;
  /** Sağ elde tutulan nesne (ör. bayrak). */
  heldRight?: ReactNode;
}) {
  const rig = useMemo(() => rigOf(dims), [dims]);
  const female = gender === "female";
  const j = useRef<Joints>({
    root: null,
    spine: null,
    head: null,
    shL: null,
    shR: null,
    elL: null,
    elR: null,
    hipL: null,
    hipR: null,
    kneeL: null,
    kneeR: null,
    footL: null,
    footR: null,
  }).current;

  useFrame(() => {
    const p = getPose();
    if (j.root) j.root.position.y = dims.legH * (1 + p.bob);
    j.spine?.rotation.set(p.lean, 0, 0);
    j.head?.rotation.set(p.headX, p.headY, p.headZ);
    j.shL?.rotation.set(p.shL.x, 0, p.shL.z);
    j.shR?.rotation.set(p.shR.x, 0, p.shR.z);
    j.elL?.rotation.set(p.elL, 0, 0);
    j.elR?.rotation.set(p.elR, 0, 0);
    j.hipL?.rotation.set(p.hipL, 0, 0);
    j.hipR?.rotation.set(p.hipR, 0, 0);
    j.kneeL?.rotation.set(p.kneeL, 0, 0);
    j.kneeR?.rotation.set(p.kneeR, 0, 0);
    j.footL?.rotation.set(p.footL, 0, 0);
    j.footR?.rotation.set(p.footR, 0, 0);
  });

  const zScale = dims.torsoD / dims.torsoW;
  const torso = useMemo(() => torsoPoints(dims, female), [dims, female]);
  const tank = useMemo(() => torsoPoints(dims, female, 1.035, 0.3, 0.94), [dims, female]);
  const strapX = dims.torsoW * 0.5;

  const set = (name: keyof Joints) => (g: Group | null) => {
    j[name] = g;
  };

  const leg = (side: 1 | -1) => {
    const hipRef = side === 1 ? "hipL" : "hipR";
    const kneeRef = side === 1 ? "kneeL" : "kneeR";
    const footRef = side === 1 ? "footL" : "footR";
    return (
      <group key={`leg${side}`} ref={set(hipRef)} position={[side * rig.legGap, 0, 0]}>
        <mesh position={[0, -rig.thigh / 2, 0]}>
          <cylinderGeometry args={[dims.legR * 1.22, dims.legR * 0.98, rig.thigh, 16]} />
          <meshStandardMaterial color={skin} />
        </mesh>
        {/* Boxer paçası */}
        <mesh position={[0, -rig.thigh * 0.1, 0]}>
          <cylinderGeometry args={[dims.legR * 1.28, dims.legR * 1.2, rig.thigh * 0.24, 16]} />
          <meshStandardMaterial color={UNDERWEAR_COLOR} />
        </mesh>
        <BottomThigh def={wear.bottom} dims={dims} rig={rig} />
        <group ref={set(kneeRef)} position={[0, -rig.thigh, 0]}>
          <mesh>
            <sphereGeometry args={[dims.legR * 1.0, 14, 12]} />
            <meshStandardMaterial color={skin} />
          </mesh>
          <mesh position={[0, -rig.shin / 2, 0]}>
            <cylinderGeometry args={[dims.legR * 0.98, dims.legR * 0.7, rig.shin, 16]} />
            <meshStandardMaterial color={skin} />
          </mesh>
          {/* Baldır */}
          <mesh position={[0, -rig.shin * 0.28, -dims.legR * 0.35]} scale={[1, 1.4, 0.9]}>
            <sphereGeometry args={[dims.legR * 0.85, 12, 10]} />
            <meshStandardMaterial color={skin} />
          </mesh>
          <BottomShin def={wear.bottom} dims={dims} rig={rig} />
          <group ref={set(footRef)} position={[0, -rig.shin, 0]}>
            <Foot dims={dims} rig={rig} skin={skin} bare={!wear.shoes} />
            <ShoeWear def={wear.shoes} dims={dims} rig={rig} />
          </group>
        </group>
      </group>
    );
  };

  const arm = (side: 1 | -1) => {
    const shRef = side === 1 ? "shL" : "shR";
    const elRef = side === 1 ? "elL" : "elR";
    const { armR } = dims;
    return (
      <group
        key={`arm${side}`}
        ref={set(shRef)}
        position={[side * rig.shoulderX, rig.shoulderY, 0]}
      >
        <mesh>
          <sphereGeometry args={[armR * 1.38, 14, 12]} />
          <meshStandardMaterial color={skin} />
        </mesh>
        <mesh position={[0, -rig.upperArm / 2, 0]}>
          <cylinderGeometry args={[armR * 1.25, armR * 1.02, rig.upperArm, 14]} />
          <meshStandardMaterial color={skin} />
        </mesh>
        <TopUpperArm def={wear.top} dims={dims} rig={rig} />
        <group ref={set(elRef)} position={[0, -rig.upperArm, 0]}>
          <mesh>
            <sphereGeometry args={[armR * 1.02, 12, 10]} />
            <meshStandardMaterial color={skin} />
          </mesh>
          <mesh position={[0, -rig.foreArm / 2, 0]}>
            <cylinderGeometry args={[armR * 1.0, armR * 0.78, rig.foreArm, 14]} />
            <meshStandardMaterial color={skin} />
          </mesh>
          <TopForearm def={wear.top} dims={dims} rig={rig} />
          <group position={[0, -rig.foreArm, 0]}>
            <Hand dims={dims} skin={skin} side={side} />
            {side === 1 ? <RingWear def={wear.ring} dims={dims} /> : null}
            {side === -1 ? heldRight : null}
          </group>
        </group>
      </group>
    );
  };

  return (
    <group ref={set("root")} position={[0, dims.legH, 0]}>
      {/* Leğen */}
      <mesh scale={[1, 0.72, zScale]}>
        <sphereGeometry args={[dims.hipW * 1.06, 20, 14]} />
        <meshStandardMaterial color={skin} />
      </mesh>
      {/* Boxer */}
      <mesh position={[0, dims.torsoH * 0.05, 0]} scale={[1, 1, zScale]}>
        <cylinderGeometry args={[dims.hipW * 1.1, dims.hipW * 1.16, dims.torsoH * 0.26, 24]} />
        <meshStandardMaterial color={UNDERWEAR_COLOR} />
      </mesh>
      <mesh position={[0, dims.torsoH * 0.17, 0]} scale={[1, 1, zScale]}>
        <cylinderGeometry args={[dims.hipW * 1.08, dims.hipW * 1.08, dims.torsoH * 0.04, 24]} />
        <meshStandardMaterial color={UNDERWEAR_TRIM} />
      </mesh>
      <BottomPelvis def={wear.bottom} dims={dims} female={female} />
      {leg(1)}
      {leg(-1)}

      <group ref={set("spine")}>
        <mesh scale={[1, 1, zScale]}>
          <latheGeometry args={[torso, 28]} />
          <meshStandardMaterial color={skin} />
        </mesh>
        {/* Göğüs (kadın) */}
        {female
          ? [-1, 1].map((s) => (
              <mesh
                key={`bust${s}`}
                position={[s * dims.torsoW * 0.4, dims.torsoH * 0.66, dims.torsoD * 0.82]}
                scale={[1, 0.95, 0.9]}
              >
                <sphereGeometry args={[dims.torsoW * 0.3, 16, 12]} />
                <meshStandardMaterial color={skin} />
              </mesh>
            ))
          : null}
        {/* Atlet / büstiyer */}
        {wear.top ? null : female ? (
          <group>
            {[-1, 1].map((s) => (
              <mesh
                key={`cup${s}`}
                position={[s * dims.torsoW * 0.4, dims.torsoH * 0.66, dims.torsoD * 0.9]}
                scale={[1, 0.95, 0.85]}
              >
                <sphereGeometry args={[dims.torsoW * 0.31, 16, 12]} />
                <meshStandardMaterial color={UNDERWEAR_COLOR} />
              </mesh>
            ))}
            <mesh position={[0, dims.torsoH * 0.6, 0]} scale={[1, 1, zScale]}>
              <cylinderGeometry
                args={[dims.torsoW * 0.97, dims.torsoW * 0.94, dims.torsoH * 0.1, 24]}
              />
              <meshStandardMaterial color={UNDERWEAR_COLOR} />
            </mesh>
          </group>
        ) : (
          <group>
            <mesh scale={[1, 1, zScale]}>
              <latheGeometry args={[tank, 28]} />
              <meshStandardMaterial color={UNDERWEAR_COLOR} />
            </mesh>
            {[-1, 1].map((s) => (
              <mesh
                key={`strap${s}`}
                position={[s * strapX, dims.torsoH * 0.9, 0]}
                scale={[0.35, 1, zScale * 1.05]}
              >
                <boxGeometry args={[dims.torsoW * 0.5, dims.torsoH * 0.2, dims.torsoW * 0.9]} />
                <meshStandardMaterial color={UNDERWEAR_COLOR} />
              </mesh>
            ))}
          </group>
        )}
        <TopTorso def={wear.top} dims={dims} female={female} />
        {arm(1)}
        {arm(-1)}

        {/* Boyun ve baş */}
        <mesh position={[0, dims.torsoH + rig.neckH * 0.35, 0]}>
          <cylinderGeometry args={[dims.headR * 0.34, dims.headR * 0.38, rig.neckH * 1.3, 16]} />
          <meshStandardMaterial color={skin} />
        </mesh>
        <group ref={set("head")} position={[0, dims.torsoH + rig.neckH * 0.1, 0]}>
          <group position={[0, dims.headR * 0.85 - rig.neckH * 0.1, 0]}>
            <Head dims={dims} female={female} skin={skin} stage={stage} />
            <HatWear def={wear.hat} dims={dims} />
            <EarringWear def={wear.earring} dims={dims} />
          </group>
        </group>
      </group>
    </group>
  );
}

function Hand({ dims, skin, side }: { dims: BodyDimensions; skin: string; side: 1 | -1 }) {
  const r = dims.armR;
  return (
    <group>
      <mesh>
        <sphereGeometry args={[r * 0.8, 10, 8]} />
        <meshStandardMaterial color={skin} />
      </mesh>
      {/* Avuç */}
      <mesh position={[0, -r * 1.25, 0]} scale={[1.1, 1.35, 0.62]}>
        <sphereGeometry args={[r * 1.05, 14, 12]} />
        <meshStandardMaterial color={skin} />
      </mesh>
      {/* Parmaklar */}
      <mesh position={[0, -r * 2.35, r * 0.1]} scale={[1.05, 1, 0.55]}>
        <capsuleGeometry args={[r * 0.82, r * 0.9, 4, 10]} />
        <meshStandardMaterial color={skin} />
      </mesh>
      {/* Başparmak */}
      <mesh position={[side * -r * 0.95, -r * 1.35, r * 0.45]} rotation={[0.4, 0, side * 0.5]}>
        <capsuleGeometry args={[r * 0.32, r * 0.8, 4, 8]} />
        <meshStandardMaterial color={skin} />
      </mesh>
    </group>
  );
}

function Foot({
  dims,
  rig,
  skin,
  bare,
}: {
  dims: BodyDimensions;
  rig: Rig;
  skin: string;
  bare: boolean;
}) {
  const r = dims.legR;
  const nail = shade(skin, 0.25);
  return (
    <group>
      {/* Ayak bileği ve topuk */}
      <mesh position={[0, -rig.footH * 0.15, -r * 0.1]}>
        <sphereGeometry args={[r * 0.72, 12, 10]} />
        <meshStandardMaterial color={skin} />
      </mesh>
      {/* Ayak tabanı */}
      <mesh position={[0, -rig.footH * 0.55, r * 1.05]} scale={[1, 0.42, 1]}>
        <capsuleGeometry args={[r * 0.82, r * 1.9, 6, 12]} />
        <meshStandardMaterial color={skin} />
      </mesh>
      {/* Ayak parmakları */}
      {bare
        ? [0, 1, 2, 3, 4].map((i) => (
            <mesh
              key={i}
              position={[
                (i - 2) * r * 0.36,
                -rig.footH * 0.7,
                r * 2.35 - Math.abs(i - 1) * r * 0.08,
              ]}
            >
              <sphereGeometry args={[r * (i === 2 ? 0.3 : 0.25), 8, 8]} />
              <meshStandardMaterial color={nail} />
            </mesh>
          ))
        : null}
    </group>
  );
}

/** Baş (başın merkezi orijindir, yüz +z'ye bakar): kafatası, çene, burun, ağız, gözler, kaşlar, kulaklar, saç. */
function Head({
  dims,
  female,
  skin,
  stage,
}: {
  dims: BodyDimensions;
  female: boolean;
  skin: string;
  stage: LifeStage;
}) {
  const r = dims.headR;
  const hair = hairColorOf(stage);
  const baby = dims.kind === "baby";
  const lip = shade(skin, -0.28);
  const nostril = shade(skin, -0.45);
  const browColor = stage === "oldAge" ? "#b8bcc4" : hair;
  const eyeY = r * (baby ? 0.02 : 0.12);
  const eyeX = r * (baby ? 0.4 : 0.34);
  const mouthY = -r * (baby ? 0.38 : 0.45);
  return (
    <group>
      {/* Kafatası */}
      <mesh scale={[0.93, 1.06, 0.99]}>
        <sphereGeometry args={[r, 32, 24]} />
        <meshStandardMaterial color={skin} />
      </mesh>
      {/* Çene */}
      <mesh position={[0, -r * 0.5, r * 0.3]} scale={[0.95, baby ? 0.85 : 0.78, 0.9]}>
        <sphereGeometry args={[r * 0.62, 20, 14]} />
        <meshStandardMaterial color={skin} />
      </mesh>
      {/* Yanaklar */}
      {[-1, 1].map((s) => (
        <mesh key={`cheek${s}`} position={[s * r * 0.5, -r * 0.2, r * 0.66]} scale={[1, 0.9, 0.7]}>
          <sphereGeometry args={[r * (baby ? 0.3 : 0.22), 12, 10]} />
          <meshStandardMaterial color={skin} />
        </mesh>
      ))}
      {/* Burun */}
      <mesh position={[0, -r * 0.1, r * 0.97]} scale={[0.75, 1.15, 1.05]}>
        <sphereGeometry args={[r * (baby ? 0.12 : 0.15), 14, 12]} />
        <meshStandardMaterial color={skin} />
      </mesh>
      <mesh position={[0, r * 0.08, r * 0.92]} rotation={[0.25, 0, 0]} scale={[0.6, 1.4, 0.7]}>
        <sphereGeometry args={[r * 0.1, 10, 8]} />
        <meshStandardMaterial color={skin} />
      </mesh>
      {[-1, 1].map((s) => (
        <mesh key={`nostril${s}`} position={[s * r * 0.07, -r * 0.19, r * 1.0]}>
          <sphereGeometry args={[r * 0.03, 6, 6]} />
          <meshStandardMaterial color={nostril} />
        </mesh>
      ))}
      {/* Ağız: gülümseme yayı + dudak */}
      <mesh position={[0, mouthY, r * 0.9]} rotation={[0, 0, Math.PI]}>
        <torusGeometry args={[r * 0.2, r * 0.032, 8, 18, Math.PI * 0.85]} />
        <meshStandardMaterial color={lip} />
      </mesh>
      <mesh position={[0, mouthY - r * 0.07, r * 0.9]} scale={[1.8, 0.7, 0.8]}>
        <sphereGeometry args={[r * 0.06, 8, 6]} />
        <meshStandardMaterial color={lip} />
      </mesh>
      {/* Gözler: beyaz, iris, göz bebeği, ışık */}
      {[-1, 1].map((s) => (
        <group key={`eye${s}`} position={[s * eyeX, eyeY, r * 0.8]}>
          <mesh scale={[1, 0.82, 0.55]}>
            <sphereGeometry args={[r * 0.16, 14, 12]} />
            <meshStandardMaterial color="#f7f7f5" />
          </mesh>
          <mesh position={[0, 0, r * 0.07]}>
            <sphereGeometry args={[r * 0.085, 12, 10]} />
            <meshStandardMaterial color="#4a3422" />
          </mesh>
          <mesh position={[0, 0, r * 0.13]}>
            <sphereGeometry args={[r * 0.04, 8, 8]} />
            <meshStandardMaterial color="#0c0c10" />
          </mesh>
          <mesh position={[s * -r * 0.025, r * 0.03, r * 0.15]}>
            <sphereGeometry args={[r * 0.015, 6, 6]} />
            <meshStandardMaterial color="#ffffff" emissive="#ffffff" emissiveIntensity={0.6} />
          </mesh>
          {/* Üst kapak */}
          <mesh position={[0, r * 0.06, r * 0.03]} scale={[1.1, 0.3, 0.7]}>
            <sphereGeometry args={[r * 0.16, 12, 8]} />
            <meshStandardMaterial color={skin} />
          </mesh>
        </group>
      ))}
      {/* Kaşlar */}
      {[-1, 1].map((s) => (
        <mesh
          key={`brow${s}`}
          position={[s * eyeX, eyeY + r * 0.24, r * 0.88]}
          rotation={[0, 0, s * -0.12]}
          scale={[1, 1, 0.6]}
        >
          <capsuleGeometry args={[r * 0.025, r * 0.22, 3, 8]} />
          <meshStandardMaterial color={browColor} />
        </mesh>
      ))}
      {/* Kulaklar */}
      {[-1, 1].map((s) => (
        <mesh
          key={`ear${s}`}
          position={[s * r * 0.93, -r * 0.02, -r * 0.02]}
          scale={[0.45, 1, 0.8]}
        >
          <sphereGeometry args={[r * 0.19, 12, 10]} />
          <meshStandardMaterial color={skin} />
        </mesh>
      ))}
      <Hair r={r} kind={dims.kind} female={female} color={hair} stage={stage} />
    </group>
  );
}

function Hair({
  r,
  kind,
  female,
  color,
  stage,
}: {
  r: number;
  kind: BodyDimensions["kind"];
  female: boolean;
  color: string;
  stage: LifeStage;
}) {
  const mat = <meshStandardMaterial color={color} roughness={0.9} />;
  if (kind === "baby") {
    return (
      <group>
        <mesh position={[0, r * 1.02, r * 0.1]} scale={[1, 1.3, 1]}>
          <sphereGeometry args={[r * 0.13, 10, 8]} />
          {mat}
        </mesh>
        <mesh position={[0, r * 0.9, r * 0.15]} scale={[1.2, 0.6, 1.1]}>
          <sphereGeometry args={[r * 0.18, 10, 8]} />
          {mat}
        </mesh>
      </group>
    );
  }
  const longHair = female && stage !== "oldAge";
  return (
    <group>
      {/* Üst ve arka saç kabuğu; alın açık kalır */}
      <mesh position={[0, r * 0.04, -r * 0.1]} rotation={[-0.5, 0, 0]} scale={[0.97, 1.08, 1.02]}>
        <sphereGeometry args={[r * 1.05, 28, 18, 0, Math.PI * 2, 0, Math.PI * 0.6]} />
        {mat}
      </mesh>
      {/* Kakül / ön perde */}
      <mesh position={[0, r * 0.62, r * 0.62]} rotation={[0.9, 0, 0]} scale={[1, 0.5, 0.45]}>
        <sphereGeometry args={[r * 0.62, 16, 10]} />
        {mat}
      </mesh>
      {/* Favoriler */}
      {[-1, 1].map((s) => (
        <mesh key={`side${s}`} position={[s * r * 0.9, r * 0.1, r * 0.1]} scale={[0.4, 1.3, 0.55]}>
          <sphereGeometry args={[r * 0.3, 10, 8]} />
          {mat}
        </mesh>
      ))}
      {longHair ? (
        <group>
          <mesh position={[0, -r * 1.0, -r * 0.62]} scale={[1.15, 1, 0.75]}>
            <capsuleGeometry args={[r * 0.66, r * 1.6, 8, 16]} />
            {mat}
          </mesh>
          {[-1, 1].map((s) => (
            <mesh
              key={`lock${s}`}
              position={[s * r * 0.85, -r * 0.55, r * 0.05]}
              scale={[0.6, 1, 0.7]}
            >
              <capsuleGeometry args={[r * 0.24, r * 1.1, 6, 10]} />
              {mat}
            </mesh>
          ))}
        </group>
      ) : null}
    </group>
  );
}
