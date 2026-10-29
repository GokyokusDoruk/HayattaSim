import type { AccessoryDef, Gender, LifeStage, SkinTone } from "@hayattasim/shared";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import { PanResponder, StyleSheet, View } from "react-native";
import type { Group } from "three";

import { WornAccessories } from "./accessory-3d";
import {
  type BodyDimensions,
  bodyDimensions,
  bodyKindOf,
  hairColorOf,
  SKIN_COLORS,
  UNDERWEAR_COLOR,
  UNDERWEAR_TRIM,
} from "./body-model";

/** Kendi kendine dönüş hızı (radyan/sn): 360° yaklaşık 10 saniyede. */
const SPIN_SPEED = 0.63;

interface Spin {
  offset: number;
  dragging: boolean;
}

/**
 * Profildeki 3 boyutlu karakter: basit şekillerden kurulur, sürekli 360° döner, parmakla/fareyle
 * sürüklenince elle çevrilir. Yaş dönemine göre bebek / çocuk / yetişkin gövde, seçilen cinsiyet ve
 * ten rengiyle; üstünde yalnızca iç çamaşırı vardır (aksesuarlar sonraki aşamada eklenir).
 */
export function Character3D({
  gender,
  skinTone,
  stage,
  worn = [],
  height = 340,
}: {
  gender: Gender;
  skinTone: SkinTone;
  stage: LifeStage;
  /** Giyilen aksesuarlar (envanterden). */
  worn?: readonly AccessoryDef[];
  height?: number;
}) {
  const spin = useRef<Spin>({ offset: 0, dragging: false }).current;
  const responder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderGrant: () => {
          spin.dragging = true;
        },
        onPanResponderMove: (_e, g) => {
          spin.offset += g.vx * 0.12;
        },
        onPanResponderRelease: () => {
          spin.dragging = false;
        },
        onPanResponderTerminate: () => {
          spin.dragging = false;
        },
      }),
    [spin],
  );
  const dims = bodyDimensions(bodyKindOf(stage), gender);

  return (
    <View
      testID="character-3d"
      accessibilityRole="image"
      style={[styles.box, { height }]}
      {...responder.panHandlers}
    >
      <Canvas camera={{ fov: 32, near: 0.1, far: 50 }} style={styles.canvas}>
        <ambientLight intensity={1.1} />
        <directionalLight position={[2, 4, 3]} intensity={2.2} />
        <directionalLight position={[-3, 2, -2]} intensity={0.6} />
        <Rig dims={dims} spin={spin}>
          <Body dims={dims} gender={gender} skin={SKIN_COLORS[skinTone]} stage={stage} />
          <WornAccessories items={worn} dims={dims} />
        </Rig>
      </Canvas>
    </View>
  );
}

/** Kamerayı gövdenin boyuna göre kurar ve gövdeyi döndürür. */
function Rig({
  dims,
  spin,
  children,
}: {
  dims: BodyDimensions;
  spin: Spin;
  children: React.ReactNode;
}) {
  const group = useRef<Group>(null);
  const camera = useThree((s) => s.camera);
  camera.position.set(0, dims.height * 0.55, dims.height * 2.1);
  camera.lookAt(0, dims.height * 0.52, 0);

  useFrame((_state, delta) => {
    if (!group.current) return;
    if (!spin.dragging) spin.offset += delta * SPIN_SPEED;
    group.current.rotation.y = spin.offset;
  });
  return <group ref={group}>{children}</group>;
}

function Body({
  dims,
  gender,
  skin,
  stage,
}: {
  dims: BodyDimensions;
  gender: Gender;
  skin: string;
  stage: LifeStage;
}) {
  const { headR, legH, legR, torsoH, torsoW, torsoD, armH, armR, hipW, kind } = dims;
  const female = gender === "female";
  const torsoBottom = legH;
  const torsoTop = legH + torsoH;
  const headY = torsoTop + headR * 0.85;
  const hair = hairColorOf(stage);
  const legGap = hipW * 0.52;
  const zScale = torsoD / torsoW;

  return (
    <group>
      {/* Bacaklar */}
      {[-1, 1].map((side) => (
        <mesh key={`leg${side}`} position={[side * legGap, legH / 2, 0]}>
          <capsuleGeometry args={[legR, Math.max(legH - legR * 2, 0.01), 6, 14]} />
          <meshStandardMaterial color={skin} />
        </mesh>
      ))}
      {/* Gövde */}
      <mesh position={[0, torsoBottom + torsoH / 2 - 0.02, 0]} scale={[1, 1, zScale]}>
        <capsuleGeometry args={[torsoW, Math.max(torsoH - torsoW * 2 + 0.04, 0.01), 6, 18]} />
        <meshStandardMaterial color={skin} />
      </mesh>
      {/* Boyun */}
      <mesh position={[0, torsoTop + headR * 0.1, 0]}>
        <cylinderGeometry args={[headR * 0.32, headR * 0.36, headR * 0.5, 12]} />
        <meshStandardMaterial color={skin} />
      </mesh>
      {/* Kollar */}
      {[-1, 1].map((side) => (
        <mesh
          key={`arm${side}`}
          position={[side * (torsoW + armR * 0.7), torsoTop - armH / 2 - 0.02, 0]}
          rotation={[0, 0, side * 0.08]}
        >
          <capsuleGeometry args={[armR, Math.max(armH - armR * 2, 0.01), 6, 12]} />
          <meshStandardMaterial color={skin} />
        </mesh>
      ))}
      {/* Baş */}
      <mesh position={[0, headY, 0]}>
        <sphereGeometry args={[headR, 28, 20]} />
        <meshStandardMaterial color={skin} />
      </mesh>
      {[-1, 1].map((side) => (
        <mesh
          key={`eye${side}`}
          position={[side * headR * 0.36, headY + headR * 0.08, headR * 0.9]}
        >
          <sphereGeometry args={[headR * 0.09, 10, 8]} />
          <meshStandardMaterial color="#1b1d22" />
        </mesh>
      ))}
      <Hair kind={kind} female={female} color={hair} headR={headR} headY={headY} stage={stage} />
      {/* İç çamaşırı: boxer / don */}
      <mesh position={[0, torsoBottom - 0.02, 0]} scale={[1, 1, zScale]}>
        <cylinderGeometry args={[hipW * 1.08, hipW * 1.12, torsoH * 0.28, 20]} />
        <meshStandardMaterial color={UNDERWEAR_COLOR} />
      </mesh>
      <mesh position={[0, torsoBottom + torsoH * 0.12, 0]} scale={[1, 1, zScale]}>
        <cylinderGeometry args={[hipW * 1.1, hipW * 1.1, 0.03, 20]} />
        <meshStandardMaterial color={UNDERWEAR_TRIM} />
      </mesh>
      {[-1, 1].map((side) => (
        <mesh key={`short${side}`} position={[side * legGap, legH - legH * 0.1, 0]}>
          <cylinderGeometry args={[legR * 1.1, legR * 1.12, legH * 0.22, 14]} />
          <meshStandardMaterial color={UNDERWEAR_COLOR} />
        </mesh>
      ))}
      {/* Atlet (erkek) / büstiyer (kadın) */}
      {female ? (
        <group>
          {[-1, 1].map((side) => (
            <mesh
              key={`cup${side}`}
              position={[side * torsoW * 0.42, torsoTop - torsoH * 0.22, torsoD * 0.78]}
            >
              <sphereGeometry args={[torsoW * 0.34, 14, 10]} />
              <meshStandardMaterial color={UNDERWEAR_COLOR} />
            </mesh>
          ))}
          <mesh position={[0, torsoTop - torsoH * 0.24, 0]} scale={[1, 1, zScale]}>
            <cylinderGeometry args={[torsoW * 1.03, torsoW * 1.03, torsoH * 0.12, 20]} />
            <meshStandardMaterial color={UNDERWEAR_COLOR} />
          </mesh>
        </group>
      ) : (
        <mesh position={[0, torsoTop - torsoH * 0.36, 0]} scale={[1, 1, zScale]}>
          <cylinderGeometry args={[torsoW * 1.03, torsoW * 1.05, torsoH * 0.7, 20]} />
          <meshStandardMaterial color={UNDERWEAR_COLOR} />
        </mesh>
      )}
    </group>
  );
}

function Hair({
  kind,
  female,
  color,
  headR,
  headY,
  stage,
}: {
  kind: BodyDimensions["kind"];
  female: boolean;
  color: string;
  headR: number;
  headY: number;
  stage: LifeStage;
}) {
  if (kind === "baby") {
    // Bebekte yalnızca tepede küçük bir tutam.
    return (
      <mesh position={[0, headY + headR * 0.98, headR * 0.1]}>
        <sphereGeometry args={[headR * 0.16, 10, 8]} />
        <meshStandardMaterial color={color} />
      </mesh>
    );
  }
  const longHair = female && stage !== "oldAge";
  return (
    <group>
      <mesh position={[0, headY + headR * 0.04, -headR * 0.04]} rotation={[-0.35, 0, 0]}>
        <sphereGeometry args={[headR * 1.07, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.55]} />
        <meshStandardMaterial color={color} />
      </mesh>
      {longHair ? (
        <mesh position={[0, headY - headR * 1.05, -headR * 0.62]}>
          <capsuleGeometry args={[headR * 0.62, headR * 1.6, 6, 14]} />
          <meshStandardMaterial color={color} />
        </mesh>
      ) : null}
    </group>
  );
}

const styles = StyleSheet.create({
  box: {
    width: "100%",
    borderRadius: 16,
    overflow: "hidden",
    backgroundColor: "#eaf0f7",
  },
  canvas: { flex: 1 },
});
