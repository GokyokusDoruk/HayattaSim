import { describe, expect, it } from "vitest";
import { taskDurationMs } from "./fast-tasks.js";

describe("taskDurationMs", () => {
  it("kapalıyken hesaplanan süre, açıkken 10/20/30 saniye", () => {
    expect(taskDurationMs(false, "hard", 12 * 3_600_000)).toBe(12 * 3_600_000);
    expect(taskDurationMs(true, "easy", 4 * 3_600_000)).toBe(10_000);
    expect(taskDurationMs(true, "medium", 8 * 3_600_000)).toBe(20_000);
    expect(taskDurationMs(true, "hard", 12 * 3_600_000)).toBe(30_000);
  });
});
