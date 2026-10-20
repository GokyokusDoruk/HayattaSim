import { describe, expect, it } from "vitest";
import { taskDurationMs } from "./fast-tasks.js";

const H = 3_600_000;

describe("taskDurationMs", () => {
  it("kapalıyken hesaplanan süre, açıkken bonussuz 10/20/30 saniye", () => {
    expect(taskDurationMs(false, "hard", 12 * H, 12 * H)).toBe(12 * H);
    expect(taskDurationMs(true, "easy", 4 * H, 4 * H)).toBe(10_000);
    expect(taskDurationMs(true, "medium", 8 * H, 8 * H)).toBe(20_000);
    expect(taskDurationMs(true, "hard", 12 * H, 12 * H)).toBe(30_000);
  });

  it("açıkken süre bonusları aynı oranda uygulanır", () => {
    // 4 saatlik iş %33 kısalınca (2 sa 40 dk) 10 sn -> yaklaşık 7 sn.
    expect(taskDurationMs(true, "easy", (4 * H * 67) / 100, 4 * H)).toBe(7_000);
    expect(taskDurationMs(true, "easy", 1, 4 * H)).toBe(1_000);
  });
});
