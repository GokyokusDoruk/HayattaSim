import { describe, expect, it } from "vitest";

import { CUE_NOTES, playCue } from "./cues";

describe("oyun sesleri", () => {
  it("her ses en az bir nota içerir ve sesler makul düzeydedir", () => {
    for (const notes of Object.values(CUE_NOTES)) {
      expect(notes.length).toBeGreaterThan(0);
      for (const note of notes) {
        expect(note.gain).toBeGreaterThan(0);
        expect(note.gain).toBeLessThanOrEqual(0.3);
        expect(note.dur).toBeGreaterThan(0);
      }
    }
  });

  it("ses desteği olmayan ortamda sessizce geçer", () => {
    expect(() => playCue("win")).not.toThrow();
  });
});
