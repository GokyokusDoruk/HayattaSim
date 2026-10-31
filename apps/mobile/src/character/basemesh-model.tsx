/* eslint-disable @typescript-eslint/no-require-imports -- Metro 3B modelleri yalnız require ile bağlar */
import type { Gender, LifeStage } from "@hayattasim/shared";
import { createPortal, useFrame, useLoader } from "@react-three/fiber";
import { Asset } from "expo-asset";
import { type ReactNode, useMemo } from "react";
import {
  Box3,
  type Bone,
  Color,
  type Material,
  type MeshStandardMaterial,
  Object3D,
  Quaternion,
  type SkinnedMesh,
  Vector3,
} from "three";
import { type GLTF, GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { clone as cloneSkinned } from "three/examples/jsm/utils/SkeletonUtils.js";

import {
  BottomPelvis,
  BottomShin,
  BottomThigh,
  EarringWear,
  HatWear,
  NecklaceWear,
  ShoeWear,
  TopForearm,
  TopTorso,
  TopUpperArm,
  type WearSet,
} from "./accessory-3d";
import type { BodyDimensions, Rig } from "./body-model";
import type { Pose } from "./pose";

/**
 * OpenGameArt "Human Basemeshes" (CC0, kamu malı): iskeletli düşük poligonlu erkek ve kadın gövde.
 * Yüzü, saçı ve kıyafeti yoktur; yüz ve saç kodla çizilen parçalarla, kıyafetler iskelete bağlı
 * çapalarla eklenir. Poz kemiklere uygulanır (koşma, düşünme, para sayma...).
 */
const MODELS = {
  male: require("../../assets/oga/male.glb") as number,
  female: require("../../assets/oga/female.glb") as number,
};

/** İç ad → modeldeki kemik adı (GLTFLoader noktaları atar: "upper_arm.L" → "upper_armL"). */
const BONE_NAMES = {
  pelvis: "hips",
  spine: "spine",
  chest: "chest",
  neck: "neck",
  head: "head",
  upperarm_l: "upper_armL",
  lowerarm_l: "forearmL",
  hand_l: "handL",
  upperarm_r: "upper_armR",
  lowerarm_r: "forearmR",
  hand_r: "handR",
  thigh_l: "thighL",
  calf_l: "shinL",
  foot_l: "footL",
  thigh_r: "thighR",
  calf_r: "shinR",
  foot_r: "footR",
} as const;
type BoneName = keyof typeof BONE_NAMES;

const POSE_ORDER: BoneName[] = [
  "pelvis",
  "spine",
  "chest",
  "neck",
  "head",
  "upperarm_l",
  "lowerarm_l",
  "upperarm_r",
  "lowerarm_r",
  "thigh_l",
  "calf_l",
  "foot_l",
  "thigh_r",
  "calf_r",
  "foot_r",
];

/** Dönemlere göre duruş: orta yaşta hafif, yaşlılıkta belirgin kamburluk (radyan, öne eğim). */
const STOOP: Record<LifeStage, number> = {
  childhood: 0,
  youth: 0,
  adulthood: 0,
  middleAge: 0.07,
  oldAge: 0.22,
};

/** Dönemlere göre baş büyütmesi (çocuklarda iri baş). */
const HEAD_SCALE: Record<LifeStage, number> = {
  childhood: 1.6,
  youth: 1.2,
  adulthood: 1,
  middleAge: 1,
  oldAge: 1,
};

const HAIR_COLOR: Record<LifeStage, string> = {
  childhood: "#4a3322",
  youth: "#3b2a20",
  adulthood: "#3b2a20",
  middleAge: "#6f655f",
  oldAge: "#d3d6db",
};

interface Anchors {
  head: Object3D;
  handL: Object3D;
  handR: Object3D;
  torso: Object3D;
  pelvis: Object3D;
  upperArmL: Object3D;
  upperArmR: Object3D;
  foreArmL: Object3D;
  foreArmR: Object3D;
  thighL: Object3D;
  thighR: Object3D;
  calfL: Object3D;
  calfR: Object3D;
  footL: Object3D;
  footR: Object3D;
}

interface Prepared {
  scene: Object3D;
  bones: Record<BoneName, Bone>;
  restLocal: Map<Bone, Quaternion>;
  restPelvisPos: Vector3;
  align: { upperarm_l: Quaternion; upperarm_r: Quaternion };
  sideSign: number;
  dims: BodyDimensions;
  rig: Rig;
  height: number;
  anchors: Anchors;
  legScale: number;
}

const REST_POSE: Pose = {
  bob: 0,
  lean: 0,
  headX: 0,
  headY: 0,
  headZ: 0,
  shL: { x: 0, z: 0.08 },
  shR: { x: 0, z: -0.08 },
  elL: -0.08,
  elR: -0.08,
  hipL: 0,
  hipR: 0,
  kneeL: 0,
  kneeR: 0,
  footL: 0,
  footR: 0,
  facing: 0,
};

const AXIS_X = new Vector3(1, 0, 0);
const AXIS_Y = new Vector3(0, 1, 0);
const AXIS_Z = new Vector3(0, 0, 1);

function euler(x: number, y: number, z: number): Quaternion {
  const qx = new Quaternion().setFromAxisAngle(AXIS_X, x);
  const qy = new Quaternion().setFromAxisAngle(AXIS_Y, y);
  const qz = new Quaternion().setFromAxisAngle(AXIS_Z, z);
  return qx.multiply(qy).multiply(qz);
}

function worldPos(object: Object3D): Vector3 {
  return object.getWorldPosition(new Vector3());
}

/** Her kemiğin çarpan dönüşü (model ekseninde): kalça/omuz sallanması, diz ve dirsek bükülmesi... */
function deltas(p: Pose, prepared: Prepared, stoop: number): Map<BoneName, Quaternion> {
  const s = prepared.sideSign;
  const k = prepared.legScale;
  const d = new Map<BoneName, Quaternion>();
  const half = (p.lean + stoop) / 2;
  d.set("spine", euler(half, 0, 0));
  d.set("chest", euler(half, 0, 0));
  d.set("neck", euler(p.headX * 0.4 - stoop * 0.3, p.headY * 0.4, p.headZ * 0.4));
  d.set("head", euler(p.headX * 0.6 - stoop * 0.3, p.headY * 0.6, p.headZ * 0.6));
  d.set("upperarm_l", euler(p.shL.x, 0, p.shL.z * s).multiply(prepared.align.upperarm_l));
  d.set("upperarm_r", euler(p.shR.x, 0, p.shR.z * s).multiply(prepared.align.upperarm_r));
  d.set("lowerarm_l", euler(p.elL, 0, 0));
  d.set("lowerarm_r", euler(p.elR, 0, 0));
  d.set("thigh_l", euler(p.hipL * k, 0, 0));
  d.set("thigh_r", euler(p.hipR * k, 0, 0));
  d.set("calf_l", euler(p.kneeL * k, 0, 0));
  d.set("calf_r", euler(p.kneeR * k, 0, 0));
  d.set("foot_l", euler(p.footL, 0, 0));
  d.set("foot_r", euler(p.footR, 0, 0));
  return d;
}

/** Pozu kemiklere uygular: yerel = P⁻¹ · Δ · P · dinlenme, P üst kemiğin güncel dünya dönüşü. */
function applyPose(prepared: Prepared, pose: Pose, stoop: number): void {
  const { bones, restLocal } = prepared;
  const d = deltas(pose, prepared, stoop);
  const parentQ = new Quaternion();
  const parentInv = new Quaternion();
  const frame = new Quaternion();
  const frameInv = new Quaternion();
  prepared.scene.updateWorldMatrix(true, false);
  prepared.scene.getWorldQuaternion(frame);
  frameInv.copy(frame).invert();
  bones.pelvis.parent?.updateWorldMatrix(true, false);
  bones.pelvis.parent?.getWorldQuaternion(parentQ);
  parentInv.copy(parentQ).invert();
  bones.pelvis.position
    .copy(prepared.restPelvisPos)
    .addScaledVector(
      new Vector3(0, 1, 0).applyQuaternion(parentInv),
      pose.bob * prepared.dims.legH,
    );
  for (const name of POSE_ORDER) {
    const bone = bones[name];
    const rest = restLocal.get(bone) as Quaternion;
    const delta = d.get(name);
    if (!delta) {
      bone.quaternion.copy(rest);
    } else {
      bone.parent?.updateWorldMatrix(true, false);
      bone.parent?.getWorldQuaternion(parentQ);
      parentInv.copy(parentQ).invert();
      bone.quaternion
        .copy(parentInv)
        .multiply(frame)
        .multiply(delta)
        .multiply(frameInv)
        .multiply(parentQ)
        .multiply(rest);
    }
    bone.updateMatrix();
    bone.updateWorldMatrix(false, true);
  }
}

/** Kemiğe bağlı çapa: dünya ekseniyle hizalı (dinlenme pozunda); `towards` verilirse aşağı eksen uzva döner. */
function makeAnchor(bone: Bone, target: Vector3, towards?: Vector3): Object3D {
  const inv = bone.getWorldQuaternion(new Quaternion()).invert();
  const frame = new Quaternion();
  if (towards) {
    const dir = towards.clone().sub(worldPos(bone)).normalize();
    frame.setFromUnitVectors(new Vector3(0, -1, 0), dir);
  }
  const holder = new Object3D();
  holder.name = `anchor_${bone.name}`;
  holder.quaternion.copy(inv).multiply(frame);
  holder.position.copy(target.clone().sub(worldPos(bone)).applyQuaternion(inv));
  bone.add(holder);
  return holder;
}

function prepare(source: Object3D, skin: string, stage: LifeStage, targetHeight: number): Prepared {
  const scene = cloneSkinned(source);
  const byName = new Map<string, Bone>();
  scene.traverse((o) => {
    if ((o as Bone).isBone) byName.set(o.name.replace(/[.\s]/g, ""), o as Bone);
    const mesh = o as SkinnedMesh;
    if (mesh.isSkinnedMesh) {
      mesh.frustumCulled = false;
      const material = (mesh.material as Material).clone() as MeshStandardMaterial;
      material.color = new Color(skin);
      material.roughness = 0.7;
      mesh.material = material;
    }
  });
  const bones = {} as Record<BoneName, Bone>;
  for (const key of Object.keys(BONE_NAMES) as BoneName[]) {
    const found = byName.get(BONE_NAMES[key].replace(/[.\s]/g, ""));
    if (!found) throw new Error(`Kemik bulunamadı: ${BONE_NAMES[key]}`);
    bones[key] = found;
  }
  scene.updateMatrixWorld(true);

  const restLocal = new Map<Bone, Quaternion>();
  for (const name of POSE_ORDER) restLocal.set(bones[name], bones[name].quaternion.clone());
  const restPelvisPos = bones.pelvis.position.clone();

  // Kollar dinlenme pozunda aşağı sarkar hâle hizalanır.
  const down = new Vector3(0, -1, 0);
  const armDir = (u: Bone, l: Bone) => worldPos(l).sub(worldPos(u)).normalize();
  const align = {
    upperarm_l: new Quaternion().setFromUnitVectors(
      armDir(bones.upperarm_l, bones.lowerarm_l),
      down,
    ),
    upperarm_r: new Quaternion().setFromUnitVectors(
      armDir(bones.upperarm_r, bones.lowerarm_r),
      down,
    ),
  };
  const sideSign = Math.sign(worldPos(bones.upperarm_l).x) || 1;

  const prepared = {
    scene,
    bones,
    restLocal,
    restPelvisPos,
    align,
    sideSign,
    legScale: 1,
  } as Prepared;
  prepared.dims = { legH: 0 } as BodyDimensions;
  applyPose(prepared, REST_POSE, 0);
  scene.updateMatrixWorld(true);

  const P = (n: BoneName) => worldPos(bones[n]);
  const box = new Box3().setFromObject(scene);
  const height = box.max.y - box.min.y;
  const pelvis = P("pelvis");
  const headJoint = P("head");
  const headH = Math.max(box.max.y - headJoint.y, 0.1);
  const shoulderX = Math.abs(P("upperarm_l").x);
  const legGap = Math.abs(P("thigh_l").x);
  const torsoW = shoulderX * 1.2;
  const upperArm = P("upperarm_l").distanceTo(P("lowerarm_l"));
  const foreArm = P("lowerarm_l").distanceTo(P("hand_l"));
  const footH = P("foot_l").y - box.min.y;
  prepared.dims = {
    kind: "adult",
    headR: headH * 0.46,
    legH: pelvis.y - box.min.y,
    legR: legGap * 0.62,
    torsoH: P("neck").y - pelvis.y,
    torsoW,
    torsoD: torsoW * 0.78,
    armH: upperArm + foreArm,
    armR: height * 0.026,
    hipW: legGap * 1.6,
    height,
  };
  prepared.rig = {
    legGap,
    footH,
    thigh: P("thigh_l").distanceTo(P("calf_l")),
    shin: P("calf_l").distanceTo(P("foot_l")),
    shoulderX,
    shoulderY: P("upperarm_l").y - pelvis.y,
    upperArm,
    foreArm,
    headY: headJoint.y - pelvis.y,
    neckH: Math.max(headJoint.y - P("neck").y, 0.05),
  };
  prepared.height = height;

  // Baş modelde derin (burun öne uzar): merkez kemiğin biraz önündedir.
  const headCenter = new Vector3(headJoint.x, headJoint.y + headH * 0.5, headJoint.z + 0.05);
  // Gövde merkezi z=0'dadır; kemikler ise gövdenin biraz gerisinden geçer.
  const bodyCenter = new Vector3(0, 0, 0);
  prepared.anchors = {
    head: makeAnchor(bones.head, headCenter),
    handL: makeAnchor(bones.hand_l, P("hand_l")),
    handR: makeAnchor(bones.hand_r, P("hand_r")),
    torso: makeAnchor(bones.spine, pelvis.clone().setZ(bodyCenter.z)),
    pelvis: makeAnchor(bones.pelvis, pelvis.clone().setZ(bodyCenter.z)),
    upperArmL: makeAnchor(bones.upperarm_l, P("upperarm_l"), P("lowerarm_l")),
    upperArmR: makeAnchor(bones.upperarm_r, P("upperarm_r"), P("lowerarm_r")),
    foreArmL: makeAnchor(bones.lowerarm_l, P("lowerarm_l"), P("hand_l")),
    foreArmR: makeAnchor(bones.lowerarm_r, P("lowerarm_r"), P("hand_r")),
    thighL: makeAnchor(bones.thigh_l, P("thigh_l"), P("calf_l")),
    thighR: makeAnchor(bones.thigh_r, P("thigh_r"), P("calf_r")),
    calfL: makeAnchor(bones.calf_l, P("calf_l"), P("foot_l")),
    calfR: makeAnchor(bones.calf_r, P("calf_r"), P("foot_r")),
    footL: makeAnchor(bones.foot_l, P("foot_l")),
    footR: makeAnchor(bones.foot_r, P("foot_r")),
  };

  bones.head.scale.setScalar(HEAD_SCALE[stage]);
  scene.scale.setScalar(targetHeight / height);
  return prepared;
}

/** Kıyafet ölçüleri bol tutulur: gövdeden hiçbir yerde taşma olmasın. */
function looser(dims: BodyDimensions): BodyDimensions {
  return {
    ...dims,
    legR: dims.legR * 1.2,
    armR: dims.armR * 1.35,
    torsoW: dims.torsoW * 1.18,
    torsoD: dims.torsoD * 1.3,
    hipW: dims.hipW * 1.15,
  };
}

/**
 * Kıyafetsiz gövdenin yüzü: iki nokta göz, gülümseme ve döneme göre saç (kafa merkezi orijin,
 * yüz +z'ye bakar). Gövde modelinde yüz olmadığı için kodla çizilir.
 */
function Face({ r, female, stage }: { r: number; female: boolean; stage: LifeStage }) {
  const ink = "#1c1a1f";
  const hair = HAIR_COLOR[stage];
  const hairMat = <meshStandardMaterial color={hair} roughness={0.9} />;
  const inkMat = <meshStandardMaterial color={ink} />;
  const old = stage === "oldAge";
  return (
    <group>
      {[-1, 1].map((s) => (
        <mesh key={`eye${s}`} position={[s * r * 0.34, r * 0.1, r * 1.04]}>
          <sphereGeometry args={[r * 0.1, 10, 8]} />
          {inkMat}
        </mesh>
      ))}
      <mesh position={[0, -r * 0.28, r * 1.03]} rotation={[0, 0, Math.PI * 1.1]}>
        <torusGeometry args={[r * 0.26, r * 0.035, 8, 20, Math.PI * 0.8]} />
        {inkMat}
      </mesh>
      {/* Saç kabuğu */}
      <mesh position={[0, r * 0.04, -r * 0.08]} rotation={[-0.45, 0, 0]} scale={[0.98, 1.05, 1.02]}>
        <sphereGeometry args={[r * 1.07, 28, 18, 0, Math.PI * 2, 0, Math.PI * (old ? 0.5 : 0.6)]} />
        {hairMat}
      </mesh>
      {female && stage !== "childhood" && stage !== "oldAge" ? (
        <mesh position={[0, -r * 0.95, -r * 0.65]} scale={[1.1, 1, 0.7]}>
          <capsuleGeometry args={[r * 0.62, r * (stage === "middleAge" ? 0.8 : 1.6), 8, 16]} />
          {hairMat}
        </mesh>
      ) : null}
      {female && stage === "oldAge" ? (
        <mesh position={[0, r * 0.9, -r * 0.55]}>
          <sphereGeometry args={[r * 0.34, 14, 12]} />
          {hairMat}
        </mesh>
      ) : null}
      {female && stage === "childhood"
        ? [-1, 1].map((s) => (
            <mesh key={`bun${s}`} position={[s * r * 0.82, r * 0.78, -r * 0.05]}>
              <sphereGeometry args={[r * 0.24, 12, 10]} />
              {hairMat}
            </mesh>
          ))
        : null}
      {!female && (stage === "middleAge" || old) ? (
        <mesh position={[0, -r * 0.14, r * 0.9]} scale={[1.7, 0.45, 0.6]}>
          <sphereGeometry args={[r * 0.12, 10, 8]} />
          {hairMat}
        </mesh>
      ) : null}
      {!female && old ? (
        <mesh position={[0, -r * 0.6, r * 0.64]} scale={[1.1, 1.2, 0.7]}>
          <sphereGeometry args={[r * 0.28, 12, 10]} />
          {hairMat}
        </mesh>
      ) : null}
    </group>
  );
}

/**
 * OpenGameArt gövdesiyle karakter. Model `targetHeight` boyuna ölçeklenir (kamera ve sahne objeleri
 * diğer karakterle aynı kalır).
 */
export function BasemeshAvatar({
  gender,
  skin,
  stage,
  wear,
  getPose,
  heldRight,
  targetHeight,
}: {
  gender: Gender;
  skin: string;
  stage: LifeStage;
  wear: WearSet;
  getPose(): Pose;
  heldRight?: ReactNode;
  targetHeight: number;
}) {
  const gltf = useLoader(GLTFLoader, Asset.fromModule(MODELS[gender]).uri) as unknown as GLTF;
  const prepared = useMemo(
    () => prepare(gltf.scene, skin, stage, targetHeight),
    [gltf, skin, stage, targetHeight],
  );
  const stoop = STOOP[stage];
  useFrame(() => {
    applyPose(prepared, getPose(), stoop);
  });

  const { dims, rig, anchors } = prepared;
  const cd = useMemo(() => looser(dims), [dims]);
  return (
    <group>
      <primitive object={prepared.scene} />
      {createPortal(
        <>
          <group scale={[1, 1, 1.4]}>
            <Face r={dims.headR} female={gender === "female"} stage={stage} />
          </group>
          <HatWear def={wear.hat} dims={dims} />
          <EarringWear def={wear.earring} dims={dims} />
        </>,
        anchors.head,
      )}
      {createPortal(
        <TopTorso def={wear.top} dims={cd} female={gender === "female"} />,
        anchors.torso,
      )}
      {createPortal(
        <BottomPelvis def={wear.bottom} dims={cd} female={gender === "female"} />,
        anchors.pelvis,
      )}
      {createPortal(<TopUpperArm def={wear.top} dims={cd} rig={rig} />, anchors.upperArmL)}
      {createPortal(<TopUpperArm def={wear.top} dims={cd} rig={rig} />, anchors.upperArmR)}
      {createPortal(<TopForearm def={wear.top} dims={cd} rig={rig} />, anchors.foreArmL)}
      {createPortal(<TopForearm def={wear.top} dims={cd} rig={rig} />, anchors.foreArmR)}
      {createPortal(
        <NecklaceWear def={wear.ring} dims={cd} y={-rig.foreArm * 0.78} />,
        anchors.foreArmL,
      )}
      {heldRight ? createPortal(<group>{heldRight}</group>, anchors.handR) : null}
      {createPortal(<BottomThigh def={wear.bottom} dims={cd} rig={rig} />, anchors.thighL)}
      {createPortal(<BottomThigh def={wear.bottom} dims={cd} rig={rig} />, anchors.thighR)}
      {createPortal(<BottomShin def={wear.bottom} dims={cd} rig={rig} />, anchors.calfL)}
      {createPortal(<BottomShin def={wear.bottom} dims={cd} rig={rig} />, anchors.calfR)}
      {createPortal(<ShoeWear def={wear.shoes} dims={cd} rig={rig} />, anchors.footL)}
      {createPortal(<ShoeWear def={wear.shoes} dims={cd} rig={rig} />, anchors.footR)}
    </group>
  );
}
