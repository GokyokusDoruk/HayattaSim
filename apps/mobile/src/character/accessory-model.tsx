/* eslint-disable @typescript-eslint/no-require-imports -- Metro 3B modelleri yalnız require ile bağlar */
import type { AccessoryDef } from "@hayattasim/shared";
import { useLoader } from "@react-three/fiber";
import { Asset } from "expo-asset";
import { useMemo } from "react";
import { Box3, DoubleSide, Group, type Mesh, MeshStandardMaterial, Vector3 } from "three";
import { type GLTF, GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";

import type { ModelFit } from "./accessory-model-fit";
import { shade } from "./body-model";

const FILES: Record<string, number> = {
  hat_crown: require("../../assets/accessories/hat_crown.glb") as number,
  hat_tophat: require("../../assets/accessories/hat_tophat.glb") as number,
  hat_beanie: require("../../assets/accessories/hat_beanie.glb") as number,
  hat_cap: require("../../assets/accessories/hat_cap.glb") as number,
  hat_helmet: require("../../assets/accessories/hat_helmet.glb") as number,
  glasses_round: require("../../assets/accessories/glasses_round.glb") as number,
  glasses_shades: require("../../assets/accessories/glasses_shades.glb") as number,
  glasses_shield: require("../../assets/accessories/glasses_shield.glb") as number,
  glasses_goggles: require("../../assets/accessories/glasses_goggles.glb") as number,
  hat_halo: require("../../assets/accessories/hat_halo.glb") as number,
  glasses_monocle: require("../../assets/accessories/glasses_monocle.glb") as number,
  belt: require("../../assets/accessories/belt.glb") as number,
  belt_sash: require("../../assets/accessories/belt_sash.glb") as number,
  scarf: require("../../assets/accessories/scarf.glb") as number,
  necklace: require("../../assets/accessories/necklace.glb") as number,
  earring_hoop: require("../../assets/accessories/earring_hoop.glb") as number,
  earring_stud: require("../../assets/accessories/earring_stud.glb") as number,
};

/**
 * Gözlükte çerçeve, saplarıyla birlikte en derine (z) uzanan malzemedir; diğerleri camdır. Malzeme
 * adları modelden modele tutarsız olduğu için geometriye bakılır.
 */
function frameMaterial(meshes: readonly Mesh[]): string {
  let name = "";
  let deepest = -1;
  for (const mesh of meshes) {
    const depth = new Box3().setFromObject(mesh, true).getSize(new Vector3()).z;
    if (depth > deepest) {
      deepest = depth;
      name = (mesh.material as MeshStandardMaterial).name;
    }
  }
  return name;
}

/** Modelin parçaları eşyanın renklerine boyanır; nadirlik rengi böylece modelde de görünür. */
function paint(def: AccessoryDef, index: number, frame: boolean) {
  const { color, style } = def.look;
  if (style === "monocle") {
    // Tek parça: cam ve zincir aynı malzemede; metal çerçeve rengiyle boyanır.
    return new MeshStandardMaterial({ color, metalness: 0.7, roughness: 0.25, side: DoubleSide });
  }
  if (style === "halo") {
    return new MeshStandardMaterial({
      color,
      emissive: color,
      emissiveIntensity: 0.9,
      roughness: 0.4,
      side: DoubleSide,
    });
  }
  if (def.slot === "glasses") {
    const lens = !frame;
    const dark = style === "shades";
    return new MeshStandardMaterial({
      color: lens ? (dark ? "#0b0d12" : (def.look.accent ?? "#bfeaff")) : color,
      transparent: lens,
      opacity: lens ? (dark ? 0.94 : 0.5) : 1,
      metalness: lens ? 0.1 : 0.5,
      roughness: lens ? 0.1 : 0.35,
      side: DoubleSide,
    });
  }
  if (def.slot === "earring") {
    // Metal = eşyanın rengi; taşlı küpede taş = vurgu rengi.
    const gem = index > 0;
    return new MeshStandardMaterial({
      color: gem ? (def.look.accent ?? color) : color,
      metalness: gem ? 0.3 : 0.85,
      roughness: gem ? 0.1 : 0.2,
      side: DoubleSide,
    });
  }
  if (def.slot === "ring") {
    // İp = eşyanın rengi, tutucu = koyu ton, taş = vurgu (nadirlik) rengi.
    const tone =
      [color, shade(color, -0.25), def.look.accent ?? color][Math.min(index, 2)] ?? color;
    return new MeshStandardMaterial({
      color: tone,
      metalness: index === 0 ? 0.1 : 0.7,
      roughness: index === 0 ? 0.7 : 0.25,
      side: DoubleSide,
    });
  }
  const metal = style === "crown" || style === "helmet" || (def.slot === "belt" && index > 0);
  return new MeshStandardMaterial({
    color: index === 0 ? color : (def.look.accent ?? shade(color, -0.3)),
    metalness: metal ? 0.55 : 0.02,
    roughness: metal ? 0.35 : 0.8,
    side: DoubleSide,
  });
}

export function AccessoryModel({
  def,
  fit,
  r,
}: {
  def: AccessoryDef;
  fit: ModelFit;
  /** Kafa yarıçapı (bu eklemdeki ölçü birimi). */
  r: number;
}) {
  const gltf = useLoader(GLTFLoader, Asset.fromModule(FILES[fit.file] as number).uri) as GLTF;
  const object = useMemo(() => {
    const scene = gltf.scene.clone(true);
    if (fit.rotate) scene.rotation.set(...fit.rotate);
    scene.updateMatrixWorld(true);
    const meshes: Mesh[] = [];
    scene.traverse((o) => {
      if ((o as Mesh).isMesh) meshes.push(o as Mesh);
    });
    const frame = frameMaterial(meshes);
    const names = [...new Set(meshes.map((m) => (m.material as MeshStandardMaterial).name))];
    for (const mesh of meshes) {
      const name = (mesh.material as MeshStandardMaterial).name;
      mesh.material = paint(def, names.indexOf(name), name === frame);
    }
    scene.updateMatrixWorld(true);
    const box = new Box3().setFromObject(scene, true);
    const size = box.getSize(new Vector3());
    const middle = box.getCenter(new Vector3());
    const measured = fit.scaleBy === "max" ? Math.max(size.x, size.y, size.z) : size.x;
    const scale = (fit.width * r) / measured;
    const y =
      "bottom" in fit.y
        ? fit.y.bottom * r - box.min.y * scale
        : fit.y.middle * r - middle.y * scale;
    const z =
      "front" in fit.z ? fit.z.front * r - box.max.z * scale : fit.z.middle * r - middle.z * scale;
    const holder = new Group();
    holder.add(scene);
    holder.scale.setScalar(scale);
    holder.position.set((fit.x ?? 0) * r - middle.x * scale, y, z);
    return holder;
  }, [gltf, def, fit, r]);
  return <primitive object={object} />;
}
