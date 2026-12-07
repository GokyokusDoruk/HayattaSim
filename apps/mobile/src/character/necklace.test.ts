import { Vector3 } from "three";
import { describe, expect, it } from "vitest";

import { necklacePath } from "./necklace";

/** Ekseni (0, ?, z0) olan, verilen yarıçaplı dikey silindir yüzeyi. */
function cylinder(radius: number, z0: number): Vector3[] {
  const out: Vector3[] = [];
  for (let y = 1.3; y <= 1.6; y += 0.005) {
    for (let a = 0; a < Math.PI * 2; a += 0.05) {
      out.push(new Vector3(Math.sin(a) * radius, y, z0 + Math.cos(a) * radius));
    }
  }
  return out;
}

describe("necklacePath", () => {
  it("yanlarda omuz genişliğine açılmaz: geniş yüzeyde boyna doğru tırmanır", () => {
    // Boyun (yarıçap 0.06) 1.5 üstünde, omuzlar (yarıçap 0.2) altında.
    const body = cylinder(0.06, 0).filter((v) => v.y >= 1.5);
    const shoulders = cylinder(0.2, 0).filter((v) => v.y < 1.5);
    const path = necklacePath([...body, ...shoulders], 1.5, 0, 0.09);
    const side = path[path.length / 4]!;
    expect(Math.hypot(side.x, side.z)).toBeLessThan(0.1);
  });

  it("zincir yüzeyin hemen üstünde durur: ne gömülür ne havada kalır", () => {
    const path = necklacePath(cylinder(0.06, 0.02), 1.5, 0.02, 0.09);
    for (const p of path) {
      const r = Math.hypot(p.x, p.z);
      expect(r).toBeGreaterThan(0.06);
      expect(r).toBeLessThan(0.075);
    }
  });

  it("önde göğse sarkar, arkada boyun dibinde kalır", () => {
    const path = necklacePath(cylinder(0.06, 0), 1.5, 0, 0.09);
    const front = path[0]!;
    const back = path[path.length / 2]!;
    expect(front.z).toBeGreaterThan(0);
    expect(back.z).toBeLessThan(0);
    expect(back.y - front.y).toBeCloseTo(0.09, 2);
  });

  it("kalın yüzeyde (giysi) zincir de dışarı açılır", () => {
    const thin = necklacePath(cylinder(0.06, 0), 1.5, 0, 0.09);
    const thick = necklacePath(cylinder(0.08, 0), 1.5, 0, 0.09);
    expect(Math.hypot(thick[0]!.x, thick[0]!.z)).toBeGreaterThan(
      Math.hypot(thin[0]!.x, thin[0]!.z),
    );
  });
});
