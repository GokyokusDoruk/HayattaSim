import type { AccessoryDef, Gender, LifeStage, SkinTone } from "@hayattasim/shared";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Component, type ReactNode, Suspense, useEffect, useMemo, useRef, useState } from "react";
import { PanResponder, StyleSheet, View } from "react-native";
import { type Group, Vector3 } from "three";

import { Flag, ActionProps } from "./action-props";
import { wearSet } from "./accessory-3d";
import { bodyDimensions, bodyKindOf, rigOf, SKIN_COLORS } from "./body-model";
import { ModelAvatar } from "./character-model";
import { type Expression, expressionForAction } from "./face";
import { type Action, poseFor } from "./pose";
import { StickRig, stickDimensions } from "./stick-rig";

/**
 * Varsayılan karakter Quaternius (CC0) modelidir; `?avatar=stick` çöp adamı, `?avatar=model` modeli seçer.
 * Seçim tarayıcıda hatırlanır; model yüklenemezse çöp adama düşülür.
 */
function useStickAvatar(): boolean {
  return useMemo(() => {
    try {
      if (typeof window === "undefined") return false;
      const asked = new URLSearchParams(window.location.search).get("avatar");
      if (asked) window.localStorage.setItem("avatar", asked);
      return (asked ?? window.localStorage.getItem("avatar")) === "stick";
    } catch {
      return false;
    }
  }, []);
}

/** Model yüklenemezse çöp adama düşer. */
class ModelBoundary extends Component<
  { fallback: ReactNode; children: ReactNode },
  { failed: boolean }
> {
  override state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  override componentDidCatch(error: unknown) {
    console.error("3B model yüklenemedi, çöp adama dönüldü:", error);
  }
  override render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

/** Kendi kendine dönüş hızı (radyan/sn): 360° yaklaşık 10 saniyede. */
const SPIN_SPEED = 0.63;

interface Spin {
  offset: number;
  dragging: boolean;
}

/** Yeni takılan aksesuarın bölgesine kamera yaklaşır; bu süre (sn) sonunda eski kadraja döner. */
const FOCUS_IN = 0.5;
const FOCUS_HOLD = 2.2;
const FOCUS_OUT = 0.7;

type Slot = keyof ReturnType<typeof wearSet>;
interface Focus {
  slot: Slot;
  startedAt: number;
}

function wearIds(worn: readonly AccessoryDef[]): Partial<Record<Slot, string>> {
  const ids: Partial<Record<Slot, string>> = {};
  for (const def of worn) ids[def.slot as Slot] = def.id;
  return ids;
}

/**
 * 3 boyutlu karakter. İki kipi var:
 * - Profil (varsayılan): sürekli 360° döner, parmakla/fareyle sürüklenince elle çevrilir.
 * - İş animasyonu (`action` verilince): karakter yan duruşla işi yapar (koşar, düşünür, para sayar,
 *   spor yapar, ibadet eder, konuşur) ve sahne objeleri çizilir; sürükleme yoktur.
 * Çöp adam: her yaş dönemi ayrı görünür; cinsiyet, ten rengi ve aksesuarlar yansır.
 */
export function Character3D({
  gender,
  skinTone,
  stage,
  worn = [],
  action,
  expression,
  height = 340,
}: {
  gender: Gender;
  skinTone: SkinTone;
  stage: LifeStage;
  /** Giyilen aksesuarlar (envanterden). */
  worn?: readonly AccessoryDef[];
  /** Verilirse karakter bu işi yapar (profil dönüşü kapanır). */
  action?: Action;
  /** Yüz ifadesi; verilmezse işe göre (iş yoksa sakin, yeni eşya takılınca şaşırıp güler). */
  expression?: Expression;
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

  // Yeni bir aksesuar takılınca (ilk yükleme hariç) kamera o bölgeye odaklanır.
  const [focus, setFocus] = useState<Focus | null>(null);
  const previous = useRef<Partial<Record<Slot, string>> | null>(null);
  useEffect(() => {
    const now = wearIds(worn);
    const before = previous.current;
    previous.current = now;
    if (!before || action) return;
    const changed = (Object.keys(now) as Slot[]).find((slot) => now[slot] !== before[slot]);
    if (changed) setFocus({ slot: changed, startedAt: Date.now() });
  }, [worn, action]);

  // Yeni eşya takılınca kısa bir şaşkınlık, ardından gülümseme; sonra sakin yüze döner.
  const [reaction, setReaction] = useState<Expression | null>(null);
  useEffect(() => {
    if (!focus) return;
    setReaction("surprised");
    const smile = setTimeout(() => setReaction("happy"), 700);
    const calm = setTimeout(() => setReaction(null), 3200);
    return () => {
      clearTimeout(smile);
      clearTimeout(calm);
    };
  }, [focus]);
  const face = expression ?? reaction ?? expressionForAction(action);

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
          focus={focus}
          expression={face}
        />
      </Canvas>
    </View>
  );
}

/** Her bölge için kamera konumu ve bakış noktası (dünya, karakter önden görünür). */
function focusTargets(dims: ReturnType<typeof bodyDimensions>) {
  const rig = rigOf(stickDimensions(dims));
  const h = dims.height;
  const headY = dims.legH + dims.torsoH + dims.headR * 0.85;
  const handY = dims.legH + rig.shoulderY - rig.upperArm - rig.foreArm;
  const at = (x: number, y: number, dist: number) => ({
    pos: new Vector3(x, y, dist),
    look: new Vector3(x, y, 0),
  });
  const head = at(0, headY, Math.max(0.55, dims.headR * 5.4));
  return {
    hat: head,
    earring: head,
    ring: at(rig.shoulderX, handY + rig.foreArm * 0.2, h * 0.34),
    top: at(0, dims.legH + dims.torsoH * 0.55, h * 1.05),
    bottom: at(0, dims.legH * 0.5, h * 1.1),
    shoes: at(0, rig.footH * 2, h * 0.7),
    glasses: head,
    belt: at(0, dims.legH + dims.torsoH * 0.2, h * 1.05),
    scarf: at(0, dims.legH + dims.torsoH * 0.95, h * 0.8),
  } satisfies Record<Slot, { pos: Vector3; look: Vector3 }>;
}

function Scene({
  dims,
  gender,
  skin,
  stage,
  wear,
  action,
  spin,
  focus,
  expression,
}: {
  dims: ReturnType<typeof bodyDimensions>;
  gender: Gender;
  skin: string;
  stage: LifeStage;
  wear: ReturnType<typeof wearSet>;
  action: Action | undefined;
  spin: Spin;
  focus: Focus | null;
  expression: Expression;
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

  const targets = useMemo(() => focusTargets(dims), [dims]);
  const base = useMemo(
    () => ({ pos: new Vector3(0, h * 0.55, h * 2.1), look: new Vector3(0, h * 0.52, 0) }),
    [h],
  );
  const getPose = () => poseFor(action ?? "idle", clock.elapsedTime);
  useFrame((_state, delta) => {
    if (!group.current) return;
    if (acting) {
      group.current.rotation.y = poseFor(action, 0).facing;
      return;
    }
    if (!spin.dragging) spin.offset += delta * SPIN_SPEED;
    // Odak: kamera bölgeye yaklaşır, karakter öne döner; süre bitince yumuşakça geri gelir.
    let w = 0;
    if (focus) {
      const t = (Date.now() - focus.startedAt) / 1000;
      w = Math.min(
        1,
        t / FOCUS_IN,
        Math.max(0, (FOCUS_IN + FOCUS_HOLD + FOCUS_OUT - t) / FOCUS_OUT),
      );
      w = Math.max(0, w);
      w = w * w * (3 - 2 * w);
    }
    const wrapped =
      ((((spin.offset + Math.PI) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI)) - Math.PI;
    group.current.rotation.y = wrapped * (1 - w);
    const target = focus ? targets[focus.slot] : undefined;
    if (target && w > 0) {
      camera.position.lerpVectors(base.pos, target.pos, w);
      camera.lookAt(new Vector3().lerpVectors(base.look, target.look, w));
    } else {
      camera.position.copy(base.pos);
      camera.lookAt(base.look);
    }
  });

  const heldRight =
    action === "speech" ? (
      <group rotation={[Math.PI, 0, 0]}>
        <Flag h={h} />
      </group>
    ) : null;
  const useStick = useStickAvatar();
  const stick = (
    <StickRig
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
      {useStick ? (
        stick
      ) : (
        <ModelBoundary fallback={stick}>
          {/* Yüklenirken boş kalır: çöp adam yalnızca model yüklenemezse gösterilir. */}
          <Suspense fallback={null}>
            <ModelAvatar
              gender={gender}
              skin={skin}
              stage={stage}
              wear={wear}
              action={action ?? "idle"}
              getPose={getPose}
              heldRight={heldRight}
              targetHeight={dims.height}
              expression={expression}
            />
          </Suspense>
        </ModelBoundary>
      )}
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
