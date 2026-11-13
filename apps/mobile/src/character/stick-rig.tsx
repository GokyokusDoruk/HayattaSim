import type { Gender, LifeStage } from "@hayattasim/shared";
import { useFrame } from "@react-three/fiber";
import { type ReactNode, useMemo, useRef } from "react";
import type { Group } from "three";

import {
  BottomPelvis,
  BottomShin,
  BottomThigh,
  BeltWear,
  EarringWear,
  GlassesWear,
  HatWear,
  NecklaceWear,
  ScarfWear,
  ShoeWear,
  TopForearm,
  TopTorso,
  TopUpperArm,
  type WearSet,
} from "./accessory-3d";
import { type BodyDimensions, rigOf } from "./body-model";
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

/** Çizgi rengi dönemle koyudan griye açılır (yaşlandıkça solar). */
const INK: Record<LifeStage, string> = {
  childhood: "#1c1a1f",
  youth: "#1c1a1f",
  adulthood: "#1c1a1f",
  middleAge: "#454850",
  oldAge: "#7b7f88",
};

/** Çöp adam için ince ölçüler: kıyafet parçaları da bu ölçülerle çizilir, ince çizgilere oturur. */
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

/** Kıyafet parçalarının ölçüsü: çizgilerden bol (taşma olmasın, sweatshirt gibi bol dursun). */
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
 * Çöp adam karakter, çizimdeki gibi: yuvarlak baş (halka gözler, gülümseme), tek çizgi gövde, düz çizgi
 * kollar ve bacaklar. Kıvrım yoktur; çizgiler 3 boyutlu ince çubuklardır. Çocukta baş iri ve boy kısa,
 * orta yaşta hafif, yaşlıda belirgin kamburluk ve solmuş çizgiler vardır; kadında göz kirpikleri çizilir.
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
  const cd = useMemo(() => clothDimensions(dims), [dims]);
  const female = gender === "female";
  const stoop = STOOP[stage];
  const ink = INK[stage];
  const lr = 0.012;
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
  const mat = <meshStandardMaterial color={ink} roughness={0.6} />;
  /** Düz çizgi parçası: orijinden aşağı doğru `len` uzunlukta çubuk. */
  const line = (len: number, key?: string) => (
    <mesh key={key} position={[0, -len / 2, 0]}>
      <cylinderGeometry args={[lr, lr, len, 10]} />
      {mat}
    </mesh>
  );
  /** Eklem dolgusu: çizgiyle aynı kalınlıkta, eğilince boşluk kalmasın. */
  const joint = (
    <mesh>
      <sphereGeometry args={[lr, 10, 8]} />
      {mat}
    </mesh>
  );

  const leg = (side: 1 | -1) => {
    const hipRef = side === 1 ? "hipL" : "hipR";
    const kneeRef = side === 1 ? "kneeL" : "kneeR";
    const footRef = side === 1 ? "footL" : "footR";
    return (
      <group key={`leg${side}`} ref={set(hipRef)} position={[side * rig.legGap, 0, 0]}>
        {joint}
        {line(rig.thigh)}
        <BottomThigh def={wear.bottom} dims={cd} rig={rig} />
        <group ref={set(kneeRef)} position={[0, -rig.thigh, 0]}>
          {joint}
          {line(rig.shin)}
          <BottomShin def={wear.bottom} dims={cd} rig={rig} />
          <group ref={set(footRef)} position={[0, -rig.shin, 0]}>
            {joint}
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
        {joint}
        {line(rig.upperArm)}
        <TopUpperArm def={wear.top} dims={cd} rig={rig} />
        <group ref={set(elRef)} position={[0, -rig.upperArm, 0]}>
          {joint}
          {line(rig.foreArm)}
          <TopForearm def={wear.top} dims={cd} rig={rig} />
          {side === 1 ? <NecklaceWear def={wear.ring} dims={cd} y={-rig.foreArm * 0.78} /> : null}
          <group position={[0, -rig.foreArm, 0]}>
            {joint}
            {side === -1 ? heldRight : null}
          </group>
        </group>
      </group>
    );
  };

  return (
    <group ref={set("root")} position={[0, dims.legH, 0]}>
      {/* Kalça çizgisi */}
      <mesh rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[lr, lr, rig.legGap * 2, 10]} />
        {mat}
      </mesh>
      <BottomPelvis def={wear.bottom} dims={cd} female={female} />
      {leg(1)}
      {leg(-1)}

      <group ref={set("spine")}>
        {/* Gövde çizgisi */}
        <mesh position={[0, dims.torsoH / 2, 0]}>
          <cylinderGeometry args={[lr, lr, dims.torsoH, 10]} />
          {mat}
        </mesh>
        {/* Omuz çizgisi */}
        <mesh position={[0, rig.shoulderY, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[lr, lr, rig.shoulderX * 2, 10]} />
          {mat}
        </mesh>
        <TopTorso def={wear.top} dims={cd} female={female} />
        <BeltWear def={wear.belt} dims={cd} />
        <ScarfWear def={wear.scarf} dims={cd} />
        {arm(1)}
        {arm(-1)}

        <group ref={set("head")} position={[0, dims.torsoH + rig.neckH * 0.1, 0]}>
          <group position={[0, dims.headR * 0.85 - rig.neckH * 0.1, 0]}>
            <StickHead r={dims.headR} lr={lr} skin={skin} ink={ink} female={female} />
            <HatWear def={wear.hat} dims={dims} />
            <EarringWear def={wear.earring} dims={dims} />
            <GlassesWear def={wear.glasses} dims={dims} />
          </group>
        </group>
      </group>
    </group>
  );
}

/** Baş (merkez orijin, yüz +z'ye bakar): düz renk küre, halka gözler, gülümseme yayı. */
function StickHead({
  r,
  lr,
  skin,
  ink,
  female,
}: {
  r: number;
  lr: number;
  skin: string;
  ink: string;
  female: boolean;
}) {
  const inkMat = <meshStandardMaterial color={ink} roughness={0.6} />;
  // Küre yüzeyi üzerinde (x, y) noktasının z'si.
  const surfaceZ = (x: number, y: number) => Math.sqrt(Math.max(0, r * r - x * x - y * y));
  const eyeX = r * 0.34;
  const eyeY = r * 0.14;
  const eyeR = r * 0.14;
  return (
    <group>
      <mesh>
        <sphereGeometry args={[r, 32, 24]} />
        <meshStandardMaterial color={skin} roughness={0.7} />
      </mesh>
      {/* Halka gözler */}
      {[-1, 1].map((s) => (
        <group key={`eye${s}`} position={[s * eyeX, eyeY, surfaceZ(eyeX, eyeY)]}>
          <mesh>
            <torusGeometry args={[eyeR, lr * 0.55, 8, 24]} />
            {inkMat}
          </mesh>
          {female
            ? [-0.6, 0, 0.6].map((a) => (
                <mesh
                  key={a}
                  position={[s * eyeR * (1.1 + Math.abs(a) * 0.15), eyeR * (0.55 + a * 0.5), 0]}
                  rotation={[0, 0, -s * (0.7 + a * 0.5)]}
                >
                  <cylinderGeometry args={[lr * 0.35, lr * 0.35, eyeR * 0.7, 6]} />
                  {inkMat}
                </mesh>
              ))
            : null}
        </group>
      ))}
      {/* Gülümseme: alt yarım halka */}
      <mesh position={[0, -r * 0.12, r * 0.86]} rotation={[0, 0, Math.PI * 1.1]}>
        <torusGeometry args={[r * 0.4, lr * 0.55, 8, 24, Math.PI * 0.8]} />
        {inkMat}
      </mesh>
    </group>
  );
}
