import { LIFE_STAGES, SKIN_TONES } from "@hayattasim/shared";
import { describe, expect, it } from "vitest";

import { bodyDimensions, bodyKindOf, hairColorOf, SKIN_COLORS } from "./body-model";

describe("gövde seçimi", () => {
  it("çocukluk bebek, gençlik çocuk, geri kalanı yetişkin", () => {
    expect(LIFE_STAGES.map(bodyKindOf)).toEqual(["baby", "child", "adult", "adult", "adult"]);
  });

  it("yaşlılıkta saç kırlaşır", () => {
    expect(hairColorOf("oldAge")).not.toBe(hairColorOf("adulthood"));
  });
});

describe("gövde ölçüleri", () => {
  it("boy bebek < çocuk < yetişkin", () => {
    const h = (k: "baby" | "child" | "adult") => bodyDimensions(k, "male").height;
    expect(h("baby")).toBeLessThan(h("child"));
    expect(h("child")).toBeLessThan(h("adult"));
  });

  it("bebekte baş gövdeye göre yetişkinden daha büyüktür", () => {
    const ratio = (k: "baby" | "adult") => {
      const d = bodyDimensions(k, "female");
      return d.headR / d.height;
    };
    expect(ratio("baby")).toBeGreaterThan(ratio("adult"));
  });

  it("yetişkin kadında omuz erkekten dar, kalça erkekten geniştir", () => {
    const m = bodyDimensions("adult", "male");
    const f = bodyDimensions("adult", "female");
    expect(f.torsoW).toBeLessThan(m.torsoW);
    expect(f.hipW).toBeGreaterThan(m.hipW);
  });
});

describe("ten renkleri", () => {
  it("altı tonun hepsi geçerli ve birbirinden farklıdır", () => {
    const colors = SKIN_TONES.map((t) => SKIN_COLORS[t]);
    expect(new Set(colors).size).toBe(SKIN_TONES.length);
    for (const c of colors) expect(c).toMatch(/^#[0-9a-f]{6}$/);
  });
});
