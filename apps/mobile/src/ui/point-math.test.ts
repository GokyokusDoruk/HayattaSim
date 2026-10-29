import { describe, expect, it } from "vitest";

import { parseAmount, snapToStep } from "./point-math";

describe("snapToStep", () => {
  it("adımın katına yuvarlar", () => {
    expect(snapToStep(504, 1500, 10)).toBe(500);
    expect(snapToStep(506, 1500, 10)).toBe(510);
  });

  it("0 ile üst sınır arasında tutar", () => {
    expect(snapToStep(-40, 1500, 10)).toBe(0);
    expect(snapToStep(1700, 900, 10)).toBe(900);
  });
});

describe("parseAmount", () => {
  it("boş alan 0, tam sayı olduğu gibi", () => {
    expect(parseAmount("")).toBe(0);
    expect(parseAmount(" 250 ")).toBe(250);
  });

  it("tam sayı olmayan yazım NaN", () => {
    expect(parseAmount("12.5")).toBeNaN();
    expect(parseAmount("-3")).toBeNaN();
    expect(parseAmount("abc")).toBeNaN();
  });
});
