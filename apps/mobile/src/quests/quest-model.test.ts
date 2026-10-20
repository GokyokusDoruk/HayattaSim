import { describe, expect, it } from "vitest";

import { fillPercent } from "./quest-model";

describe("görev kartı dolgusu", () => {
  it("ilerleme / hedef kadar dolar", () => {
    expect(fillPercent({ progress: 0, target: 4, completed: false })).toBe(0);
    expect(fillPercent({ progress: 1, target: 4, completed: false })).toBe(25);
    expect(fillPercent({ progress: 3, target: 4, completed: false })).toBe(75);
    expect(fillPercent({ progress: 1, target: 3, completed: false })).toBe(33);
  });

  it("biten görev tam dolar, hedef sıfırsa boş kalır", () => {
    expect(fillPercent({ progress: 4, target: 4, completed: true })).toBe(100);
    expect(fillPercent({ progress: 0, target: 0, completed: false })).toBe(0);
  });
});
