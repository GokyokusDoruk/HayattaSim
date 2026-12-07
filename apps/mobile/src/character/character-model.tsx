import { ACCESSORIES, type AccessoryDef, type Gender, type LifeStage } from "@hayattasim/shared";
import { createPortal, useFrame, useLoader } from "@react-three/fiber";
import { Asset } from "expo-asset";
import { type ReactNode, Suspense, useEffect, useMemo } from "react";
import {
  type AnimationAction,
  type AnimationClip,
  AnimationMixer,
  Box3,
  type Bone,
  Color,
  DoubleSide,
  LoopRepeat,
  type Material,
  type Mesh,
  MeshStandardMaterial,
  Object3D,
  Quaternion,
  type SkinnedMesh,
  Vector3,
} from "three";
import { type GLTF, GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { clone as cloneSkinned } from "three/examples/jsm/utils/SkeletonUtils.js";

import {
  BeltWear,
  EarringWear,
  GlassesWear,
  HatWear,
  ScarfWear,
  type WearSet,
} from "./accessory-3d";
import { AccessoryModel } from "./accessory-model";
import { modelFitFor } from "./accessory-model-fit";
import {
  addBrows,
  addLids,
  addMouth,
  EXPRESSION_FACE,
  type Expression,
  type FaceState,
  type FaceUniforms,
  faceLandmarks,
  faceUniforms,
  stepFace,
} from "./face";
import { Ground, topRarity } from "./ground";
import { Necklace, necklacePath } from "./necklace";
import { Sparkles } from "./sparkles";
import { applyGlow, Glow, RARITY_GLOW } from "./rarity-glow";
import { ACTION_CLIPS, type LimbGroup } from "./avatar-actions";
import { animationsAsset, avatarAsset, hairFor, shortHairFor, STAGE_SHAPE } from "./avatar-assets";
import {
  type GarmentPlan,
  garmentFor,
  layerOf,
  LONG_GARMENTS,
  LONG_LEG_SCALE,
} from "./avatar-garments";
import { type BodyDimensions, hairColorOf } from "./body-model";
import type { Action, Pose } from "./pose";

/**
 * Gerçek 3D insan modeli: Quaternius Universal Base Characters (CC0) gövdesi, saçları ve o gövdeye
 * oturtulmuş kıyafetler (tools/avatar/quaternius). Hepsi tek iskelete bağlı; animasyonlar
 * Universal Animation Library (CC0) kliplerinden oynar, kıyafetler deriyle aynı ağırlıklarla
 * hareket ettiği için kaymaz. Kütüphanede karşılığı olmayan iş hareketlerinde ilgili uzuvlar
 * prosedürel pozdan gelir (`avatar-actions.ts`).
 */

/** Bel kesimi yok: pantolonun tamamı çizilir. */
const NO_HEM = 1e9;

/** Gövde dokusundaki tenin ortanca rengi; ten rengi bu renge oranla boyanır. */
const TEXTURE_REFERENCE = { male: "#aa7451", female: "#ab7752" } as const;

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

const GROUP_BONES: Record<LimbGroup, BoneName[]> = {
  armL: ["upperarm_l", "lowerarm_l"],
  armR: ["upperarm_r", "lowerarm_r"],
  legs: ["thigh_l", "calf_l", "foot_l", "thigh_r", "calf_r", "foot_r"],
  head: ["neck_01", "Head"],
};

const LEG_BONES: BoneName[] = ["thigh_l", "calf_l", "thigh_r", "calf_r"];

interface Prepared {
  scene: Object3D;
  /** Gözlük, kemer ve atkının bu gövdeye göre ölçüleri (çöp adam ölçüsü yerine). */
  propDims: { glasses: BodyDimensions; belt: BodyDimensions; scarf: BodyDimensions };
  /** Sağ kulak memesi, baş çapasına göre (sol kulak x'in aynası). */
  earLobe: Vector3;
  /** Kolye yolu: üst giysi yokken "" anahtarı, giyiliyken üst giysi parçasının anahtarı. */
  necklacePaths: Map<string, Vector3[]>;
  /** Gövdede gizlenecek örtü bitleri (giyilen kıyafetlerin `coverBit` değerleri). */
  coverMask: { value: number };
  /** Pantolonun kesileceği yükseklik (üst giysinin etek ucu); üst giysi yoksa sonsuz. */
  hem: { value: number };
  bones: Record<BoneName, Bone>;
  restLocal: Map<Bone, Quaternion>;
  restPelvisPos: Vector3;
  align: { upperarm_l: Quaternion; upperarm_r: Quaternion };
  sideSign: number;
  dims: BodyDimensions;
  rig: { foreArm: number };
  height: number;
  anchors: Anchors;
  /** Kıyafet parçaları (`cloth_<anahtar>`), başta gizli. */
  garments: Map<string, SkinnedMesh>;
  /** Saç ve sakal parçaları (`hair_<ad>`). */
  hairs: Map<string, SkinnedMesh>;
  /** Cüppe gibi uzun parçalar giyiliyken bacak hareketi bu oranla kısılır. */
  legScale: number;
  mixer: AnimationMixer;
  clips: Map<string, AnimationClip>;
  current?: { name: string; action: AnimationAction };
  /** Animasyon dosyasındaki (manken) kalçanın dinlenme konumu: klip konumu buna göre farka çevrilir. */
  clipPelvisRest: Vector3;
  stoop: number;
  /** Yüz ifadesi değerleri (gölgelendiricilerle paylaşılır); yüz ölçülemezse null. */
  face: FaceUniforms | null;
  faceState: FaceState;
  /** Klip döngüsü için geçen süre (sn). */
  elapsed: number;
}

interface Anchors {
  head: Object3D;
  /** Gözlük: orijin, gözlüğün camları gözlerin önüne gelecek yerde (bkz. GlassesWear). */
  glasses: Object3D;
  /** Kemer ve atkı: orijin kalça hizasında gövde ekseni (çöp adamdaki gibi). */
  belt: Object3D;
  scarf: Object3D;
  /** Kolye: orijin boyun dibinde, boyun ekseninde. */
  necklace: Object3D;
  handL: Object3D;
  handR: Object3D;
  foreArmL: Object3D;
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
  const k = prepared.legScale;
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
  d.set("thigh_l", euler(p.hipL * k, 0, 0));
  d.set("thigh_r", euler(p.hipR * k, 0, 0));
  d.set("calf_l", euler(p.kneeL * k, 0, 0));
  d.set("calf_r", euler(p.kneeR * k, 0, 0));
  d.set("foot_l", euler(p.footL, 0, 0));
  d.set("foot_r", euler(p.footR, 0, 0));
  return d;
}

/**
 * Pozu kemiklere uygular: yerel = P⁻¹ · Δ · P · dinlenme, P üst kemiğin güncel dünya dönüşü.
 * `only` verilirse yalnız o kemiklere (klip üstüne prosedürel uzuv), yoksa tüm gövdeye uygulanır.
 */
function applyPose(prepared: Prepared, pose: Pose, only?: ReadonlySet<BoneName>): void {
  const { bones, restLocal } = prepared;
  const d = deltas(pose, prepared);
  const parentQ = new Quaternion();
  const parentInv = new Quaternion();
  // Pozlar modelin kendi ekseninde tanımlı; karakter dönse de doğru uygulansın diye dönüşler
  // modelin dünya yönelimine (Q0) göre çevrilir.
  const frame = new Quaternion();
  const frameInv = new Quaternion();
  prepared.scene.updateWorldMatrix(true, false);
  prepared.scene.getWorldQuaternion(frame);
  frameInv.copy(frame).invert();
  if (!only) {
    bones.pelvis.parent?.updateWorldMatrix(true, false);
    bones.pelvis.parent?.getWorldQuaternion(parentQ);
    parentInv.copy(parentQ).invert();
    bones.pelvis.position
      .copy(prepared.restPelvisPos)
      .addScaledVector(
        new Vector3(0, 1, 0).applyQuaternion(parentInv),
        pose.bob * prepared.dims.legH,
      );
  }
  for (const name of POSE_ORDER) {
    if (only && !only.has(name)) continue;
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

/** Kemiğe bağlı çapa: dünya ekseniyle hizalı (dinlenme pozunda), verilen noktada. */
function makeAnchor(bone: Bone, target: Vector3, towards?: Vector3): Object3D {
  const inv = bone.getWorldQuaternion(new Quaternion()).invert();
  const frame = new Quaternion();
  if (towards) {
    const dir = towards.clone().sub(worldPos(bone)).normalize();
    frame.setFromUnitVectors(new Vector3(0, -1, 0), dir);
  }
  // Kemik ölçeklenmişse (çocukta kafa) çapa dünya ölçüsünde kalsın.
  const scale = bone.getWorldScale(new Vector3());
  const holder = new Object3D();
  holder.name = `anchor_${bone.name}`;
  holder.quaternion.copy(inv).multiply(frame);
  holder.position.copy(target.clone().sub(worldPos(bone)).applyQuaternion(inv)).divide(scale);
  holder.scale.set(1 / scale.x, 1 / scale.y, 1 / scale.z);
  bone.add(holder);
  return holder;
}

/**
 * Gövde malzemesi:
 * - Ten boyama: dokunun yalnız renkli (ten) kısmı hedef tene çekilir; gri iç çamaşırı doygun
 *   olmadığı için olduğu gibi kalır.
 * - Örtü maskesi: her köşede, o köşeyi tamamen örten kıyafetlerin bitleri (`_cover`, fit.py) var.
 *   Giyilen kıyafetin örttüğü üçgenler çizilmez; kıyafetin altında deri olmadığı için hareket
 *   sırasında deri (ör. kalın omuz) kumaşın içinden çıkamaz.
 */
/** Örtü maskesini (bkz. `skinMaterial`) bir malzemeye ekler: örtülen üçgenler çizilmez. */
function addCoverMask(
  shader: {
    uniforms: Record<string, { value: unknown }>;
    vertexShader: string;
    fragmentShader: string;
  },
  coverMask: { value: number },
): void {
  shader.uniforms.coverMask = coverMask;
  shader.vertexShader = shader.vertexShader
    .replace(
      "#include <common>",
      "#include <common>\nattribute float _cover;\nuniform int coverMask;\nvarying float vHidden;",
    )
    .replace(
      "#include <begin_vertex>",
      "#include <begin_vertex>\nvHidden = (int(_cover + 0.5) & coverMask) != 0 ? 1.0 : 0.0;",
    );
  shader.fragmentShader = shader.fragmentShader
    .replace("#include <common>", "#include <common>\nvarying float vHidden;")
    .replace(
      "#include <clipping_planes_fragment>",
      "#include <clipping_planes_fragment>\nif (vHidden > 0.999) discard;",
    );
}

/**
 * Pantolon malzemesine bel kesimi ekler: model uzayındaki yüksekliği `hemY`'den yüksek parçalar
 * çizilmez. Üst giysi giyiliyken pantolonun bel şeridi kazağın içinden delik delik görünmesin.
 */
function addHemClip(
  shader: {
    uniforms: Record<string, { value: unknown }>;
    vertexShader: string;
    fragmentShader: string;
  },
  hem: { value: number },
): void {
  shader.uniforms.hemY = hem;
  shader.vertexShader = shader.vertexShader
    .replace("#include <common>", "#include <common>\nvarying float vHemHeight;")
    .replace("#include <begin_vertex>", "#include <begin_vertex>\nvHemHeight = position.y;");
  shader.fragmentShader = shader.fragmentShader
    .replace(
      "#include <common>",
      "#include <common>\nuniform float hemY;\nvarying float vHemHeight;",
    )
    .replace(
      "#include <clipping_planes_fragment>",
      "#include <clipping_planes_fragment>\nif (vHemHeight > hemY) discard;",
    );
}

/** Giysinin alt kenarının (etek ucu) model uzayındaki yüksekliği: en alçak %2'lik dilim. */
function hemHeightOf(mesh: SkinnedMesh): number {
  const cached = (mesh.userData as { hemY?: number }).hemY;
  if (cached !== undefined) return cached;
  const position = mesh.geometry.getAttribute("position");
  const ys: number[] = [];
  for (let i = 0; i < position.count; i += 1) ys.push(position.getY(i));
  ys.sort((a, b) => a - b);
  const hemY = ys[Math.floor(ys.length * 0.02)] ?? -1e9;
  (mesh.userData as { hemY?: number }).hemY = hemY;
  return hemY;
}

function skinMaterial(
  material: MeshStandardMaterial,
  skin: string,
  reference: string,
  coverMask: { value: number },
  face: FaceUniforms | null,
): void {
  const target = new Color(skin);
  const ref = new Color(reference);
  const tint = new Color(
    Math.min(2.2, target.r / ref.r),
    Math.min(2.2, target.g / ref.g),
    Math.min(2.2, target.b / ref.b),
  );
  material.onBeforeCompile = (shader) => {
    shader.uniforms.skinTint = { value: tint };
    addCoverMask(shader, coverMask);
    if (face) addMouth(shader, face);
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform vec3 skinTint;")
      .replace(
        "#include <map_fragment>",
        `#include <map_fragment>
        float sat = max(diffuseColor.r, max(diffuseColor.g, diffuseColor.b)) - min(diffuseColor.r, min(diffuseColor.g, diffuseColor.b));
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * skinTint, smoothstep(0.03, 0.09, sat));`,
      );
  };
  material.customProgramCacheKey = () => `skin-${tint.getHexString()}${face ? "-face" : ""}`;
  material.needsUpdate = true;
}

function prepare(
  avatar: GLTF,
  anims: GLTF,
  gender: Gender,
  stage: LifeStage,
  skin: string,
  targetHeight: number,
): Prepared {
  const scene = cloneSkinned(avatar.scene);
  // Yüz ölçüleri bağlama uzayında (deri dönüşümünden önce): ifade gölgelendiricide uygulanır.
  const positionsOf = (name: string) =>
    (scene.getObjectByName(name) as Mesh | undefined)?.geometry.getAttribute("position") ?? null;
  const bodyPositions = positionsOf("Body");
  const eyePositions = positionsOf("Eyes");
  const landmarks =
    bodyPositions && eyePositions
      ? faceLandmarks(bodyPositions, eyePositions, positionsOf("Eyebrows"))
      : null;
  // Göz kapağı: ten renginin biraz gölgeli tonu.
  const face = landmarks ? faceUniforms(landmarks, new Color(skin).multiplyScalar(0.86)) : null;
  const found: Partial<Record<BoneName, Bone>> = {};
  const garments = new Map<string, SkinnedMesh>();
  const hairs = new Map<string, SkinnedMesh>();
  const hairColor = hairColorOf(stage);
  const coverMask = { value: 0 };
  const hem = { value: NO_HEM };
  scene.traverse((o) => {
    if ((o as Bone).isBone) found[o.name as BoneName] = o as Bone;
    const mesh = o as SkinnedMesh;
    if (!mesh.isSkinnedMesh) return;
    mesh.frustumCulled = false;
    const own = (mesh.material as Material).clone() as MeshStandardMaterial;
    mesh.material = own;
    if (o.name === "Body") {
      skinMaterial(own, skin, TEXTURE_REFERENCE[gender], coverMask, face);
    } else if (o.name.startsWith("cloth_")) {
      const layer = layerOf(o.name.slice("cloth_".length));
      mesh.material = new MeshStandardMaterial({
        color: "#b0b4bc",
        roughness: 0.8,
        side: DoubleSide,
        polygonOffset: true,
        polygonOffsetFactor: -layer,
        polygonOffsetUnits: -4 * layer,
      });
      const covered = mesh.geometry.getAttribute("_cover") !== undefined;
      const trousers = layer === 2;
      if (covered || trousers) {
        const cloth = mesh.material as MeshStandardMaterial;
        cloth.onBeforeCompile = (shader) => {
          if (covered) addCoverMask(shader, coverMask);
          if (trousers) addHemClip(shader, hem);
        };
        cloth.customProgramCacheKey = () =>
          `cloth-${covered ? "cover" : "plain"}-${trousers ? "hem" : "full"}`;
      }
      mesh.visible = false;
      garments.set(o.name, mesh);
    } else if (o.name.startsWith("hair_")) {
      own.alphaTest = 0.5;
      own.transparent = false;
      own.side = DoubleSide;
      // Saç dokusu renksiz (gri tonlu): rengi çarpanla verilir; yaşlılıkta kır.
      own.color.set(hairColor);
      if (stage === "oldAge") own.color.multiplyScalar(1.6);
      mesh.visible = false;
      hairs.set(o.name, mesh);
    } else if (o.name === "Eyebrows") {
      if (stage === "oldAge") own.color.set("#d8d8d8");
      if (face) {
        own.onBeforeCompile = (shader) => addBrows(shader, face);
        own.customProgramCacheKey = () => "brows-face";
      }
    } else if (o.name === "Eyes" && face) {
      own.onBeforeCompile = (shader) => addLids(shader, face);
      own.customProgramCacheKey = () => "eyes-face";
    }
  });
  const bones = found as Record<BoneName, Bone>;
  scene.updateMatrixWorld(true);

  const restLocal = new Map<Bone, Quaternion>();
  for (const name of POSE_ORDER) restLocal.set(bones[name], bones[name].quaternion.clone());
  const restPelvisPos = bones.pelvis.position.clone();

  // Kollar dinlenme pozunda (T duruşu) aşağı sarkar hâle hizalanır.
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

  // Yaş dönemi: çocukta kafa büyük, yaşlıda hafif kambur.
  const shape = STAGE_SHAPE[stage];
  bones.Head.scale.setScalar(shape.head);
  bones.Head.updateMatrixWorld(true);

  const mixer = new AnimationMixer(scene);
  const clips = new Map(anims.animations.map((c) => [c.name, c] as const));
  const clipPelvis = anims.scene.getObjectByName("pelvis");

  const prepared = {
    scene,
    coverMask,
    hem,
    bones,
    restLocal,
    restPelvisPos,
    align,
    sideSign,
    garments,
    hairs,
    legScale: 1,
    mixer,
    clips,
    clipPelvisRest: clipPelvis ? clipPelvis.position.clone() : restPelvisPos.clone(),
    stoop: shape.stoop,
    face,
    faceState: { ...EXPRESSION_FACE.neutral },
    elapsed: 0,
  } as Prepared;
  // Ölçüler dinlenme (kollar aşağıda) pozunda alınır; çapalar da bu pozda dünya eksenine hizalanır.
  prepared.dims = { legH: 0 } as BodyDimensions;
  applyPose(prepared, REST_POSE);
  scene.updateMatrixWorld(true);

  const P = (n: BoneName) => worldPos(bones[n]);
  // Boy: saç ve gizli parçalar hariç gövdenin kendisi.
  const bodyMesh = scene.getObjectByName("Body") as Mesh;
  bodyMesh.geometry.computeBoundingBox();
  const box = new Box3().setFromObject(bodyMesh, true);
  const height = box.max.y - box.min.y;
  const pelvis = P("pelvis");
  const headJoint = P("Head");
  const headH = Math.max(box.max.y - headJoint.y, 0.1);
  const shoulderX = Math.abs(P("upperarm_l").x);
  const legGap = Math.abs(P("thigh_l").x);
  const torsoW = shoulderX * 1.05;
  prepared.dims = {
    kind: "adult",
    headR: headH * 0.46,
    legH: pelvis.y - box.min.y,
    legR: legGap * 0.7,
    torsoH: P("neck_01").y - pelvis.y,
    torsoW,
    torsoD: torsoW * 0.62,
    armH: P("upperarm_l").distanceTo(P("lowerarm_l")) + P("lowerarm_l").distanceTo(P("hand_l")),
    armR: height * 0.028,
    hipW: legGap * 1.65,
    height,
  };
  prepared.height = height;
  prepared.rig = { foreArm: P("lowerarm_l").distanceTo(P("hand_l")) };

  // Gözlük, kemer ve atkı için gövdeden ölçü: göz aralığı, bel ve boyun kalınlığı, göğüs önü.
  const bodyPos = bodyMesh.geometry.getAttribute("position");
  const restBody: Vector3[] = [];
  const skinned = bodyMesh as SkinnedMesh;
  for (let i = 0; i < bodyPos.count; i++) {
    restBody.push(skinned.getVertexPosition(i, new Vector3()).applyMatrix4(skinned.matrixWorld));
  }
  const band = (y: number, h: number) => restBody.filter((v) => Math.abs(v.y - y) < h);
  const extent = (vs: Vector3[], cz: number) => ({
    w: Math.max(0.02, ...vs.map((v) => Math.abs(v.x))),
    front: Math.max(0.02, ...vs.map((v) => v.z - cz)),
    back: Math.max(0.02, ...vs.map((v) => cz - v.z)),
  });
  const base = prepared.dims;
  const torsoH = base.torsoH;
  // Kemer: kalça çizgisinin torsoH*0.2 üstü; pantolon ve gömleğin dışında kalsın diye 1,8 cm pay (daha fazlası yanlardan taşıyordu).
  const beltY = pelvis.y + torsoH * 0.2;
  const waist = band(beltY, 0.02);
  const waistZ = waist.reduce((a, v) => a + v.z, 0) / Math.max(1, waist.length);
  const we = extent(waist, waistZ);
  const beltW = (we.w + 0.018) / 0.98;
  const beltD = (Math.max(we.front, we.back) + 0.018) / 0.98;
  // Atkı: boyun dibinde halka.
  const neck = P("neck_01");
  // Boyun kalınlığı boyun ortasından (dipte trapez kasları da banda girer).
  const neckMid = (neck.y + headJoint.y) / 2;
  const neckBand = band(neckMid, 0.012).filter((v) => Math.abs(v.x) < 0.1);
  const neckZ = neckBand.reduce((a, v) => a + v.z, 0) / Math.max(1, neckBand.length);
  // Boyun yarıçapı: banttaki köşelerin ortanca uzaklığı. En uzak köşe çene ya da trapez olabiliyordu;
  // atkı boyundan huni gibi açılıyordu.
  const neckDist = neckBand.map((v) => Math.hypot(v.x, v.z - neckZ)).sort((a, b) => a - b);
  const neckR = neckDist[Math.floor(neckDist.length / 2)] ?? 0.06;
  // Halkanın iç yarıçapı (0.33·W) boyun kalınlığı + 1,2 cm (yaka ya da giysi payı).
  const scarfW = (neckR + 0.012) / 0.33;
  const scarfD = scarfW * 1.1;
  // Gözlük: camlar gözlerin önünde, cam aralığı göz aralığı kadar.
  const eyes = scene.getObjectByName("Eyes") as Mesh | undefined;
  const eyeBox = eyes ? new Box3().setFromObject(eyes, true) : null;
  const eyeC = eyeBox ? eyeBox.getCenter(new Vector3()) : headJoint.clone();
  const eyeHalf = eyeBox ? (eyeBox.max.x - eyeBox.min.x) / 4 : 0.032;
  const glassesR = eyeHalf / 0.38;
  const glassesAt = new Vector3(
    eyeC.x,
    eyeC.y - glassesR * 0.12,
    (eyeBox ? eyeBox.max.z : eyeC.z) + 0.008 - glassesR * 0.93,
  );
  // Küpe: kulak memesi. Kulak, göz hizası çevresinde başın en geniş yeridir; memesi kulağın dışa
  // taşan kısmının en alt noktası (çene ve boyun kulaktan içeride kalır).
  const earBand = restBody.filter(
    (v) => v.x > 0 && v.y > eyeC.y - eyeHalf * 3 && v.y < eyeC.y + eyeHalf,
  );
  const ear = earBand.reduce((a, v) => (v.x > a.x ? v : a), earBand[0] ?? eyeC);
  const lobe = earBand
    .filter((v) => v.x > ear.x - eyeHalf * 0.5 && Math.abs(v.z - ear.z) < eyeHalf)
    .reduce((a, v) => (v.y < a.y ? v : a), ear);
  const headOrigin = new Vector3(headJoint.x, headJoint.y + headH * 0.48, headJoint.z);
  prepared.earLobe = new Vector3(lobe.x, lobe.y + eyeHalf * 0.1, lobe.z).sub(headOrigin);
  prepared.propDims = {
    glasses: { ...base, headR: glassesR },
    belt: { ...base, torsoW: beltW, torsoD: beltD },
    scarf: { ...base, torsoW: scarfW, torsoD: scarfD },
  };

  prepared.anchors = {
    head: makeAnchor(bones.Head, headOrigin),
    glasses: makeAnchor(bones.Head, glassesAt),
    belt: makeAnchor(bones.pelvis, new Vector3(0, pelvis.y, waistZ)),
    scarf: makeAnchor(bones.spine_03, new Vector3(0, neck.y - torsoH, neckZ)),
    necklace: makeAnchor(bones.spine_03, new Vector3(0, neck.y, neckZ)),
    handL: makeAnchor(bones.hand_l, P("hand_l")),
    handR: makeAnchor(bones.hand_r, P("hand_r")),
    foreArmL: makeAnchor(bones.lowerarm_l, P("lowerarm_l"), P("hand_l")),
  };

  // Kolye: yüzey çıplak gövdeden, ya da üst giysi (ve altındaki parça) giyiliyse ondan ölçülür.
  const restOf = (mesh: SkinnedMesh) => {
    const pos = mesh.geometry.getAttribute("position");
    const out: Vector3[] = [];
    for (let i = 0; i < pos.count; i++) {
      out.push(mesh.getVertexPosition(i, new Vector3()).applyMatrix4(mesh.matrixWorld));
    }
    return out;
  };
  const neckSurface = (vs: Vector3[]) =>
    vs.filter((v) => v.y > neck.y - torsoH * 0.4 && v.y < neck.y + torsoH * 0.2);
  const drop = torsoH * 0.2;
  const bodyNeck = neckSurface(restBody);
  prepared.necklacePaths = new Map([["", necklacePath(bodyNeck, neck.y, neckZ, drop)]]);
  for (const def of ACCESSORIES) {
    const top = def.slot === "top" ? garmentFor(def) : null;
    if (!top || prepared.necklacePaths.has(top.key)) continue;
    const parts = [top.key, ...(top.under ? [top.under] : [])].flatMap((key) => {
      const mesh = garments.get(`cloth_${key}`);
      return mesh ? neckSurface(restOf(mesh)) : [];
    });
    prepared.necklacePaths.set(top.key, necklacePath([...bodyNeck, ...parts], neck.y, neckZ, drop));
  }

  // Boyut: model hedef boya ölçeklenir (kamera ve sahne objeleri bu boya göre kurulu).
  scene.scale.setScalar(targetHeight / height);
  return prepared;
}

/**
 * Kumaş giysilerin parıltı kutuları (çapaların yerel ekseninde, dinlenme ölçüsü): üst giysi gövdede
 * (atkı çapası kalça hizasındadır), alt giysi ve ayakkabı bacaklarda (kemer çapası), kumaş şapka başta.
 */
function garmentBoxes(d: BodyDimensions) {
  const v = (x: number, y: number, z: number) => new Vector3(x, y, z);
  const r = d.headR;
  return {
    top: new Box3(
      v(-d.torsoW, d.torsoH * 0.05, -d.torsoW * 0.4),
      v(d.torsoW, d.torsoH, d.torsoW * 0.4),
    ),
    bottom: new Box3(
      v(-d.hipW * 0.6, -d.legH * 0.85, -d.hipW * 0.35),
      v(d.hipW * 0.6, 0, d.hipW * 0.35),
    ),
    shoes: new Box3(
      v(-d.hipW * 0.6, -d.legH, -d.hipW * 0.3),
      v(d.hipW * 0.6, -d.legH * 0.86, d.hipW * 0.5),
    ),
    hat: new Box3(v(-r * 1.1, -r * 0.3, -r * 1.1), v(r * 1.1, r * 1.3, r * 1.1)),
  };
}

/** Kolyenin üstünde duracağı yüzey: giyilen üst giysi (tam vücut olanlar da göğsü örter). */
function necklacePathFor(prepared: Prepared, wear: WearSet): Vector3[] {
  const top = wear.top ? garmentFor(wear.top) : null;
  return (
    (top && prepared.necklacePaths.get(top.key)) ?? (prepared.necklacePaths.get("") as Vector3[])
  );
}

/** Giyilen aksesuarlara göre kıyafet parçalarını, renklerini ve saçı ayarlar. */
function applyWear(prepared: Prepared, wear: WearSet, gender: Gender, stage: LifeStage): void {
  const plan = (def: AccessoryDef | undefined): GarmentPlan | null =>
    def ? garmentFor(def) : null;
  const hat = plan(wear.hat);
  const top = plan(wear.top);
  const bottom = plan(wear.bottom);
  const shoes = plan(wear.shoes);
  const fullBody = top?.fullBody === true;
  const shown = new Map<string, { plan: GarmentPlan; def: AccessoryDef }>();
  // Hazır 3B modeli olan şapka ayrıca çizilir; kumaş parçası gösterilmez (saç kuralı aynı kalır).
  if (hat && wear.hat && !modelFitFor(wear.hat))
    shown.set(`cloth_${hat.key}`, { plan: hat, def: wear.hat });
  if (top && wear.top) {
    shown.set(`cloth_${top.key}`, { plan: top, def: wear.top });
    if (top.under) shown.set(`cloth_${top.under}`, { plan: top, def: wear.top });
  }
  if (bottom && wear.bottom && !fullBody) {
    shown.set(`cloth_${bottom.key}`, { plan: bottom, def: wear.bottom });
  }
  if (shoes && wear.shoes) shown.set(`cloth_${shoes.key}`, { plan: shoes, def: wear.shoes });

  let mask = 0;
  for (const [name, mesh] of prepared.garments) {
    const entry = shown.get(name);
    mesh.visible = entry !== undefined;
    if (!entry) continue;
    const bit = (mesh.userData as { coverBit?: number }).coverBit;
    if (typeof bit === "number") mask |= 1 << bit;
    const material = mesh.material as MeshStandardMaterial;
    material.color.set(entry.def.look.color);
    material.metalness = entry.plan.metal ? 0.6 : 0.02;
    material.roughness = entry.plan.metal ? 0.35 : 0.8;
    // Önceki eşyanın kaydı silinir; nadir giysi kendi renginde hafifçe ışır.
    delete (material.userData as { glow?: unknown }).glow;
    material.emissive.set(0);
    applyGlow(material, entry.def.rarity, RARITY_GLOW[entry.def.rarity]);
  }

  prepared.coverMask.value = mask;
  const topMesh =
    top && !fullBody ? prepared.garments.get(`cloth_${top.under ?? top.key}`) : undefined;
  prepared.hem.value = topMesh ? hemHeightOf(topMesh) : NO_HEM;

  // Saç: kask/maske/kapüşon saçı (ve sakalı) gizler, yumuşak şapka altında saç kısa kesilir.
  const style = hairFor(gender, stage);
  let hair: string | null = style.hair;
  if (hat?.hidesHair) hair = null;
  else if (hat?.softHat) hair = shortHairFor(gender);
  const beard = style.beard === true && !(hat?.hidesHair && hat.key !== "helmet");
  for (const [name, mesh] of prepared.hairs) {
    mesh.visible = name === `hair_${hair}` || (beard && name === "hair_beard");
  }
  prepared.legScale = top && LONG_GARMENTS.includes(top.key) ? LONG_LEG_SCALE : 1;
}

/** Animasyon karesi: klip, kalça konumu, yaşa göre duruş ve gerekirse prosedürel uzuvlar. */
function animate(prepared: Prepared, action: Action, pose: Pose, delta: number): void {
  const spec = ACTION_CLIPS[action];
  prepared.elapsed += delta;
  // Dönen kliplerde (boşta duruş) sıradaki klip zamana göre seçilir; dosyada yoksa ilkine düşer.
  const cycled =
    spec.cycle && spec.cycle.length > 1
      ? spec.cycle[Math.floor(prepared.elapsed / (spec.cycleSeconds ?? 8)) % spec.cycle.length]
      : undefined;
  const name = cycled && prepared.clips.has(cycled) ? cycled : spec.clip;
  const clip = name ? prepared.clips.get(name) : undefined;
  if (!name || !clip) {
    // Tamamen prosedürel poz (ibadet): klibi durdur; diz çökerken uzun etek adım kısıtı uygulanmaz.
    if (prepared.current) {
      prepared.current.action.stop();
      prepared.current = undefined;
    }
    const legScale = prepared.legScale;
    prepared.legScale = 1;
    applyPose(prepared, pose);
    prepared.legScale = legScale;
    return;
  }
  if (prepared.current?.name !== name) {
    const next = prepared.mixer.clipAction(clip);
    next.reset().setLoop(LoopRepeat, Infinity).play();
    // Döngüdeki geçişler daha yavaş ve yumuşak; iş değişince hızlı.
    if (prepared.current) prepared.current.action.crossFadeTo(next, cycled ? 0.8 : 0.25, false);
    prepared.current = { name, action: next };
  }
  prepared.current.action.timeScale = spec.speed ?? 1;
  // Klipte izi olmayan kemikler dinlenmeye döner (önceki karenin prosedürel pozu birikmesin).
  for (const name of POSE_ORDER)
    prepared.bones[name].quaternion.copy(
      prepared.restLocal.get(prepared.bones[name]) as Quaternion,
    );
  prepared.mixer.update(delta);

  const { bones } = prepared;
  // Klipteki kalça konumu manken içindir: farkı bu gövdenin dinlenme konumuna ekle.
  bones.pelvis.position.sub(prepared.clipPelvisRest).add(prepared.restPelvisPos);
  if (prepared.stoop > 0) {
    bones.spine_03.quaternion.multiply(new Quaternion().setFromAxisAngle(AXIS_X, prepared.stoop));
    bones.neck_01.quaternion.multiply(
      new Quaternion().setFromAxisAngle(AXIS_X, -prepared.stoop * 0.6),
    );
  }
  // Uzun etekte (cüppe) adım daralır.
  if (prepared.legScale < 1) {
    for (const name of LEG_BONES) {
      const bone = bones[name];
      bone.quaternion.slerp(prepared.restLocal.get(bone) as Quaternion, 1 - prepared.legScale);
    }
  }
  prepared.scene.updateMatrixWorld(true);
  // Prosedürel uzuvlar yalnız işin ana klibinde; döngüdeki diğer klipler (ör. baş sallama) kendi
  // hareketini oynar.
  if (spec.override?.length && name === spec.clip) {
    const only = new Set<BoneName>(spec.override.flatMap((g) => GROUP_BONES[g]));
    applyPose(prepared, pose, only);
  }
}

/**
 * Gerçek model avatar. Model `targetHeight` (metre) boyuna ölçeklenir: kamera ve sahne objeleri eski
 * ölçülerle aynı kalır.
 */
export function ModelAvatar({
  gender,
  skin,
  stage,
  wear,
  action,
  getPose,
  heldRight,
  targetHeight,
  expression = "neutral",
}: {
  gender: Gender;
  skin: string;
  stage: LifeStage;
  wear: WearSet;
  action: Action;
  getPose(): Pose;
  heldRight?: ReactNode;
  targetHeight: number;
  /** Yüz ifadesi; değişince yüz yumuşakça yeni ifadeye geçer. */
  expression?: Expression;
}) {
  const [avatarGltf, animGltf] = useLoader(GLTFLoader, [
    Asset.fromModule(avatarAsset(gender)).uri,
    Asset.fromModule(animationsAsset()).uri,
  ]) as unknown as [GLTF, GLTF];
  const prepared = useMemo(
    () => prepare(avatarGltf, animGltf, gender, stage, skin, targetHeight),
    [avatarGltf, animGltf, gender, stage, skin, targetHeight],
  );
  useEffect(() => {
    applyWear(prepared, wear, gender, stage);
  }, [prepared, wear, gender, stage]);
  useEffect(() => () => void prepared.mixer.stopAllAction(), [prepared]);

  useFrame(({ clock }, delta) => {
    const step = Math.min(delta, 0.1);
    animate(prepared, action, getPose(), step);
    if (prepared.face) {
      stepFace(
        prepared.face,
        prepared.faceState,
        EXPRESSION_FACE[expression],
        step,
        clock.elapsedTime,
      );
    }
  });

  const { dims, anchors, propDims } = prepared;
  const hatFit = wear.hat ? modelFitFor(wear.hat) : null;
  const glassesFit = wear.glasses ? modelFitFor(wear.glasses) : null;
  const earringFit = wear.earring ? modelFitFor(wear.earring) : null;
  const beltFit = wear.belt ? modelFitFor(wear.belt) : null;
  const scarfFit = wear.scarf ? modelFitFor(wear.scarf) : null;
  const procHat = wear.hat && !hatFit && !garmentFor(wear.hat);
  const clothHat = wear.hat && !hatFit && garmentFor(wear.hat) !== null;
  const boxes = useMemo(() => garmentBoxes(prepared.dims), [prepared]);
  const rarest = topRarity(Object.values(wear));
  return (
    <group>
      <primitive object={prepared.scene} />
      <Ground radius={targetHeight * 0.26} rarity={rarest} />
      {/* Kumaş giysilerin (deri ağ) parıltıları: gövde bölgesine bağlı kutularda. */}
      {createPortal(
        <>
          <Sparkles rarity={wear.top?.rarity} box={boxes.top} />
        </>,
        anchors.scarf,
      )}
      {createPortal(
        <>
          <Sparkles rarity={wear.bottom?.rarity} box={boxes.bottom} />
          <Sparkles rarity={wear.shoes?.rarity} box={boxes.shoes} />
        </>,
        anchors.belt,
      )}
      {clothHat
        ? createPortal(<Sparkles rarity={wear.hat?.rarity} box={boxes.hat} />, anchors.head)
        : null}
      {createPortal(
        <>
          <Glow rarity={wear.hat?.rarity}>
            <HatWear def={procHat ? wear.hat : undefined} dims={dims} />
            {wear.hat && hatFit ? (
              <Suspense fallback={null}>
                <AccessoryModel def={wear.hat} fit={hatFit} r={dims.headR} />
              </Suspense>
            ) : null}
          </Glow>
          <Glow rarity={wear.earring?.rarity}>
            {wear.earring && earringFit ? (
              <Suspense fallback={null}>
                {([-1, 1] as const).map((side) => (
                  // Sol kulakta model aynalanır; orijin gövdeden ölçülen kulak memesi.
                  <group
                    key={side}
                    position={[side * prepared.earLobe.x, prepared.earLobe.y, prepared.earLobe.z]}
                    scale={[side, 1, 1]}
                  >
                    <AccessoryModel def={wear.earring!} fit={earringFit} r={dims.headR} />
                  </group>
                ))}
              </Suspense>
            ) : (
              <EarringWear def={wear.earring} dims={dims} />
            )}
          </Glow>
        </>,
        anchors.head,
      )}
      {createPortal(
        <Glow rarity={wear.glasses?.rarity}>
          {wear.glasses && glassesFit ? (
            <Suspense fallback={null}>
              <AccessoryModel def={wear.glasses} fit={glassesFit} r={propDims.glasses.headR} />
            </Suspense>
          ) : (
            <GlassesWear def={wear.glasses} dims={propDims.glasses} />
          )}
        </Glow>,
        anchors.glasses,
      )}
      {createPortal(
        <Glow rarity={wear.belt?.rarity}>
          {wear.belt && beltFit ? (
            // Bel eni ölçü, derinlik gövdeye göre basık; yükseklik kodla çizilen kemerle aynı.
            <group
              position={[0, propDims.belt.torsoH * 0.2, 0]}
              scale={[1, 1, propDims.belt.torsoD / propDims.belt.torsoW]}
            >
              <Suspense fallback={null}>
                <AccessoryModel def={wear.belt} fit={beltFit} r={propDims.belt.torsoW} />
              </Suspense>
            </group>
          ) : (
            <BeltWear def={wear.belt} dims={propDims.belt} />
          )}
        </Glow>,
        anchors.belt,
      )}
      {createPortal(
        <Glow rarity={wear.scarf?.rarity}>
          {wear.scarf && scarfFit ? (
            <group position={[0, propDims.scarf.torsoH, 0]}>
              <Suspense fallback={null}>
                <AccessoryModel def={wear.scarf} fit={scarfFit} r={propDims.scarf.torsoW * 0.5} />
              </Suspense>
            </group>
          ) : (
            <ScarfWear def={wear.scarf} dims={propDims.scarf} />
          )}
        </Glow>,
        anchors.scarf,
      )}
      {createPortal(
        <Glow rarity={wear.ring?.rarity}>
          {wear.ring ? <Necklace def={wear.ring} path={necklacePathFor(prepared, wear)} /> : null}
        </Glow>,
        anchors.necklace,
      )}
      {heldRight ? createPortal(<group>{heldRight}</group>, anchors.handR) : null}
    </group>
  );
}
