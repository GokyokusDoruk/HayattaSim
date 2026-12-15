import { useThree } from "@react-three/fiber";
import { useEffect } from "react";
import { PMREMGenerator, type Texture, type WebGLRenderer } from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";

/**
 * Stüdyo ışığı (2026-12-15, "model daha iyi görünsün"): ortam yansıması metal ve parlak eşyalara
 * (zırh, taç, madalyon) gerçek parıltı verir; anahtar, dolgu ve arkadan kenar ışığı karakteri
 * arka plandan ayırır. Ortam dokusu her çizici için bir kez üretilir.
 */
const ENV_BY_RENDERER = new WeakMap<WebGLRenderer, Texture>();

function environmentFor(gl: WebGLRenderer): Texture {
  let env = ENV_BY_RENDERER.get(gl);
  if (!env) {
    const pmrem = new PMREMGenerator(gl);
    const room = new RoomEnvironment();
    env = pmrem.fromScene(room, 0.04).texture;
    room.dispose();
    pmrem.dispose();
    ENV_BY_RENDERER.set(gl, env);
  }
  return env;
}

/** Ortam yansıması gücü: deri ve kumaş yıkanmasın, metal parlasın. */
export const ENV_INTENSITY = 0.55;

export function StudioLights() {
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  useEffect(() => {
    scene.environment = environmentFor(gl);
    scene.environmentIntensity = ENV_INTENSITY;
    return () => {
      scene.environment = null;
    };
  }, [gl, scene]);
  return (
    <>
      <hemisphereLight args={["#f4f7ff", "#5b5348", 0.55]} />
      {/* Anahtar: önden-yukarıdan, sıcak */}
      <directionalLight position={[2, 4, 3]} intensity={2.0} color="#fff4e6" />
      {/* Dolgu: soldan, yumuşak ve serin */}
      <directionalLight position={[-3, 1.5, 2]} intensity={0.55} color="#dfe8ff" />
      {/* Kenar: arkadan, karakterin çevresine ince ışık çizgisi */}
      <directionalLight position={[-1.5, 3, -4]} intensity={1.6} color="#cfe3ff" />
      <directionalLight position={[2.5, 2, -3]} intensity={0.9} color="#ffe2c4" />
    </>
  );
}
