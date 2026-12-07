import { Color, Vector3 } from "three";
import { describe, expect, it } from "vitest";

import {
  blinkAt,
  EXPRESSION_FACE,
  EXPRESSIONS,
  expressionForAction,
  type FaceLandmarks,
  faceUniforms,
  stepFace,
} from "./face";

const landmarks: FaceLandmarks = {
  mouth: new Vector3(0, 1.5, 0.1),
  corner: 0.025,
  eye: new Vector3(0.03, 1.6, 0.08),
  eyeR: 0.012,
  browW: 0.05,
};

describe("yüz ifadeleri", () => {
  it("her ifadenin hedefi var", () => {
    for (const e of EXPRESSIONS) expect(EXPRESSION_FACE[e]).toBeDefined();
    expect(EXPRESSION_FACE.happy.smile).toBeGreaterThan(0);
    expect(EXPRESSION_FACE.sad.smile).toBeLessThan(0);
    expect(EXPRESSION_FACE.surprised.open).toBe(1);
  });

  it("işe göre yüz seçilir", () => {
    expect(expressionForAction("run")).toBe("focused");
    expect(expressionForAction("speech")).toBe("happy");
    expect(expressionForAction(undefined)).toBe("neutral");
  });

  it("kırpış kısa sürer ve ara ara olur", () => {
    let closed = 0;
    const steps = 3700;
    for (let i = 0; i < steps; i++) {
      const v = blinkAt(i / 100);
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThanOrEqual(1);
      if (v > 0) closed++;
    }
    // 37 saniyede ~10 kırpış, her biri 0.14 sn: zamanın %5'inden azı.
    expect(closed).toBeGreaterThan(0);
    expect(closed / steps).toBeLessThan(0.05);
  });

  it("yüz hedefe yumuşakça yaklaşır", () => {
    const u = faceUniforms(landmarks, new Color("#c08a6a"));
    const current = { ...EXPRESSION_FACE.neutral };
    stepFace(u, current, EXPRESSION_FACE.happy, 1 / 60, 0.5);
    expect(current.smile).toBeGreaterThan(EXPRESSION_FACE.neutral.smile);
    expect(current.smile).toBeLessThan(EXPRESSION_FACE.happy.smile);
    for (let i = 0; i < 300; i++) stepFace(u, current, EXPRESSION_FACE.happy, 1 / 60, 0.5);
    expect(current.smile).toBeCloseTo(1, 3);
    expect(u.uSmile.value).toBeCloseTo(1, 3);
  });

  it("şaşkınken kırpılmaz", () => {
    const u = faceUniforms(landmarks, new Color("#c08a6a"));
    const current = { ...EXPRESSION_FACE.surprised };
    for (let t = 0; t < 8; t += 0.01) {
      stepFace(u, current, EXPRESSION_FACE.surprised, 0, t);
      expect(u.uLidTop.value).toBe(0);
    }
  });
});
