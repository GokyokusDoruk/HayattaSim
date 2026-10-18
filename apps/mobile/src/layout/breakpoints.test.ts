import { describe, expect, it } from "vitest";

import { breakpointFor, columnsFor, gutterFor } from "./breakpoints";

describe("breakpointFor", () => {
  it.each([
    [320, "phone"],
    [767, "phone"],
    [768, "tablet"],
    [1199, "tablet"],
    [1200, "desktop"],
    [1920, "desktop"],
  ] as const)("%i px → %s", (width, expected) => {
    expect(breakpointFor(width)).toBe(expected);
  });
});

describe("yerleşim değerleri", () => {
  it("sütun sayısı genişledikçe artar", () => {
    expect([columnsFor("phone"), columnsFor("tablet"), columnsFor("desktop")]).toEqual([1, 2, 3]);
  });

  it("kenar boşluğu genişledikçe artar", () => {
    expect(gutterFor("phone")).toBeLessThan(gutterFor("tablet"));
    expect(gutterFor("tablet")).toBeLessThan(gutterFor("desktop"));
  });
});
