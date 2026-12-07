import type { AccessoryDef } from "@hayattasim/shared";
import { useEffect, useMemo } from "react";
import { CatmullRomCurve3, TubeGeometry, Vector3 } from "three";

/** Zincir boyunca örnek sayısı (önden başlayıp saat yönünde bir tur). */
const SAMPLES = 48;

/**
 * Kolye yolu (Doruk, 2026-12-07: "kolye çok saçma duruyor"): hazır model her gövdeye oturmuyordu.
 * Zincir gövdenin kendisinden ölçülür: arkada boyun dibinden geçer, önde göğse sarkar ve her açıda
 * altındaki yüzeyin (deri ya da giyilen üst giysi) hemen üstünde durur.
 *
 * `surface` dinlenme pozundaki köşelerdir (dünya ölçüsü); dönen noktalar boyun dibine
 * (`neckY`, `neckZ`) göredir. `drop`: önde ne kadar sarkacağı.
 */
export function necklacePath(
  surface: readonly Vector3[],
  neckY: number,
  neckZ: number,
  drop: number,
): Vector3[] {
  // Boyun kalınlığı boyun ortasından (dipte trapez kasları omuza doğru genişler): ortanca uzaklık.
  const mid = surface
    .filter((v) => Math.abs(v.y - (neckY + drop * 0.45)) < 0.008)
    .map((v) => Math.hypot(v.x, v.z - neckZ))
    .filter((d) => d < drop * 1.6)
    .sort((a, b) => a - b);
  const neckR = mid[Math.floor(mid.length / 2)] ?? drop * 0.6;
  const angleOf = (v: Vector3) => Math.atan2(v.x, v.z - neckZ);
  const near = (a: number, b: number) => {
    const d = Math.abs(a - b);
    return Math.min(d, Math.PI * 2 - d) < 0.16;
  };
  /** O açıda, o yükseklikte yüzeyin eksene uzaklığı (yüzey yoksa 0). */
  const radiusAt = (angle: number, y: number, list: readonly Vector3[]) => {
    let r = 0;
    for (const v of list) {
      if (Math.abs(v.y - y) > 0.012) continue;
      const d = Math.hypot(v.x, v.z - neckZ);
      if (d > r) r = d;
    }
    return r;
  };
  const radii: number[] = [];
  const heights: number[] = [];
  for (let i = 0; i < SAMPLES; i++) {
    const angle = (i / SAMPLES) * Math.PI * 2;
    const front = ((1 + Math.cos(angle)) / 2) ** 2;
    // Zincir boyuna yakın kalır; yalnız önde göğse doğru açılabilir.
    const limit = neckR * (1.45 + 1.3 * front);
    const slice = surface.filter((v) => near(angleOf(v), angle));
    // Arkada boyun dibinin biraz üstü, önde `drop` kadar aşağı. Yüzey o yükseklikte sınırdan
    // genişse (omuz, trapez) zincir boyna doğru tırmanır.
    let y = neckY + drop * 0.12 - drop * front;
    let r = radiusAt(angle, y, slice);
    for (let k = 0; k < 16 && r > limit; k++) {
      y += 0.005;
      r = radiusAt(angle, y, slice);
    }
    radii.push(Math.min(r, limit));
    heights.push(y - neckY);
  }
  // Ölçülemeyen açılar komşulardan doldurulur, sonra zincir yumuşatılır (kıvrım kalmasın).
  const known = radii.filter((r) => r > 0);
  const fallback = known.length ? known.reduce((a, b) => a + b, 0) / known.length : drop;
  const filled = radii.map((r) => (r > 0 ? r : fallback));
  const at = (list: number[], i: number) => list[(i + SAMPLES) % SAMPLES] ?? fallback;
  // Önce komşu en büyüğü (zincir yüzeye gömülmesin), sonra geniş ortalama (kıvrımsız akış).
  const envelope = filled.map((_, i) =>
    Math.max(at(filled, i - 1), at(filled, i), at(filled, i + 1)),
  );
  const average = (list: number[], i: number, w: number) => {
    let sum = 0;
    for (let k = -w; k <= w; k++) sum += at(list, i + k);
    return sum / (2 * w + 1);
  };
  return envelope.map((_, i) => {
    const angle = (i / SAMPLES) * Math.PI * 2;
    // Zincir kalınlığı kadar yüzeyin önünde (içine gömülmesin, havada da durmasın).
    const out = Math.max(average(envelope, i, 4), at(filled, i)) + 0.006;
    return new Vector3(Math.sin(angle) * out, average(heights, i, 3), Math.cos(angle) * out);
  });
}

/** Kolye: ölçülmüş yol boyunca ince zincir ve önde, altta sallanan taş. */
export function Necklace({ def, path }: { def: AccessoryDef; path: Vector3[] }) {
  const geometry = useMemo(
    () => new TubeGeometry(new CatmullRomCurve3(path, true, "centripetal"), 160, 0.0032, 6, true),
    [path],
  );
  useEffect(() => () => geometry.dispose(), [geometry]);
  const front = path[0] ?? new Vector3();
  const gem = def.look.accent ?? def.look.color;
  return (
    <group>
      <mesh geometry={geometry}>
        <meshStandardMaterial color={def.look.color} metalness={0.85} roughness={0.28} />
      </mesh>
      <group position={[front.x, front.y - 0.006, front.z + 0.004]}>
        {/* Halka ve taş: taş zincirden aşağı sarkar. */}
        <mesh rotation={[0, 0, 0]}>
          <torusGeometry args={[0.0045, 0.0014, 6, 14]} />
          <meshStandardMaterial color={def.look.color} metalness={0.85} roughness={0.28} />
        </mesh>
        <mesh position={[0, -0.018, 0.003]} scale={[1, 1.35, 0.6]}>
          <octahedronGeometry args={[0.011, 0]} />
          <meshStandardMaterial color={gem} metalness={0.35} roughness={0.15} />
        </mesh>
      </group>
    </group>
  );
}
