import { useFrame } from "@react-three/fiber";
import { useRef } from "react";
import type { Group, Mesh } from "three";

import type { BodyDimensions } from "./body-model";
import { ACTION_SPEED, type Action } from "./pose";

const GROUND = "#d7dde6";

/**
 * İşin yapıldığı sahne: koşuda kayan zemin, düşünürken ampul ve baloncuklar, para sayarken uçuşan
 * paralar, spor sırasında top ve kale, ibadette ışık ve parıltılar, ideolojide dalgalanan bayrak
 * ve ses dalgaları. Karakterin yerel ekseninde çizilir (+z ileri, y=0 zemin).
 */
export function ActionProps({ action, dims }: { action: Action; dims: BodyDimensions }) {
  const h = dims.height;
  switch (action) {
    case "run":
      return <RunScene h={h} />;
    case "think":
      return <ThinkScene h={h} />;
    case "count":
      return <CountScene h={h} />;
    case "sport":
      return <SportScene h={h} />;
    case "pray":
      return <PrayScene h={h} />;
    case "speech":
      return <SpeechWaves h={h} />;
    default:
      return null;
  }
}

function Ground({ h, size = 3 }: { h: number; size?: number }) {
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.002, 0]}>
      <circleGeometry args={[h * size * 0.5, 40]} />
      <meshStandardMaterial color={GROUND} />
    </mesh>
  );
}

/** Koşu: zemin çizgileri geriye kayar, arkada toz ve hız çizgileri. */
function RunScene({ h }: { h: number }) {
  const lines = useRef<(Mesh | null)[]>([]);
  const dust = useRef<(Mesh | null)[]>([]);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    const speed = h * 0.9;
    lines.current.forEach((m, i) => {
      if (!m) return;
      const range = h * 3;
      m.position.z = (((((i * range) / 8 - t * speed) % range) + range) % range) - range / 2;
    });
    dust.current.forEach((m, i) => {
      if (!m) return;
      const p = (t * 1.6 + i * 0.33) % 1;
      m.position.set(0.0, h * 0.04 + p * h * 0.18, -h * 0.25 - p * h * 0.5);
      m.scale.setScalar(h * (0.03 + p * 0.07));
      m.visible = p < 0.95;
    });
  });
  return (
    <group>
      <Ground h={h} size={3.4} />
      {Array.from({ length: 8 }, (_, i) => (
        <mesh
          key={i}
          ref={(m) => {
            lines.current[i] = m;
          }}
          position={[h * 0.5, 0.003, 0]}
        >
          <boxGeometry args={[h * 0.02, 0.002, h * 0.22]} />
          <meshStandardMaterial color="#9aa5b1" />
        </mesh>
      ))}
      {[0, 1, 2].map((i) => (
        <mesh
          key={`d${i}`}
          ref={(m) => {
            dust.current[i] = m;
          }}
        >
          <sphereGeometry args={[1, 8, 8]} />
          <meshStandardMaterial color="#c9ced6" transparent opacity={0.7} />
        </mesh>
      ))}
      {[0, 1, 2].map((i) => (
        <mesh key={`s${i}`} position={[(i - 1) * h * 0.18, h * (0.35 + i * 0.12), -h * 0.55]}>
          <boxGeometry args={[h * 0.02, h * 0.02, h * 0.35]} />
          <meshStandardMaterial color="#8fb4ff" transparent opacity={0.6} />
        </mesh>
      ))}
    </group>
  );
}

/** Düşünme: başın yanında yükselen baloncuklar ve parlayan ampul. */
function ThinkScene({ h }: { h: number }) {
  const bubbles = useRef<(Mesh | null)[]>([]);
  const bulb = useRef<Mesh | null>(null);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    bubbles.current.forEach((m, i) => {
      if (!m) return;
      const p = ((t * 0.6 + i * 0.34) % 1) as number;
      m.position.set(h * (0.2 + p * 0.1), h * (0.95 + p * 0.25), 0);
      m.scale.setScalar(h * (0.02 + p * 0.03 * (i + 1)));
    });
    if (bulb.current) {
      const pulse = 0.85 + Math.sin(t * 5) * 0.15;
      bulb.current.scale.setScalar(h * 0.075 * pulse);
    }
  });
  return (
    <group>
      <Ground h={h} />
      {[0, 1, 2].map((i) => (
        <mesh
          key={i}
          ref={(m) => {
            bubbles.current[i] = m;
          }}
        >
          <sphereGeometry args={[1, 12, 10]} />
          <meshStandardMaterial color="#ffffff" />
        </mesh>
      ))}
      <group position={[h * 0.36, h * 1.32, 0]}>
        <mesh ref={bulb}>
          <sphereGeometry args={[1, 18, 14]} />
          <meshStandardMaterial color="#ffe066" emissive="#ffd43b" emissiveIntensity={1.3} />
        </mesh>
        <mesh position={[0, -h * 0.085, 0]}>
          <cylinderGeometry args={[h * 0.03, h * 0.04, h * 0.05, 10]} />
          <meshStandardMaterial color="#8b8d98" metalness={0.6} roughness={0.4} />
        </mesh>
      </group>
    </group>
  );
}

/** Para sayma: altın paralar eldeki konumdan yığına uçar, yığın büyür. */
function CountScene({ h }: { h: number }) {
  const flying = useRef<(Mesh | null)[]>([]);
  const stack = useRef<(Mesh | null)[]>([]);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    flying.current.forEach((m, i) => {
      if (!m) return;
      const p = (t * 1.2 + i * 0.5) % 1;
      m.position.set(
        h * (0.08 - p * 0.3),
        h * (0.55 + Math.sin(p * Math.PI) * 0.28),
        h * (0.28 + p * 0.05),
      );
      m.rotation.set(p * 9, 0, p * 3);
    });
    const shown = 1 + Math.floor((t * 1.2) % 8);
    stack.current.forEach((m, i) => {
      if (m) m.visible = i < shown;
    });
  });
  const coin = (
    <>
      <cylinderGeometry args={[h * 0.04, h * 0.04, h * 0.012, 18]} />
      <meshStandardMaterial color="#ffc400" metalness={0.8} roughness={0.25} />
    </>
  );
  return (
    <group>
      <Ground h={h} />
      {[0, 1].map((i) => (
        <mesh
          key={`f${i}`}
          ref={(m) => {
            flying.current[i] = m;
          }}
        >
          {coin}
        </mesh>
      ))}
      <group position={[-h * 0.24, 0, h * 0.3]}>
        {Array.from({ length: 8 }, (_, i) => (
          <mesh
            key={i}
            position={[0, h * 0.008 + i * h * 0.014, 0]}
            ref={(m) => {
              stack.current[i] = m;
            }}
          >
            {coin}
          </mesh>
        ))}
      </group>
      {/* Banknot destesi */}
      <mesh position={[h * 0.3, h * 0.025, h * 0.3]} rotation={[0, 0.4, 0]}>
        <boxGeometry args={[h * 0.14, h * 0.05, h * 0.08]} />
        <meshStandardMaterial color="#2f9e57" />
      </mesh>
    </group>
  );
}

/** Futbol: top vurulunca kaleye doğru yay çizer, kale ve ağ arkada. */
function SportScene({ h }: { h: number }) {
  const ball = useRef<Group | null>(null);
  useFrame(({ clock }) => {
    if (!ball.current) return;
    const w = clock.elapsedTime * ACTION_SPEED.sport;
    // Vuruş: sin(w) tepe noktasından sonra top ileri uçar ve geri yuvarlanır.
    const phase = ((((w - Math.PI / 2) / (Math.PI * 2)) % 1) + 1) % 1;
    const fly = phase < 0.45 ? phase / 0.45 : 0;
    const back = phase >= 0.45 ? (phase - 0.45) / 0.55 : 1;
    const z = h * (0.32 + (phase < 0.45 ? fly * 0.7 : (1 - back) * 0.7));
    const y = h * 0.045 + (phase < 0.45 ? Math.sin(fly * Math.PI) * h * 0.18 : 0);
    ball.current.position.set(0, y, z);
    ball.current.rotation.x = w * 0.8;
  });
  const post = h * 0.012;
  return (
    <group>
      <Ground h={h} size={3.6} />
      <group ref={ball}>
        <mesh>
          <sphereGeometry args={[h * 0.05, 18, 14]} />
          <meshStandardMaterial color="#ffffff" />
        </mesh>
        {[
          [0, 1, 0],
          [1, 0.2, 0.2],
          [-1, 0.2, 0.2],
          [0, -0.2, 1],
          [0, -0.2, -1],
        ].map(([x, y, z], i) => (
          <mesh
            key={i}
            position={[(x ?? 0) * h * 0.045, (y ?? 0) * h * 0.045, (z ?? 0) * h * 0.045]}
          >
            <sphereGeometry args={[h * 0.014, 8, 6]} />
            <meshStandardMaterial color="#101418" />
          </mesh>
        ))}
      </group>
      {/* Kale */}
      <group position={[0, 0, h * 1.25]}>
        {[-1, 1].map((s) => (
          <mesh key={s} position={[s * h * 0.38, h * 0.22, 0]}>
            <boxGeometry args={[post, h * 0.44, post]} />
            <meshStandardMaterial color="#ffffff" />
          </mesh>
        ))}
        <mesh position={[0, h * 0.44, 0]}>
          <boxGeometry args={[h * 0.78, post, post]} />
          <meshStandardMaterial color="#ffffff" />
        </mesh>
        <mesh position={[0, h * 0.22, -h * 0.1]}>
          <planeGeometry args={[h * 0.76, h * 0.44]} />
          <meshStandardMaterial color="#e9eef5" transparent opacity={0.35} side={2} />
        </mesh>
      </group>
    </group>
  );
}

/** İbadet: yukarı süzülen ışık zerreleri ve arkada yumuşak bir hale. */
function PrayScene({ h }: { h: number }) {
  const motes = useRef<(Mesh | null)[]>([]);
  const ring = useRef<Mesh | null>(null);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    motes.current.forEach((m, i) => {
      if (!m) return;
      const p = (t * 0.28 + i / 8) % 1;
      const a = i * 2.4 + t * 0.5;
      m.position.set(
        Math.sin(a) * h * 0.3,
        h * 0.2 + p * h * 0.9,
        Math.cos(a) * h * 0.18 - h * 0.05,
      );
      m.scale.setScalar(h * 0.022 * (1 - p * 0.6));
    });
    if (ring.current) {
      const s = 1 + Math.sin(t * 1.8) * 0.06;
      ring.current.scale.set(s, s, 1);
    }
  });
  return (
    <group>
      <Ground h={h} />
      <mesh ref={ring} position={[0, h * 0.62, -h * 0.28]}>
        <torusGeometry args={[h * 0.42, h * 0.018, 12, 48]} />
        <meshStandardMaterial color="#ffe9a8" emissive="#ffd86b" emissiveIntensity={0.9} />
      </mesh>
      <mesh position={[0, h * 0.62, -h * 0.3]}>
        <circleGeometry args={[h * 0.4, 40]} />
        <meshStandardMaterial
          color="#fff6d6"
          transparent
          opacity={0.35}
          emissive="#ffe08a"
          emissiveIntensity={0.4}
        />
      </mesh>
      {Array.from({ length: 8 }, (_, i) => (
        <mesh
          key={i}
          ref={(m) => {
            motes.current[i] = m;
          }}
        >
          <sphereGeometry args={[1, 8, 8]} />
          <meshStandardMaterial color="#fff3c4" emissive="#ffe08a" emissiveIntensity={1} />
        </mesh>
      ))}
    </group>
  );
}

/** İdeoloji: konuşmacının önünde ses dalgaları (yayılıp sönen halkalar). */
function SpeechWaves({ h }: { h: number }) {
  const waves = useRef<(Mesh | null)[]>([]);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    waves.current.forEach((m, i) => {
      if (!m) return;
      const p = (t * 0.9 + i / 3) % 1;
      m.position.set(0, h * 0.86, h * (0.18 + p * 0.5));
      m.scale.setScalar(h * (0.08 + p * 0.22));
      const mat = m.material as { opacity?: number };
      if (mat) mat.opacity = 0.7 * (1 - p);
    });
  });
  return (
    <group>
      <Ground h={h} />
      {[0, 1, 2].map((i) => (
        <mesh
          key={i}
          ref={(m) => {
            waves.current[i] = m;
          }}
        >
          <torusGeometry args={[1, 0.06, 8, 28, Math.PI]} />
          <meshStandardMaterial color="#ff8a3d" transparent opacity={0.6} />
        </mesh>
      ))}
    </group>
  );
}

/** Sağ elde tutulan bayrak: direk ve dalgalanan kumaş (ideoloji animasyonu). */
export function Flag({ h, color = "#e5484d" }: { h: number; color?: string }) {
  const cloth = useRef<Group | null>(null);
  useFrame(({ clock }) => {
    if (!cloth.current) return;
    const t = clock.elapsedTime * 6;
    cloth.current.rotation.y = Math.sin(t) * 0.25;
    cloth.current.rotation.z = Math.sin(t * 0.7) * 0.06;
  });
  const pole = h * 0.5;
  return (
    <group position={[0, -h * 0.04, 0]} rotation={[0, 0, 0]}>
      <mesh position={[0, pole * 0.32, 0]}>
        <cylinderGeometry args={[h * 0.008, h * 0.008, pole, 8]} />
        <meshStandardMaterial color="#d9d9de" metalness={0.7} roughness={0.3} />
      </mesh>
      <mesh position={[0, pole * 0.64, 0]}>
        <sphereGeometry args={[h * 0.016, 8, 8]} />
        <meshStandardMaterial color="#ffd43b" metalness={0.8} roughness={0.3} />
      </mesh>
      <group ref={cloth} position={[0, pole * 0.52, 0]}>
        <mesh position={[h * 0.12, 0, 0]}>
          <boxGeometry args={[h * 0.24, h * 0.15, h * 0.006]} />
          <meshStandardMaterial color={color} side={2} />
        </mesh>
        <mesh position={[h * 0.12, 0, h * 0.004]}>
          <circleGeometry args={[h * 0.035, 5]} />
          <meshStandardMaterial color="#ffffff" />
        </mesh>
      </group>
    </group>
  );
}
