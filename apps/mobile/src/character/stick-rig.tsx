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
import { type BodyDimensions, type Rig, rigOf, shade } from "./body-model";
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

/** Dönemlere göre duruş: orta yaşta hafif, yaşlılıkta belirgin kamburluk (radyan, öne eğim). */
const STOOP: Record<LifeStage, number> = {
  childhood: 0,
  youth: 0,
  adulthood: 0,
  middleAge: 0.07,
  oldAge: 0.24,
};

const HAIR_COLOR: Record<LifeStage, string> = {
  childhood: "#4a3322",
  youth: "#3b2a20",
  adulthood: "#3b2a20",
  middleAge: "#6f655f",
  oldAge: "#d3d6db",
};

/** Çöp adam için ince ölçüler: kıyafet parçaları da bu ölçülerle çizilir, ince uzuvlara oturur. */
export function stickDimensions(dims: BodyDimensions): BodyDimensions {
  return {
    ...dims,
    legR: dims.legR * 0.55,
    armR: dims.armR * 0.55,
    torsoW: dims.torsoW * 0.62,
    torsoD: dims.torsoD * 0.62,
    hipW: dims.hipW * 0.62,
  };
}

/** Kıyafet parçalarının ölçüsü: uzuv ve gövdeden bir miktar bol (taşma olmasın, sweatshirt gibi bol dursun). */
export function clothDimensions(dims: BodyDimensions): BodyDimensions {
  return {
    ...dims,
    legR: dims.legR * 1.18,
    armR: dims.armR * 1.15,
    torsoW: dims.torsoW * 1.12,
    torsoD: dims.torsoD * 1.18,
    hipW: dims.hipW * 1.12,
  };
}

/**
 * Çöp adam karakter: yuvarlak baş (iki nokta göz, gülümseme), ince çubuk gövde ve uzuvlar, yuvarlak
 * eklemler. Beş yaş dönemi için ayrı görünür: çocukta iri baş ve kısa boy, gençte uzun saç/kısa saç,
 * yetişkinde tam boy, orta yaşta kırlaşan saç ve bıyık, yaşlıda kamburluk, beyaz saç ve sakal/topuz.
 * Eklemler her karede `getPose()` ile döner; kıyafet ve aksesuarlar eklemlerin içinde olduğundan oturur.
 */
export function StickRig({
  dims: bodyDims,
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
  const dims = useMemo(() => stickDimensions(bodyDims), [bodyDims]);
  const rig = useMemo(() => rigOf(dims), [dims]);
  // Kıyafet ölçüleri bol tutulur: ince çubuk uzuvlar hiçbir yerden dışarı taşmaz.
  const cd = useMemo(() => clothDimensions(dims), [dims]);
  const female = gender === "female";
  const stoop = STOOP[stage];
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
    j.spine?.rotation.set(p.lean + stoop, 0, 0);
    j.head?.rotation.set(p.headX - stoop * 0.6, p.headY, p.headZ);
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

  const set = (name: keyof Joints) => (g: Group | null) => {
    j[name] = g;
  };
  const mat = <meshStandardMaterial color={skin} roughness={0.7} />;
  const limb = dims.legR * 0.72;
  const armLimb = dims.armR * 0.72;

  const leg = (side: 1 | -1) => {
    const hipRef = side === 1 ? "hipL" : "hipR";
    const kneeRef = side === 1 ? "kneeL" : "kneeR";
    const footRef = side === 1 ? "footL" : "footR";
    return (
      <group key={`leg${side}`} ref={set(hipRef)} position={[side * rig.legGap, 0, 0]}>
        <mesh position={[0, -rig.thigh / 2, 0]}>
          <capsuleGeometry args={[limb, rig.thigh, 6, 12]} />
          {mat}
        </mesh>
        <BottomThigh def={wear.bottom} dims={cd} rig={rig} />
        <group ref={set(kneeRef)} position={[0, -rig.thigh, 0]}>
          <mesh>
            <sphereGeometry args={[limb * 1.15, 12, 10]} />
            {mat}
          </mesh>
          <mesh position={[0, -rig.shin / 2, 0]}>
            <capsuleGeometry args={[limb, rig.shin, 6, 12]} />
            {mat}
          </mesh>
          <BottomShin def={wear.bottom} dims={cd} rig={rig} />
          <group ref={set(footRef)} position={[0, -rig.shin, 0]}>
            <StickFoot rig={rig} r={limb} skin={skin} />
            <ShoeWear def={wear.shoes} dims={cd} rig={rig} />
          </group>
        </group>
      </group>
    );
  };

  const arm = (side: 1 | -1) => {
    const shRef = side === 1 ? "shL" : "shR";
    const elRef = side === 1 ? "elL" : "elR";
    return (
      <group
        key={`arm${side}`}
        ref={set(shRef)}
        position={[side * rig.shoulderX, rig.shoulderY, 0]}
      >
        <mesh>
          <sphereGeometry args={[armLimb * 1.2, 12, 10]} />
          {mat}
        </mesh>
        <mesh position={[0, -rig.upperArm / 2, 0]}>
          <capsuleGeometry args={[armLimb, rig.upperArm, 6, 12]} />
          {mat}
        </mesh>
        <TopUpperArm def={wear.top} dims={cd} rig={rig} />
        <group ref={set(elRef)} position={[0, -rig.upperArm, 0]}>
          <mesh>
            <sphereGeometry args={[armLimb * 1.15, 12, 10]} />
            {mat}
          </mesh>
          <mesh position={[0, -rig.foreArm / 2, 0]}>
            <capsuleGeometry args={[armLimb, rig.foreArm, 6, 12]} />
            {mat}
          </mesh>
          <TopForearm def={wear.top} dims={cd} rig={rig} />
          <group position={[0, -rig.foreArm, 0]}>
            <mesh>
              <sphereGeometry args={[armLimb * 1.55, 14, 12]} />
              {mat}
            </mesh>
            {side === 1 ? (
              <RingWear def={wear.ring} dims={{ ...dims, armR: armLimb * 1.55 }} />
            ) : null}
            {side === -1 ? heldRight : null}
          </group>
        </group>
      </group>
    );
  };

  return (
    <group ref={set("root")} position={[0, dims.legH, 0]}>
      {/* Kalça çubuğu */}
      <mesh rotation={[0, 0, Math.PI / 2]}>
        <capsuleGeometry args={[limb, rig.legGap * 2, 6, 12]} />
        {mat}
      </mesh>
      <BottomPelvis def={wear.bottom} dims={cd} female={female} />
      {leg(1)}
      {leg(-1)}

      <group ref={set("spine")}>
        {/* Gövde çubuğu */}
        <mesh position={[0, dims.torsoH / 2, 0]}>
          <capsuleGeometry args={[dims.torsoW * 0.34, dims.torsoH, 6, 14]} />
          {mat}
        </mesh>
        {/* Omuz çubuğu */}
        <mesh position={[0, rig.shoulderY, 0]} rotation={[0, 0, Math.PI / 2]}>
          <capsuleGeometry args={[armLimb, rig.shoulderX * 2, 6, 12]} />
          {mat}
        </mesh>
        <TopTorso def={wear.top} dims={cd} female={female} />
        {arm(1)}
        {arm(-1)}

        {/* Boyun ve baş */}
        <mesh position={[0, dims.torsoH + rig.neckH * 0.3, 0]}>
          <capsuleGeometry args={[limb * 0.8, rig.neckH, 6, 10]} />
          {mat}
        </mesh>
        <group ref={set("head")} position={[0, dims.torsoH + rig.neckH * 0.1, 0]}>
          <group position={[0, dims.headR * 0.85 - rig.neckH * 0.1, 0]}>
            <StickHead dims={dims} skin={skin} female={female} stage={stage} />
            <HatWear def={wear.hat} dims={dims} />
            <EarringWear def={wear.earring} dims={dims} />
          </group>
        </group>
      </group>
    </group>
  );
}

function StickFoot({ rig, r, skin }: { rig: Rig; r: number; skin: string }) {
  return (
    <mesh position={[0, -rig.footH * 0.45, r * 1.5]} rotation={[Math.PI / 2, 0, 0]}>
      <capsuleGeometry args={[r * 0.95, r * 2.2, 6, 10]} />
      <meshStandardMaterial color={skin} roughness={0.7} />
    </mesh>
  );
}

/** Baş (merkez orijin, yüz +z'ye bakar): yuvarlak kafa, nokta gözler, gülümseme ve dönem saçı. */
function StickHead({
  dims,
  skin,
  female,
  stage,
}: {
  dims: BodyDimensions;
  skin: string;
  female: boolean;
  stage: LifeStage;
}) {
  const r = dims.headR;
  const hair = HAIR_COLOR[stage];
  const hairMat = <meshStandardMaterial color={hair} roughness={0.9} />;
  const young = stage === "childhood";
  const old = stage === "oldAge";
  const ink = "#1c1a1f";
  return (
    <group>
      <mesh>
        <sphereGeometry args={[r, 32, 24]} />
        <meshStandardMaterial color={skin} roughness={0.7} />
      </mesh>
      {/* Gözler */}
      {[-1, 1].map((s) => (
        <mesh key={`eye${s}`} position={[s * r * 0.33, r * 0.08, r * 0.9]}>
          <sphereGeometry args={[r * (young ? 0.11 : 0.085), 10, 8]} />
          <meshStandardMaterial color={ink} />
        </mesh>
      ))}
      {/* Gülümseme */}
      <mesh position={[0, -r * 0.28, r * 0.9]} rotation={[0, 0, Math.PI]}>
        <torusGeometry args={[r * 0.24, r * 0.03, 8, 18, Math.PI * 0.8]} />
        <meshStandardMaterial color={ink} />
      </mesh>
      {/* Yanaklar (çocukta) */}
      {young
        ? [-1, 1].map((s) => (
            <mesh
              key={`cheek${s}`}
              position={[s * r * 0.58, -r * 0.12, r * 0.78]}
              scale={[1, 0.7, 0.4]}
            >
              <sphereGeometry args={[r * 0.14, 10, 8]} />
              <meshStandardMaterial color={shade("#ff8f9c", 0.1)} />
            </mesh>
          ))
        : null}
      {/* Saç kabuğu: yaşlıda seyrek (daha az örter) */}
      <mesh position={[0, r * 0.04, -r * 0.1]} rotation={[-0.5, 0, 0]} scale={[0.97, 1.08, 1.02]}>
        <sphereGeometry args={[r * 1.05, 28, 18, 0, Math.PI * 2, 0, Math.PI * (old ? 0.5 : 0.6)]} />
        {hairMat}
      </mesh>
      <StageHair r={r} female={female} stage={stage} mat={hairMat} />
      {/* Bıyık ve sakal (erkek, orta yaş ve yaşlı) */}
      {!female && stage === "middleAge" ? (
        <mesh position={[0, -r * 0.16, r * 0.9]} scale={[1.7, 0.45, 0.6]}>
          <sphereGeometry args={[r * 0.13, 10, 8]} />
          {hairMat}
        </mesh>
      ) : null}
      {!female && old ? (
        <group>
          <mesh position={[0, -r * 0.16, r * 0.9]} scale={[1.7, 0.45, 0.6]}>
            <sphereGeometry args={[r * 0.13, 10, 8]} />
            {hairMat}
          </mesh>
          <mesh position={[0, -r * 0.62, r * 0.62]} scale={[1.15, 1.25, 0.75]}>
            <sphereGeometry args={[r * 0.3, 12, 10]} />
            {hairMat}
          </mesh>
        </group>
      ) : null}
    </group>
  );
}

/** Döneme ve cinsiyete özgü saç eklentileri (kabuğun üstüne). */
function StageHair({
  r,
  female,
  stage,
  mat,
}: {
  r: number;
  female: boolean;
  stage: LifeStage;
  mat: ReactNode;
}) {
  if (stage === "childhood") {
    // Bebek: tek tutam (kız çocukta iki küçük top toka).
    return female ? (
      <group>
        {[-1, 1].map((s) => (
          <mesh key={`bun${s}`} position={[s * r * 0.8, r * 0.78, -r * 0.05]}>
            <sphereGeometry args={[r * 0.24, 12, 10]} />
            {mat}
          </mesh>
        ))}
      </group>
    ) : (
      <mesh position={[0, r * 1.08, r * 0.1]} scale={[0.8, 1.3, 0.8]}>
        <sphereGeometry args={[r * 0.14, 10, 8]} />
        {mat}
      </mesh>
    );
  }
  if (!female) return null;
  if (stage === "oldAge") {
    // Yaşlı kadın: topuz.
    return (
      <mesh position={[0, r * 0.9, -r * 0.55]}>
        <sphereGeometry args={[r * 0.36, 14, 12]} />
        {mat}
      </mesh>
    );
  }
  if (stage === "middleAge") {
    // Orta yaş: omuz hizasında kısa saç.
    return (
      <mesh position={[0, -r * 0.55, -r * 0.55]} scale={[1.15, 1, 0.75]}>
        <capsuleGeometry args={[r * 0.6, r * 0.7, 8, 16]} />
        {mat}
      </mesh>
    );
  }
  // Genç ve yetişkin kadın: uzun saç.
  return (
    <group>
      <mesh position={[0, -r * 1.0, -r * 0.62]} scale={[1.15, 1, 0.75]}>
        <capsuleGeometry args={[r * 0.66, r * 1.6, 8, 16]} />
        {mat}
      </mesh>
      {[-1, 1].map((s) => (
        <mesh key={`lock${s}`} position={[s * r * 0.85, -r * 0.55, r * 0.05]} scale={[0.6, 1, 0.7]}>
          <capsuleGeometry args={[r * 0.24, r * 1.1, 6, 10]} />
          {mat}
        </mesh>
      ))}
    </group>
  );
}
