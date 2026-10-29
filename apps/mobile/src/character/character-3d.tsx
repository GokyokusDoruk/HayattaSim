import type { AccessoryDef, Gender, LifeStage, SkinTone } from "@hayattasim/shared";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Component, type ReactNode, Suspense, useMemo, useRef } from "react";
import { PanResponder, StyleSheet, View } from "react-native";
import type { Group } from "three";

import { Flag, ActionProps } from "./action-props";
import { wearSet } from "./accessory-3d";
import { bodyDimensions, bodyKindOf, SKIN_COLORS } from "./body-model";
import { ModelAvatar } from "./character-model";
import { CharacterRig } from "./character-rig";
import { type Action, poseFor } from "./pose";

/** Kendi kendine dönüş hızı (radyan/sn): 360° yaklaşık 10 saniyede. */
const SPIN_SPEED = 0.63;

interface Spin {
  offset: number;
  dragging: boolean;
}

/**
 * 3 boyutlu karakter. İki kipi var:
 * - Profil (varsayılan): sürekli 360° döner, parmakla/fareyle sürüklenince elle çevrilir.
 * - İş animasyonu (`action` verilince): karakter yan duruşla işi yapar (koşar, düşünür, para sayar,
 *   spor yapar, ibadet eder, konuşur) ve sahne objeleri çizilir; sürükleme yoktur.
 * Yaş dönemine göre bebek / çocuk / yetişkin gövde; cinsiyet, ten rengi ve aksesuarlar yansır.
 */
export function Character3D({
  gender,
  skinTone,
  stage,
  worn = [],
  action,
  height = 340,
}: {
  gender: Gender;
  skinTone: SkinTone;
  stage: LifeStage;
  /** Giyilen aksesuarlar (envanterden). */
  worn?: readonly AccessoryDef[];
  /** Verilirse karakter bu işi yapar (profil dönüşü kapanır). */
  action?: Action;
  height?: number;
}) {
  const spin = useRef<Spin>({ offset: 0, dragging: false }).current;
  const responder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => !action,
        onMoveShouldSetPanResponder: () => !action,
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
    [spin, action],
  );
  const dims = useMemo(() => bodyDimensions(bodyKindOf(stage), gender), [stage, gender]);
  const wear = useMemo(() => wearSet(worn), [worn]);

  return (
    <View
      testID={action ? `character-3d-${action}` : "character-3d"}
      accessibilityRole="image"
      style={[styles.box, { height }]}
      {...responder.panHandlers}
    >
      <Canvas camera={{ fov: 32, near: 0.1, far: 50 }} style={styles.canvas}>
        <ambientLight intensity={1.15} />
        <directionalLight position={[2, 4, 3]} intensity={2.2} />
        <directionalLight position={[-3, 2, -2]} intensity={0.7} />
        <Scene
          dims={dims}
          gender={gender}
          skin={SKIN_COLORS[skinTone]}
          stage={stage}
          wear={wear}
          action={action}
          spin={spin}
        />
      </Canvas>
    </View>
  );
}

/** Gerçek model yüklenemezse (ya da yüklenirken) kodla üretilen basit karaktere düşer. */
class ModelBoundary extends Component<
  { fallback: ReactNode; children: ReactNode },
  { failed: boolean }
> {
  override state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  override render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

function Scene({
  dims,
  gender,
  skin,
  stage,
  wear,
  action,
  spin,
}: {
  dims: ReturnType<typeof bodyDimensions>;
  gender: Gender;
  skin: string;
  stage: LifeStage;
  wear: ReturnType<typeof wearSet>;
  action: Action | undefined;
  spin: Spin;
}) {
  const group = useRef<Group>(null);
  const camera = useThree((s) => s.camera);
  const clock = useThree((s) => s.clock);
  const h = dims.height;
  const acting = action !== undefined;
  // Kamera: profilde karakter kadrajı doldurur; iş modunda sahne objeleri için biraz geri çekilir.
  const speech = action === "speech";
  camera.position.set(0, h * (acting ? 0.55 : 0.55), h * (speech ? 3.2 : acting ? 2.7 : 2.1));
  camera.lookAt(0, h * (speech ? 0.62 : acting ? 0.46 : 0.52), 0);

  const getPose = () => poseFor(action ?? "idle", clock.elapsedTime);
  useFrame((_state, delta) => {
    if (!group.current) return;
    if (acting) {
      group.current.rotation.y = poseFor(action, 0).facing;
      return;
    }
    if (!spin.dragging) spin.offset += delta * SPIN_SPEED;
    group.current.rotation.y = spin.offset;
  });

  const heldRight =
    action === "speech" ? (
      <group rotation={[Math.PI, 0, 0]}>
        <Flag h={h} />
      </group>
    ) : null;
  const fallbackRig = (
    <CharacterRig
      dims={dims}
      gender={gender}
      skin={skin}
      stage={stage}
      wear={wear}
      getPose={getPose}
      heldRight={heldRight}
    />
  );
  return (
    <group ref={group}>
      <ModelBoundary fallback={fallbackRig}>
        <Suspense fallback={fallbackRig}>
          <ModelAvatar
            gender={gender}
            skin={skin}
            stage={stage}
            wear={wear}
            getPose={getPose}
            heldRight={heldRight}
          />
        </Suspense>
      </ModelBoundary>
      {acting ? <ActionProps action={action} dims={dims} /> : null}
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
