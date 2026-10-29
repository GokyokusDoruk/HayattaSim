/* eslint-disable @typescript-eslint/no-require-imports -- Metro 3B modelleri yalnız require ile bağlar */
import type { Gender, LifeStage } from "@hayattasim/shared";
import { createPortal, useFrame, useLoader } from "@react-three/fiber";
import { Asset } from "expo-asset";
import { type ReactNode, useEffect, useMemo } from "react";
import {
  Box3,
  type Bone,
  Color,
  type Material,
  type Mesh,
  type MeshStandardMaterial,
  Object3D,
  Quaternion,
  Skeleton,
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
  RingWear,
  ShoeWear,
  TopForearm,
  TopTorso,
  TopUpperArm,
  type WearSet,
} from "./accessory-3d";
import { type BodyDimensions, hairColorOf, type Rig } from "./body-model";
import type { Pose } from "./pose";

/**
 * Gerçek 3D insan modeli: Quaternius "Universal Base Characters" (CC0, kamu malı). Model kemikli
 * (65 kemik) ve saçlı/yüzlü gelir; ten rengi çalışma anında boyanır, poz kemiklere uygulanır ve
 * aksesuarlar kemiklere bağlı çapalara çizilir (hareketle birlikte oynar).
 */
const MODELS = {
  male: require("../../assets/models/male.glb") as number,
  female: require("../../assets/models/female.glb") as number,
};

/** Saç stilleri (aynı iskelete bağlı hazır saç modelleri): erkek kısa, kadın uzun, kız çocuk topuz. */
const HAIR = {
  short: require("../../assets/models/hair-short.glb") as number,
  long: require("../../assets/models/hair-long.glb") as number,
  buns: require("../../assets/models/hair-buns.glb") as number,
};
type HairStyle = keyof typeof HAIR;

export function hairStyleFor(gender: Gender, stage: LifeStage): HairStyle {
  if (gender === "male") return "short";
  return stage === "childhood" || stage === "youth" ? "buns" : "long";
}

/** Açık ten dokusunun yaklaşık ortalama rengi; ten rengi bu dokuya çarpan olarak uygulanır. */
const TEXTURE_REFERENCE = "#e9c3a2";

type BoneName =
  | "pelvis"
  | "spine_01"
  | "spine_02"
  | "spine_03"
  | "neck_01"
  | "Head"
  | "upperarm_l"
  | "lowerarm_l"
  | "hand_l"
  | "upperarm_r"
  | "lowerarm_r"
  | "hand_r"
  | "thigh_l"
  | "calf_l"
  | "foot_l"
  | "thigh_r"
  | "calf_r"
  | "foot_r";

const POSE_ORDER: BoneName[] = [
  "pelvis",
  "spine_01",
  "spine_02",
  "spine_03",
  "neck_01",
  "Head",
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

interface Prepared {
  scene: Object3D;
  bones: Record<BoneName, Bone>;
  restLocal: Map<Bone, Quaternion>;
  restPelvisPos: Vector3;
  align: { upperarm_l: Quaternion; upperarm_r: Quaternion };
  /** Sol kemiğin +x tarafında olup olmadığı (+1) ya da -x (-1). */
  sideSign: number;
  dims: BodyDimensions;
  rig: Rig;
  height: number;
  anchors: Anchors;
}

interface Anchors {
  head: Object3D;
  torso: Object3D;
  pelvis: Object3D;
  upperArmL: Object3D;
  upperArmR: Object3D;
  foreArmL: Object3D;
  foreArmR: Object3D;
  handL: Object3D;
  handR: Object3D;
  thighL: Object3D;
  thighR: Object3D;
  calfL: Object3D;
  calfR: Object3D;
  footL: Object3D;
  footR: Object3D;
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

function worldPos(bone: Object3D): Vector3 {
  return bone.getWorldPosition(new Vector3());
}

/** Her kemiğin çarpan dönüşü (model ekseninde): kalça/omuz sallanması, diz ve dirsek bükülmesi... */
function deltas(p: Pose, prepared: Prepared): Map<BoneName, Quaternion> {
  const s = prepared.sideSign;
  const d = new Map<BoneName, Quaternion>();
  const third = p.lean / 3;
  d.set("spine_01", euler(third, 0, 0));
  d.set("spine_02", euler(third, 0, 0));
  d.set("spine_03", euler(third, 0, 0));
  d.set("neck_01", euler(p.headX * 0.4, p.headY * 0.4, p.headZ * 0.4));
  d.set("Head", euler(p.headX * 0.6, p.headY * 0.6, p.headZ * 0.6));
  d.set("upperarm_l", euler(p.shL.x, 0, p.shL.z * s).multiply(prepared.align.upperarm_l));
  d.set("upperarm_r", euler(p.shR.x, 0, p.shR.z * s).multiply(prepared.align.upperarm_r));
  d.set("lowerarm_l", euler(p.elL, 0, 0));
  d.set("lowerarm_r", euler(p.elR, 0, 0));
  d.set("thigh_l", euler(p.hipL, 0, 0));
  d.set("thigh_r", euler(p.hipR, 0, 0));
  d.set("calf_l", euler(p.kneeL, 0, 0));
  d.set("calf_r", euler(p.kneeR, 0, 0));
  d.set("foot_l", euler(p.footL, 0, 0));
  d.set("foot_r", euler(p.footR, 0, 0));
  return d;
}

/** Pozu kemiklere uygular: yerel = P⁻¹ · Δ · P · dinlenme, P üst kemiğin güncel dünya dönüşü. */
function applyPose(prepared: Prepared, pose: Pose): void {
  const { bones, restLocal } = prepared;
  const d = deltas(pose, prepared);
  const parentQ = new Quaternion();
  const parentInv = new Quaternion();
  // Pozlar modelin kendi ekseninde tanımlı; karakter dönse de (profil) doğru uygulansın diye
  // dönüşler modelin dünya yönelimine (Q0) göre çevrilir.
  const frame = new Quaternion();
  const frameInv = new Quaternion();
  prepared.scene.updateWorldMatrix(true, false);
  prepared.scene.getWorldQuaternion(frame);
  frameInv.copy(frame).invert();
  // Pelvis kemiğinin yerel eksenleri Z-yukarı olabilir: dünya yukarısını yerel eksene çevirip kaydırır.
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
      // Δ model ekseninde: dünya karşılığı Q0·Δ·Q0⁻¹.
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

/** Kemiğe bağlı çapa: dünya ekseniyle hizalı (dinlenme pozunda), verilen noktada. */
function makeAnchor(bone: Bone, target: Vector3, towards?: Vector3): Object3D {
  const boneQ = bone.getWorldQuaternion(new Quaternion());
  const inv = boneQ.clone().invert();
  // Uzuv çapaları aşağı sarkan eksenini (-y) uzvun yönüne çevirir: bacak/kol hafif eğikse de oturur.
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

/** Saç modelinin kaslı mesh'lerini karakterin iskeletine isimle bağlar. */
function attachHair(scene: Object3D, hairSource: Object3D, hairColor: string): void {
  const byName = new Map<string, Bone>();
  scene.traverse((o) => {
    if ((o as Bone).isBone) byName.set(o.name, o as Bone);
  });
  const hairMeshes: SkinnedMesh[] = [];
  hairSource.traverse((o) => {
    if ((o as SkinnedMesh).isSkinnedMesh) hairMeshes.push(o as SkinnedMesh);
  });
  for (const source of hairMeshes) {
    const mesh = source.clone();
    const bones = source.skeleton.bones.map((b) => byName.get(b.name) as Bone);
    mesh.bind(
      new Skeleton(
        bones,
        source.skeleton.boneInverses.map((x) => x.clone()),
      ),
      source.bindMatrix.clone(),
    );
    const material = (source.material as Material).clone() as MeshStandardMaterial;
    material.color.set(hairColor);
    mesh.material = material;
    mesh.frustumCulled = false;
    scene.add(mesh);
  }
}

function prepare(
  source: Object3D,
  hairSource: Object3D,
  skin: string,
  hairColor: string,
  stageScale: number,
  headScale: number,
): Prepared {
  const scene = cloneSkinned(source);
  const found: Partial<Record<BoneName, Bone>> = {};
  scene.traverse((o) => {
    if ((o as Bone).isBone) found[o.name as BoneName] = o as Bone;
    const mesh = o as SkinnedMesh;
    if (mesh.isSkinnedMesh) {
      mesh.frustumCulled = false;
      const own = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      mesh.material = Array.isArray(mesh.material)
        ? (own.map((m) => m.clone()) as Material[])
        : (own[0] as Material).clone();
      for (const m of own) m.dispose?.();
    }
  });
  const bones = found as Record<BoneName, Bone>;
  attachHair(scene, hairSource, hairColor);
  scene.updateMatrixWorld(true);

  // Ten rengi: açık ten dokusuna çarpan (iç çamaşırı siyah kalır).
  const target = new Color(skin);
  const ref = new Color(TEXTURE_REFERENCE);
  scene.traverse((o) => {
    const mesh = o as Mesh;
    if (!mesh.isMesh) return;
    const mat = mesh.material as MeshStandardMaterial;
    if (mat?.name?.startsWith("MI_Superhero")) {
      mat.color.setRGB(
        Math.min(1, target.r / ref.r),
        Math.min(1, target.g / ref.g),
        Math.min(1, target.b / ref.b),
      );
    }
  });

  const restLocal = new Map<Bone, Quaternion>();
  for (const name of POSE_ORDER) restLocal.set(bones[name], bones[name].quaternion.clone());
  const restPelvisPos = bones.pelvis.position.clone();

  // Kollar dinlenme pozunda (T/A duruşu) aşağı sarkar hâle hizalanır.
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

  const prepared = { scene, bones, restLocal, restPelvisPos, align, sideSign } as Prepared;
  // Ölçüler dinlenme (hizalanmış) pozda alınır; çapalar da bu pozda dünya eksenine hizalanır.
  prepared.dims = { legH: 0 } as BodyDimensions;
  applyPose(prepared, REST_POSE);
  scene.updateMatrixWorld(true);

  const P = (n: BoneName) => worldPos(bones[n]);
  const box = new Box3().setFromObject(scene);
  const height = box.max.y - box.min.y;
  const pelvis = P("pelvis");
  const headJoint = P("Head");
  const shoulderX = Math.abs(P("upperarm_l").x);
  const legGap = Math.abs(P("thigh_l").x);
  const armR = 0.05;
  const torsoW = shoulderX * 1.05;
  const dims: BodyDimensions = {
    kind: "adult",
    headR: 0.1,
    legH: pelvis.y - box.min.y,
    legR: 0.075,
    torsoH: P("neck_01").y - pelvis.y,
    torsoW,
    torsoD: torsoW * 0.62,
    armH: P("upperarm_l").distanceTo(P("lowerarm_l")) + P("lowerarm_l").distanceTo(P("hand_l")),
    armR,
    hipW: legGap * 1.65,
    height,
  };
  const rig: Rig = {
    legGap,
    footH: P("foot_l").y - box.min.y,
    thigh: P("thigh_l").distanceTo(P("calf_l")),
    shin: P("calf_l").distanceTo(P("foot_l")),
    shoulderX,
    shoulderY: P("upperarm_l").y - pelvis.y,
    upperArm: P("upperarm_l").distanceTo(P("lowerarm_l")),
    foreArm: P("lowerarm_l").distanceTo(P("hand_l")),
    headY: headJoint.y + 0.085 - pelvis.y,
    neckH: Math.max(headJoint.y - P("neck_01").y, 0.05),
  };
  prepared.dims = dims;
  prepared.rig = rig;
  prepared.height = height;
  if (typeof window !== "undefined")
    console.log("[avatar]", JSON.stringify({ dims, rig, height, sideSign }));

  const headCenter = new Vector3(headJoint.x, headJoint.y + 0.085, headJoint.z + 0.01);
  prepared.anchors = {
    head: makeAnchor(bones.Head, headCenter),
    torso: makeAnchor(bones.spine_01, pelvis),
    pelvis: makeAnchor(bones.pelvis, pelvis),
    upperArmL: makeAnchor(bones.upperarm_l, P("upperarm_l"), P("lowerarm_l")),
    upperArmR: makeAnchor(bones.upperarm_r, P("upperarm_r"), P("lowerarm_r")),
    foreArmL: makeAnchor(bones.lowerarm_l, P("lowerarm_l"), P("hand_l")),
    foreArmR: makeAnchor(bones.lowerarm_r, P("lowerarm_r"), P("hand_r")),
    handL: makeAnchor(bones.hand_l, P("hand_l")),
    handR: makeAnchor(bones.hand_r, P("hand_r")),
    thighL: makeAnchor(bones.thigh_l, P("thigh_l"), P("calf_l")),
    thighR: makeAnchor(bones.thigh_r, P("thigh_r"), P("calf_r")),
    calfL: makeAnchor(bones.calf_l, P("calf_l"), P("foot_l")),
    calfR: makeAnchor(bones.calf_r, P("calf_r"), P("foot_r")),
    footL: makeAnchor(bones.foot_l, P("foot_l")),
    footR: makeAnchor(bones.foot_r, P("foot_r")),
  };

  // Boyut: çocuk/bebek küçültülür, başı büyütülür (sevimli oranlar).
  scene.scale.setScalar(stageScale);
  bones.Head.scale.setScalar(headScale);
  return prepared;
}

/** Yaş dönemine göre model ölçeği (boy oranı) ve baş büyütmesi. */
export function stageProportions(stage: LifeStage): { height: number; head: number } {
  if (stage === "childhood") return { height: 0.45, head: 1.7 };
  if (stage === "youth") return { height: 0.72, head: 1.22 };
  return { height: 1, head: 1 };
}

/**
 * Gerçek model avatar. `targetHeight` (metre) verilirse model o boya ölçeklenir: kamera ve sahne
 * objeleri eski ölçülerle aynı kalır.
 */
export function ModelAvatar({
  gender,
  skin,
  stage,
  wear,
  getPose,
  heldRight,
  onMeasured,
}: {
  gender: Gender;
  skin: string;
  stage: LifeStage;
  wear: WearSet;
  getPose(): Pose;
  heldRight?: ReactNode;
  /** Model hazır olunca ölçeklenmiş boyu bildirir (kamera ve sahne objeleri için). */
  onMeasured?(height: number): void;
}) {
  const [gltf, hairGltf] = useLoader(GLTFLoader, [
    Asset.fromModule(MODELS[gender]).uri,
    Asset.fromModule(HAIR[hairStyleFor(gender, stage)]).uri,
  ]) as unknown as [GLTF, GLTF];
  const { height: heightFactor, head } = stageProportions(stage);
  const prepared = useMemo(
    () => prepare(gltf.scene, hairGltf.scene, skin, hairColorOf(stage), heightFactor, head),
    [gltf, hairGltf, skin, stage, heightFactor, head],
  );
  useEffect(() => {
    onMeasured?.(prepared.height * heightFactor);
  }, [prepared, heightFactor, onMeasured]);

  useFrame(() => {
    applyPose(prepared, getPose());
  });

  const { dims, rig, anchors } = prepared;
  const bigger = { ...dims, torsoW: dims.torsoW * 1.12, torsoD: dims.torsoD * 1.12 };
  const shoeDims = { ...dims, legR: dims.legR * 0.62 };
  return (
    <group>
      <primitive object={prepared.scene} />
      {createPortal(
        <>
          {gender === "female" && stage !== "childhood" && stage !== "youth" ? (
            <mesh position={[0, -0.2, -0.085]} scale={[1, 1, 0.5]}>
              <capsuleGeometry args={[0.085, 0.3, 8, 16]} />
              <meshStandardMaterial color={hairColorOf(stage)} roughness={0.9} />
            </mesh>
          ) : null}
          <HatWear def={wear.hat} dims={dims} />
          <EarringWear def={wear.earring} dims={dims} />
        </>,
        anchors.head,
      )}
      {createPortal(<TopTorso def={wear.top} dims={bigger} female={false} />, anchors.torso)}
      {createPortal(
        <BottomPelvis def={wear.bottom} dims={bigger} female={false} />,
        anchors.pelvis,
      )}
      {createPortal(<TopUpperArm def={wear.top} dims={dims} rig={rig} />, anchors.upperArmL)}
      {createPortal(<TopUpperArm def={wear.top} dims={dims} rig={rig} />, anchors.upperArmR)}
      {createPortal(<TopForearm def={wear.top} dims={dims} rig={rig} />, anchors.foreArmL)}
      {createPortal(<TopForearm def={wear.top} dims={dims} rig={rig} />, anchors.foreArmR)}
      {createPortal(<RingWear def={wear.ring} dims={dims} />, anchors.handL)}
      {heldRight ? createPortal(<group>{heldRight}</group>, anchors.handR) : null}
      {createPortal(<BottomThigh def={wear.bottom} dims={dims} rig={rig} />, anchors.thighL)}
      {createPortal(<BottomThigh def={wear.bottom} dims={dims} rig={rig} />, anchors.thighR)}
      {createPortal(<BottomShin def={wear.bottom} dims={dims} rig={rig} />, anchors.calfL)}
      {createPortal(<BottomShin def={wear.bottom} dims={dims} rig={rig} />, anchors.calfR)}
      {createPortal(<ShoeWear def={wear.shoes} dims={shoeDims} rig={rig} />, anchors.footL)}
      {createPortal(<ShoeWear def={wear.shoes} dims={shoeDims} rig={rig} />, anchors.footR)}
    </group>
  );
}
